; Usado só nos testes: confere que as funções preservam os registradores não voláteis da
; convenção Win64 (rbx, rbp, rdi, rsi e r12 a r15). Cada adaptador grava valores conhecidos
; nesses registradores, chama a função e devolve 99 se algum deles mudou; senão, devolve o
; resultado da função. Montagem: nasm -f win64 -I src/x86-64/ test/x86-64/preserva.asm

%include "cpf.asm"

section .text

%define SENTINELA(n) (0x5A5A5A5A00000000 + n)

%macro ADAPTADOR 2
global %1
%1:
    push    rbx
    push    rbp
    push    rdi
    push    rsi
    push    r12
    push    r13
    push    r14
    push    r15
    ; Oito empilhamentos mantêm o desalinhamento de 8; 40 bytes alinham a pilha e reservam
    ; os 32 bytes de área de sombra exigidos pela convenção.
    sub     rsp, 40
    mov     rbx, SENTINELA(1)
    mov     rbp, SENTINELA(2)
    mov     rdi, SENTINELA(3)
    mov     rsi, SENTINELA(4)
    mov     r12, SENTINELA(5)
    mov     r13, SENTINELA(6)
    mov     r14, SENTINELA(7)
    mov     r15, SENTINELA(8)
    call    %2
    mov     r10, SENTINELA(1)
    cmp     rbx, r10
    jne     %%alterado
    mov     r10, SENTINELA(2)
    cmp     rbp, r10
    jne     %%alterado
    mov     r10, SENTINELA(3)
    cmp     rdi, r10
    jne     %%alterado
    mov     r10, SENTINELA(4)
    cmp     rsi, r10
    jne     %%alterado
    mov     r10, SENTINELA(5)
    cmp     r12, r10
    jne     %%alterado
    mov     r10, SENTINELA(6)
    cmp     r13, r10
    jne     %%alterado
    mov     r10, SENTINELA(7)
    cmp     r14, r10
    jne     %%alterado
    mov     r10, SENTINELA(8)
    cmp     r15, r10
    je      %%fim
%%alterado:
    mov     eax, 99
%%fim:
    add     rsp, 40
    pop     r15
    pop     r14
    pop     r13
    pop     r12
    pop     rsi
    pop     rdi
    pop     rbp
    pop     rbx
    ret
%endmacro

ADAPTADOR preserva_verificar, cpf_verificar
ADAPTADOR preserva_validar, cpf_validar
ADAPTADOR preserva_calcular_dv, cpf_calcular_dv

section .drectve info
    db '-export:preserva_verificar -export:preserva_validar -export:preserva_calcular_dv '
