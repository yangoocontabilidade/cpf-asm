; Rotina de medição da versão nativa no Windows: chama cpf_validar repetidas vezes, para que
; o tempo medido não inclua o custo da chamada vinda de outra linguagem.
;
;   int64_t medir_validar(const char *texto, size_t tamanho, uint64_t repeticoes);
;       devolve quantas chamadas resultaram em CPF válido.
;
; Montagem: nasm -f win64 -I src/x86-64/ ferramentas/medicao.asm (usado por medir-nativo.ps1)

%include "cpf.asm"

section .text

global medir_validar
medir_validar:
    push    rbx
    push    rsi
    push    rdi
    push    r12
    ; Quatro empilhamentos deixam a pilha desalinhada em 8; 40 bytes alinham e reservam a
    ; área de sombra.
    sub     rsp, 40
    mov     rsi, rcx
    mov     rdi, rdx
    mov     r12, r8
    xor     ebx, ebx
.laco:
    test    r12, r12
    jz      .fim
    mov     rcx, rsi
    mov     rdx, rdi
    call    cpf_validar
    add     rbx, rax
    dec     r12
    jmp     .laco
.fim:
    mov     rax, rbx
    add     rsp, 40
    pop     r12
    pop     rdi
    pop     rsi
    pop     rbx
    ret

section .drectve info
    db '-export:medir_validar '
