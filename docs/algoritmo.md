# Algoritmo

## Regras do CPF

O CPF tem 11 dígitos: os 9 primeiros formam a base, e os 2 últimos são dígitos verificadores calculados pelo módulo 11.

- **Primeiro verificador:** soma dos 9 dígitos da base com os pesos 10, 9, ..., 2. Se o resto da soma por 11 for 0 ou 1, o dígito é 0; senão, é 11 menos o resto.
- **Segundo verificador:** soma dos 9 dígitos da base e do primeiro verificador com os pesos 11, 10, ..., 2, com a mesma regra.

As duas regras equivalem a `((soma × 10) mod 11) mod 10`, forma usada no código: o resto 10 vira 0.

Sequências com todos os dígitos iguais (000.000.000-00, 111.111.111-11 e assim por diante) passam no cálculo dos verificadores, mas não são CPFs emitidos e são recusadas.

Exemplo, para 529.982.247-25:

| Dígito | 5 | 2 | 9 | 9 | 8 | 2 | 2 | 4 | 7 | **2** | **5** |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Peso do 1º verificador | 10 | 9 | 8 | 7 | 6 | 5 | 4 | 3 | 2 | | |
| Peso do 2º verificador | 11 | 10 | 9 | 8 | 7 | 6 | 5 | 4 | 3 | 2 | |

Primeira soma: 295; 295 mod 11 = 9; 11 − 9 = **2**. Segunda soma: 347; 347 mod 11 = 6; 11 − 6 = **5**.

## Formato aceito

| Entrada | Aceita |
|---|---|
| `52998224725` | 11 dígitos |
| `529.982.247-25` | 11 dígitos com a máscara completa |
| `529982247-25`, `529.982.24725`, ` 52998224725`, `529 982 247 25` | Não: máscara parcial, espaços ou outros separadores |

A regra estrita evita aceitar textos ambíguos. Para aceitar outros formatos, remova os caracteres que não são dígitos antes de validar.

## Implementação

As duas versões, x86-64 e WebAssembly, seguem os mesmos passos.

1. **Tamanho.** O texto deve ter 11 bytes (só dígitos) ou 14 (com máscara). Nos 14, os bytes das posições 3 e 7 devem ser `.` e o da posição 11, `-`. Nenhum byte é lido antes dessa conferência, e nenhum além do tamanho informado.
2. **Leitura dos dígitos.** Cada byte vira `byte - '0'`; se o resultado for de 0 a 9, o dígito entra num inteiro de 64 bits, em grupos de 4 bits, o primeiro nos bits mais altos (44 bits para 11 dígitos). Bytes que não são dígitos ficam fora da contagem. Como os separadores já foram conferidos, a contagem só chega a 11 se não houver outro caractere.
3. **Dígitos repetidos.** Todos os dígitos são iguais exatamente quando o valor empacotado é igual ao último dígito multiplicado por `0x11111111111` (um 1 em cada grupo de 4 bits): uma multiplicação e uma comparação, sem laço.
4. **Somas.** Um laço de 10 passos extrai cada dígito por deslocamento e acumula as duas somas ao mesmo tempo: `d × peso` na segunda e `d × (peso − 1)` na primeira. O décimo dígito entra na primeira soma com peso 1 e é retirado depois.
5. **Divisão por 11.** Na versão x86-64, o quociente é calculado por multiplicação e deslocamento, `q = (x × 47663) >> 19`, exato para 0 ≤ x ≤ 104.857; o maior valor possível é 10 × 585 = 5.850. Na versão WebAssembly, o resto é a instrução `i32.rem_u`, que os motores de JavaScript convertem na mesma técnica.
6. **Comparação.** O primeiro verificador é comparado ao décimo dígito e o segundo, ao décimo primeiro. A troca do resto 10 por 0 usa `cmov`, sem desvio.

O cálculo dos verificadores de uma base (`cpf_calcular_dv`) usa os mesmos passos para 9 dígitos e soma o primeiro verificador à segunda soma com peso 2.

## Laço de leitura sem desvio dependente do conteúdo

Na versão x86-64, o laço de leitura não tem desvio que dependa do byte lido: o dígito entra no valor empacotado por `cmovb`, e a contagem soma o carry da comparação (`adc`). O tempo de leitura depende só do tamanho do texto, o que também evita erros de previsão de desvio com entradas variadas.
