/*
 * cpf-asm: validação de CPF em assembly x86-64.
 *
 * Funções implementadas em src/x86-64/cpf.asm. Ligue o objeto ou a biblioteca de dist/:
 * windows-x64/cpf.obj, cpf.dll e cpf.lib; linux-x64/cpf.o e libcpf.so; macos-x64/cpf.o.
 *
 * O texto é aceito só com dígitos ("52998224725") ou com a máscara completa
 * ("529.982.247-25"); a base, com 9 dígitos ou com a máscara "529.982.247". As funções não
 * alocam memória, não escrevem na memória e só leem os bytes texto[0] a texto[tamanho - 1].
 * Podem ser chamadas de várias threads ao mesmo tempo.
 */

#ifndef CPF_ASM_H
#define CPF_ASM_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* Códigos devolvidos por cpf_verificar. */
#define CPF_VALIDO 0
#define CPF_FORMATO_INVALIDO 1
#define CPF_CARACTERE_INVALIDO 2
#define CPF_DIGITOS_REPETIDOS 3
#define CPF_DV_INCORRETO 4

/* Verifica o CPF e devolve um dos códigos acima. Ponteiro nulo resulta em CPF_FORMATO_INVALIDO. */
int32_t cpf_verificar(const char *texto, size_t tamanho);

/* Devolve 1 se o CPF é válido e 0 caso contrário. */
int32_t cpf_validar(const char *texto, size_t tamanho);

/*
 * Dígitos verificadores da base de 9 dígitos, como número de 0 a 99 (25 para "529982247").
 * Em caso de erro, devolve o código negativo: -CPF_FORMATO_INVALIDO, -CPF_CARACTERE_INVALIDO
 * ou -CPF_DIGITOS_REPETIDOS.
 */
int32_t cpf_calcular_dv(const char *base, size_t tamanho);

#ifdef __cplusplus
}
#endif

#endif /* CPF_ASM_H */
