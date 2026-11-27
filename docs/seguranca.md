# Segurança e convenções de chamada

## Garantias das funções

| Garantia | Como é obtida |
|---|---|
| Nenhuma leitura fora do texto | O tamanho é conferido antes de qualquer leitura; só são aceitos 9, 11 ou 14 bytes, e os bytes lidos vão de `texto[0]` a `texto[tamanho - 1]`. Ponteiro nulo resulta em formato inválido, sem leitura. |
| Nenhuma escrita na memória | As funções só leem o texto; os resultados ficam em registradores. Na versão WebAssembly, um teste confere que a memória do módulo não muda. |
| Nenhuma alocação nem estado global | As funções não usam heap, variáveis globais nem a pilha, e podem ser chamadas de várias threads ao mesmo tempo. |
| Sem dependências | A versão x86-64 não chama nenhuma função externa; a DLL é ligada sem a biblioteca padrão. A versão WebAssembly não importa nada do ambiente. |
| Comportamento definido para qualquer entrada | Qualquer sequência de bytes e qualquer tamanho resultam num dos códigos documentados. |

## Convenções de chamada na versão x86-64

As funções públicas são pontos de entrada curtos que movem os argumentos para os registradores internos (`r8` = texto, `r9` = tamanho) e saltam para o corpo comum. O corpo é uma função folha que usa apenas `rax`, `rcx`, `rdx`, `r8`, `r9`, `r10` e `r11`, voláteis nas duas convenções:

| Convenção | Sistemas | Argumentos | Registradores preservados |
|---|---|---|---|
| Win64 | Windows | `rcx`, `rdx` | `rbx`, `rbp`, `rdi`, `rsi`, `r12` a `r15`, `xmm6` a `xmm15` |
| System V | Linux, macOS, BSD | `rdi`, `rsi` | `rbx`, `rbp`, `r12` a `r15` |

Por isso nenhum registrador precisa ser salvo, a pilha não é tocada e, no Windows, as funções não precisam de dados de desempilhamento (unwind): são funções folha que não alteram `rsp`.

## Proteções dos binários

| Binário | Proteções |
|---|---|
| `dist/linux-x64/libcpf.so` | Pilha não executável (`PT_GNU_STACK` sem execução), RELRO completo (`-z relro -z now`), código só com leitura e execução, nota `GNU_PROPERTY_X86_FEATURE_1_AND` com IBT e pilha de sombra (CET) e `endbr64` em cada ponto de entrada |
| `dist/windows-x64/cpf.dll` | ASLR de 64 bits (`HIGH_ENTROPY_VA`, `DYNAMIC_BASE`), DEP (`NX_COMPAT`), compatibilidade com CET e montagem reproduzível (`-Brepro`) |
| `dist/cpf.wasm` | Isolamento da própria WebAssembly: o módulo só acessa a sua memória e não importa funções do ambiente |

## Como as garantias são testadas

- A versão WebAssembly e a DLL do Windows são comparadas com uma implementação de referência independente em dezenas de milhares de casos fixos e sorteados, inclusive textos com bytes fora do ASCII, caracteres de controle e o ponteiro nulo.
- Na DLL, cada texto é copiado para uma área de memória do tamanho exato, de modo que uma leitura além do tamanho seria acusada por ferramentas de verificação de memória.
- As entradas System V são exercitadas no Windows por adaptadores montados só para os testes (`test/x86-64/sysv.asm`).
- Um adaptador grava valores conhecidos em `rbx`, `rbp`, `rdi`, `rsi` e `r12` a `r15`, chama cada função e confere que eles não mudaram (`test/x86-64/preserva.asm`).
- Uma versão com defeito proposital no cálculo do verificador é reprovada pelos testes, o que mostra que eles detectam erros.

## Limites

A validação confere a estrutura do número: formato, dígitos repetidos e dígitos verificadores. Ela não indica se o CPF foi emitido, a quem pertence nem a situação cadastral na Receita Federal.

Vulnerabilidades podem ser relatadas pelo recurso de relato privado de vulnerabilidades do GitHub (aba **Security** do repositório).
