/*
 * Exemplo em C com a versão x86-64 do cpf-asm.
 *
 * Linux:   cc -O2 -I include exemplos/c/exemplo.c dist/linux-x64/cpf.o -o exemplo
 * Windows: cl /O2 /I include exemplos\c\exemplo.c dist\windows-x64\cpf.obj
 */

#include <stdio.h>
#include <string.h>

#include "cpf.h"

int main(void) {
    const char *exemplos[] = { "529.982.247-25", "52998224725", "529.982.247-24", "111.111.111-11", "529.982.247" };
    for (size_t i = 0; i < sizeof exemplos / sizeof exemplos[0]; i++) {
        printf("%-16s verificar = %d\n", exemplos[i], cpf_verificar(exemplos[i], strlen(exemplos[i])));
    }
    int32_t dv = cpf_calcular_dv("529982247", 9);
    if (dv >= 0) printf("dígitos verificadores de 529982247: %02d\n", dv);
    return 0;
}
