; cpf-asm: validação de CPF em assembly x86-64 (NASM).
;
; Funções públicas, com a assinatura em C de include/cpf.h:
;
;   int32_t cpf_verificar(const char *texto, size_t tamanho);
;       0 válido, 1 tamanho ou formato inválido, 2 caractere inválido,
;       3 sequência de dígitos repetidos, 4 dígito verificador incorreto.
;   int32_t cpf_validar(const char *texto, size_t tamanho);
;       1 válido, 0 inválido.
;   int32_t cpf_calcular_dv(const char *base, size_t tamanho);
;       dígitos verificadores da base de 9 dígitos (0 a 99), ou o código de erro negativo.
;
; O texto é aceito só com dígitos ("52998224725") ou com a máscara completa
; ("529.982.247-25"); a base, com 9 dígitos ou com a máscara "529.982.247".
;
; As funções são folha: não chamam outras funções, não usam a pilha, não escrevem na
; memória e só leem os bytes de texto[0] a texto[tamanho - 1], depois de conferir o tamanho.
; Usam apenas registradores voláteis tanto na convenção do Windows (Win64) quanto na
; System V (Linux, macOS e BSD), por isso não salvam nem restauram registradores.
;
; Montagem:
;   nasm -f win64  cpf.asm   Windows (convenção Win64, funções exportadas para DLL)
;   nasm -f elf64  cpf.asm   Linux e BSD (System V)
;   nasm -f macho64 cpf.asm  macOS (System V, símbolos com sublinhado)
; Definir ABI_SYSV força a convenção System V em qualquer formato (usado nos testes).

bits 64
default rel

%ifidn __OUTPUT_FORMAT__, win64
    %ifndef ABI_SYSV
        %define ABI_WIN64
    %endif
%endif

%ifidn __OUTPUT_FORMAT__, macho64
    %define SIMBOLO(nome) _ %+ nome
%else
    %define SIMBOLO(nome) nome
%endif

; Códigos de retorno de cpf_verificar.
CPF_VALIDO              equ 0
CPF_FORMATO_INVALIDO    equ 1
CPF_CARACTERE_INVALIDO  equ 2
CPF_DIGITOS_REPETIDOS   equ 3
CPF_DV_INCORRETO        equ 4

; Multiplicando para o quociente da divisão por 11: q = (x * 47663) >> 19. Exato para
; 0 <= x <= 104857; aqui x não passa de 10 * 585 = 5850 (maior soma ponderada).
RECIPROCO_DE_11         equ 47663
DESLOCAMENTO_DO_RECIPROCO equ 19

; Onze e nove dígitos iguais a 1, um por grupo de 4 bits: multiplicados por um dígito,
; dão a sequência repetida desse dígito no formato empacotado.
REPETICAO_11            equ 0x11111111111
REPETICAO_9             equ 0x111111111

; ------------------------------------------------------------------------------------------
; Macros do corpo comum. Convenção interna: r8 = texto, r9 = tamanho. Registradores usados:
; rax, rcx, rdx, r8, r9, r10 e r11, voláteis nas duas convenções.
; ------------------------------------------------------------------------------------------

; Lê os dígitos do texto para rax, empacotados em grupos de 4 bits, o primeiro dígito nos
; bits mais altos. %1 = quantidade de dígitos (11 ou 9); %2 e %3 = rótulos de saída para
; formato inválido e caractere inválido.
%macro LER_DIGITOS 3
    xor     eax, eax
    test    r8, r8
    jz      %2
    cmp     r9, %1
    je      %%percorrer
    ; Com máscara: 9 dígitos + 2 pontos, ou 11 dígitos + 2 pontos + hífen.
  %if %1 == 11
    cmp     r9, 14
  %else
    cmp     r9, 11
  %endif
    jne     %2
    cmp     byte [r8 + 3], '.'
    jne     %3
    cmp     byte [r8 + 7], '.'
    jne     %3
  %if %1 == 11
    cmp     byte [r8 + 11], '-'
    jne     %3
  %endif
%%percorrer:
    ; Qualquer byte que não seja dígito fica fora da contagem. Como os separadores já foram
    ; conferidos, a contagem só fecha com a quantidade esperada se não houver outro caractere.
    ; O laço não tem desvio que dependa do conteúdo: o dígito entra por cmovb e a contagem
    ; soma o carry da comparação, o que mantém o tempo estável para qualquer texto.
    xor     ecx, ecx
    xor     r10d, r10d
    align   16
%%laco:
    movzx   edx, byte [r8 + rcx]
    sub     edx, '0'
    mov     r11, rax
    shl     r11, 4
    or      r11, rdx
    cmp     edx, 10
    cmovb   rax, r11
    adc     r10d, 0
    inc     rcx
    cmp     rcx, r9
    jb      %%laco
    cmp     r10d, %1
    jne     %3
%endmacro

; Desvia para %3 se os %2 dígitos empacotados em rax forem todos iguais. Usa rcx e rdx.
%macro DESVIAR_SE_REPETIDOS 3
    mov     edx, eax
    and     edx, 0xF
    mov     rcx, %1
    imul    rdx, rcx
    cmp     rdx, rax
    je      %3
%endmacro

; Soma ponderada dos dígitos empacotados em rax: o dígito do deslocamento %1 recebe o peso
; %2, e os seguintes, pesos decrescentes até %3. Acumula d * peso em r11d e d * (peso - 1)
; em r10d, que são as duas somas do CPF. Usa rcx, rdx, r8 e r9.
%macro SOMAR_PESOS 3
    xor     r10d, r10d
    xor     r11d, r11d
    mov     ecx, %1
    mov     r9d, %2
%%laco:
    mov     rdx, rax
    shr     rdx, cl
    and     edx, 0xF
    mov     r8d, edx
    imul    r8d, r9d
    add     r11d, r8d
    sub     r8d, edx
    add     r10d, r8d
    sub     ecx, 4
    dec     r9d
    cmp     r9d, %3
    jae     %%laco
%endmacro

; Converte a soma ponderada em %1 no dígito verificador: resto de (soma * 10) por 11, com o
; resto 10 valendo 0. %2 é registrador auxiliar de 32 bits.
%macro DIGITO_VERIFICADOR 2
    imul    %1, %1, 10
    imul    %2, %1, RECIPROCO_DE_11
    shr     %2, DESLOCAMENTO_DO_RECIPROCO
    imul    %2, %2, 11
    sub     %1, %2
    xor     %2, %2
    cmp     %1, 10
    cmove   %1, %2
%endmacro

; Corpo de cpf_verificar e de cpf_validar; os parâmetros são os valores devolvidos em cada
; situação: válido, formato inválido, caractere inválido, repetidos, dígito incorreto.
%macro CORPO_VERIFICAR 5
    LER_DIGITOS 11, %%formato, %%caractere
    DESVIAR_SE_REPETIDOS REPETICAO_11, 11, %%repetidos
    ; Dez primeiros dígitos (deslocamentos 40 a 4): pesos 11 a 2 na segunda soma e 10 a 1 na
    ; primeira. O peso 1 leva o décimo dígito para a primeira soma; ele é retirado abaixo.
    SOMAR_PESOS 40, 11, 2
    mov     rdx, rax
    shr     rdx, 4
    and     edx, 0xF
    sub     r10d, edx
    DIGITO_VERIFICADOR r10d, r8d
    cmp     r10d, edx
    jne     %%incorreto
    ; A segunda soma já inclui o décimo dígito, que é o primeiro verificador.
    DIGITO_VERIFICADOR r11d, r8d
    mov     edx, eax
    and     edx, 0xF
    cmp     r11d, edx
    jne     %%incorreto
    mov     eax, %1
    ret
%%formato:
    mov     eax, %2
    ret
%%caractere:
    mov     eax, %3
    ret
%%repetidos:
    mov     eax, %4
    ret
%%incorreto:
    mov     eax, %5
    ret
%endmacro

; Ponto de entrada público: aplica a convenção de chamada e salta para o corpo comum.
%macro ENTRADA 2
  %ifidn __OUTPUT_FORMAT__, elf64
global SIMBOLO(%1):function
  %else
global SIMBOLO(%1)
  %endif
SIMBOLO(%1):
  %ifidn __OUTPUT_FORMAT__, elf64
    endbr64
  %endif
  %ifdef ABI_WIN64
    mov     r8, rcx
    mov     r9, rdx
  %else
    mov     r8, rdi
    mov     r9, rsi
  %endif
    jmp     %2
%endmacro

section .text

ENTRADA cpf_verificar, verificar_interno
ENTRADA cpf_validar, validar_interno
ENTRADA cpf_calcular_dv, calcular_dv_interno

align 16
verificar_interno:
    CORPO_VERIFICAR CPF_VALIDO, CPF_FORMATO_INVALIDO, CPF_CARACTERE_INVALIDO, CPF_DIGITOS_REPETIDOS, CPF_DV_INCORRETO

align 16
validar_interno:
    CORPO_VERIFICAR 1, 0, 0, 0, 0

align 16
calcular_dv_interno:
    LER_DIGITOS 9, .formato, .caractere
    DESVIAR_SE_REPETIDOS REPETICAO_9, 9, .repetidos
    ; Nove dígitos (deslocamentos 32 a 0): pesos 10 a 2 na primeira soma e 11 a 3 na segunda.
    SOMAR_PESOS 32, 11, 3
    ; O primeiro verificador entra na segunda soma com peso 2.
    DIGITO_VERIFICADOR r10d, r8d
    lea     r11d, [r11 + r10 * 2]
    DIGITO_VERIFICADOR r11d, r8d
    ; Resultado: primeiro verificador * 10 + segundo.
    lea     eax, [r10 + r10 * 4]
    lea     eax, [r11 + rax * 2]
    ret
.formato:
    mov     eax, -CPF_FORMATO_INVALIDO
    ret
.caractere:
    mov     eax, -CPF_CARACTERE_INVALIDO
    ret
.repetidos:
    mov     eax, -CPF_DIGITOS_REPETIDOS
    ret

%ifdef ABI_WIN64
; Exportações da DLL, lidas pelo linker na seção de diretivas do objeto.
section .drectve info
    db '-export:cpf_verificar -export:cpf_validar -export:cpf_calcular_dv '
%endif

%ifidn __OUTPUT_FORMAT__, elf64
; Pilha não executável e compatibilidade com CET (IBT e pilha de sombra) no Linux.
section .note.GNU-stack noalloc noexec nowrite progbits
section .note.gnu.property note alloc noexec nowrite align=8
    dd 4, 16, 5
    db 'GNU', 0
    dd 0xc0000002, 4, 3
    dd 0
%endif
