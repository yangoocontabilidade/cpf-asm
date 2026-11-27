; Usado só nos testes: monta as entradas System V no formato do Windows e as expõe por
; adaptadores com a convenção Win64, para que a versão de Linux e macOS seja exercitada no
; Windows. Montagem: nasm -f win64 -DABI_SYSV -I src/x86-64/ test/x86-64/sysv.asm

%include "cpf.asm"

section .text

; Adaptador Win64 -> System V. rdi e rsi são preservados na convenção Win64 e precisam ser
; salvos; os dois empilhamentos e o ajuste de 8 bytes deixam a pilha alinhada em 16 na chamada.
%macro ADAPTADOR 2
global %1
%1:
    push    rdi
    push    rsi
    sub     rsp, 8
    mov     rdi, rcx
    mov     rsi, rdx
    call    %2
    add     rsp, 8
    pop     rsi
    pop     rdi
    ret
%endmacro

ADAPTADOR sysv_verificar, cpf_verificar
ADAPTADOR sysv_validar, cpf_validar
ADAPTADOR sysv_calcular_dv, cpf_calcular_dv

section .drectve info
    db '-export:sysv_verificar -export:sysv_validar -export:sysv_calcular_dv '
