# cpf-asm: validador de CPF em assembly (WebAssembly e x86-64)

[![npm](https://img.shields.io/npm/v/cpf-asm.svg)](https://www.npmjs.com/package/cpf-asm)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)
[![WebAssembly: 561 bytes](https://img.shields.io/badge/wasm-561%20bytes-654ff0.svg)](dist/cpf.wasm)
[![Sem dependências](https://img.shields.io/badge/depend%C3%AAncias-0-brightgreen.svg)](package.json)

O **cpf-asm** valida **CPF** (Cadastro de Pessoas Físicas) com código escrito à mão em **assembly**, em duas versões com o mesmo algoritmo:

- **WebAssembly**: um módulo de **561 bytes** para JavaScript, no **Node.js**, no **navegador**, no **Deno** e no **Bun**, publicado no npm com API síncrona e tipos para TypeScript;
- **x86-64 nativo** (NASM): biblioteca para **Windows** (DLL de 2 KB) e **Linux** (`.so`), e objeto para **macOS**, chamável de **C**, **C++**, **Python**, **Rust**, **Go** e outras linguagens.

Ele confere o formato, recusa sequências de dígitos repetidos e verifica os dois **dígitos verificadores**; também calcula os verificadores de uma base de 9 dígitos, formata o CPF e gera CPFs válidos para testes. Mantido pela [Yangoo Contabilidade Digital](https://yangoocontabilidadedigital.com/).

```js
import { validarCpf } from 'cpf-asm';

validarCpf('529.982.247-25'); // true
```

## Destaques

| | |
|---|---|
| **Leve** | WebAssembly de 561 bytes, embutido no pacote; DLL de 2 KB e `.so` de 5 KB sem dependências |
| **Rápido** | Cerca de 45 ns por validação no Node.js pela API, 4 vezes menos que uma validação típica com expressões regulares; na versão nativa, de 14 a 20 ns |
| **Seguro** | Lê só os bytes informados, depois de conferir o tamanho; não escreve na memória, não aloca e não usa a pilha; binários com ASLR, DEP, RELRO e CET |
| **Preciso** | Testado contra uma implementação de referência em dezenas de milhares de casos, nas duas versões, inclusive a convenção de chamada de Linux e macOS |
| **Sem estado** | Pode ser chamado de várias threads ao mesmo tempo |

## Instalação

```bash
npm install cpf-asm
```

Requisito: Node.js 20 ou superior, ou um navegador atual. O módulo WebAssembly vem embutido no JavaScript e é carregado de forma síncrona, sem `fetch` nem leitura de arquivo.

## Uso em JavaScript e TypeScript

```js
import { validarCpf, verificarCpf, calcularDigitosVerificadores, formatarCpf, gerarCpf, CODIGOS } from 'cpf-asm';

validarCpf('52998224725');            // true
validarCpf('529.982.247-24');         // false

verificarCpf('111.111.111-11');
// { valido: false, codigo: 3, motivo: 'Sequência de dígitos repetidos' }

calcularDigitosVerificadores('529982247'); // '25'
formatarCpf('52998224725');                // '529.982.247-25'
gerarCpf({ formatado: true });             // por exemplo '348.716.290-31'
```

| Código | Constante | Motivo |
|---:|---|---|
| 0 | `CODIGOS.VALIDO` | CPF válido |
| 1 | `CODIGOS.FORMATO_INVALIDO` | Tamanho ou formato inválido |
| 2 | `CODIGOS.CARACTERE_INVALIDO` | Caractere inválido |
| 3 | `CODIGOS.DIGITOS_REPETIDOS` | Sequência de dígitos repetidos |
| 4 | `CODIGOS.DV_INCORRETO` | Dígito verificador incorreto |

São aceitos **11 dígitos** (`52998224725`) ou o **formato completo** (`529.982.247-25`). Máscaras parciais, espaços e outros separadores são recusados; para aceitá-los, remova os caracteres que não são dígitos antes de validar. O módulo WebAssembly também pode ser usado diretamente, por `cpf-asm/wasm`.

## Uso nativo (C, Python e outras linguagens)

Os binários estão em `dist/` e o cabeçalho, em [include/cpf.h](include/cpf.h):

```c
int32_t cpf_verificar(const char *texto, size_t tamanho);   /* 0 a 4, como na tabela acima */
int32_t cpf_validar(const char *texto, size_t tamanho);     /* 1 válido, 0 inválido */
int32_t cpf_calcular_dv(const char *base, size_t tamanho);  /* 0 a 99, ou o código negativo */
```

| Sistema | Arquivos |
|---|---|
| Windows x64 | `dist/windows-x64/cpf.dll`, `cpf.lib` e `cpf.obj` |
| Linux x86-64 | `dist/linux-x64/libcpf.so` e `cpf.o` |
| macOS x86-64 | `dist/macos-x64/cpf.o` |

Exemplos: [C](exemplos/c/exemplo.c), [Python com ctypes](exemplos/python/cpf_asm.py) e [navegador sem empacotador](exemplos/navegador.html).

```python
from cpf_asm import validar_cpf
validar_cpf("529.982.247-25")  # True
```

## Desempenho

Medido com `npm run medir` (WebAssembly) e `ferramentas/medir-nativo.ps1` (x86-64), em um processador x86-64 de notebook. Os números variam com a máquina e com a frequência do processador.

| Implementação | Tempo por validação |
|---|---:|
| x86-64 nativo, `cpf_validar` | 14 a 20 ns |
| WebAssembly, função crua | cerca de 27 ns |
| WebAssembly pela API `validarCpf` (inclui copiar o texto) | cerca de 45 ns |
| JavaScript típico com expressões regulares | cerca de 190 ns |

## Como funciona

Os 11 dígitos são empacotados em um único inteiro de 64 bits, 4 bits por dígito. Com isso, a recusa de dígitos repetidos é uma multiplicação e uma comparação, e as duas somas ponderadas saem de um só laço. Na versão x86-64, a divisão por 11 vira multiplicação e deslocamento, e o laço de leitura não tem desvio que dependa do conteúdo. Os detalhes estão em [docs/algoritmo.md](docs/algoritmo.md). As garantias de memória, as convenções de chamada e as proteções dos binários estão em [docs/seguranca.md](docs/seguranca.md).

```
cpf-asm/
├── src/
│   ├── x86-64/cpf.asm    versão x86-64 (NASM), Windows, Linux e macOS
│   └── wasm/cpf.wat      versão WebAssembly (formato de texto)
├── include/cpf.h         cabeçalho C da versão nativa
├── js/                   API JavaScript e tipos para TypeScript
├── dist/                 binários montados
├── exemplos/             C, Python e navegador
├── ferramentas/          montagem e medição de desempenho
├── test/                 testes das duas versões e implementação de referência
└── docs/                 algoritmo e segurança
```

## Montagem e testes

Os binários de `dist/` e o módulo `js/cpf-wasm.js` são gerados a partir das fontes:

```bash
NASM=/caminho/nasm LLD=/caminho/rust-lld node ferramentas/montar.js
npm test
```

| Ferramenta | Uso |
|---|---|
| [NASM](https://www.nasm.us) | Montagem da versão x86-64 |
| LLD (`rust-lld`, `ld.lld` ou `lld-link`) | DLL e `.so`; procurado também na instalação do Rust |
| wabt (`wat2wasm`) | Montagem da versão WebAssembly; sem ele instalado, a ferramenta usa `npx wabt@1.0.36` |

Os testes da versão WebAssembly rodam em qualquer sistema. No Windows, os testes também carregam a DLL e, com `NASM` e `LLD` definidos, montam os adaptadores que exercitam a convenção System V e conferem a preservação dos registradores.

## Limites

A validação confere a **estrutura** do número. Ela não indica se o CPF foi emitido, a quem pertence nem a situação cadastral na Receita Federal. Leia o [aviso legal](AVISO-LEGAL.md).

## Sobre a Yangoo Contabilidade Digital

O cpf-asm é mantido pela [Yangoo Contabilidade Digital](https://yangoocontabilidadedigital.com/), contabilidade digital, consultiva e com atendimento humano, especializada em negócios digitais, prestadores de serviços, mercado criativo, tecnologia e inovação. Com matriz em Itapema/SC e filiais em Botucatu/SP e Brasília/DF, atende empresas em todo o Brasil e negócios com operações no exterior.

A Yangoo publica ferramentas de código aberto para a rotina fiscal e contábil, como a [Calculadora da Reforma Tributária](https://yangoocontabilidade.github.io/calculadora-reforma-tributaria/) e a biblioteca [calculadora-rtc](https://www.npmjs.com/package/calculadora-rtc).

| Canal | Endereço |
|---|---|
| Site | [yangoocontabilidadedigital.com](https://yangoocontabilidadedigital.com/) |
| Blog | [yangoocontabilidadedigital.com/blog](https://yangoocontabilidadedigital.com/blog/) |
| GitHub | [github.com/yangoocontabilidade](https://github.com/yangoocontabilidade) |
| npm | [npmjs.com/~yangoo-contabilidade](https://www.npmjs.com/~yangoo-contabilidade) |
| Instagram | [@yangoocontabilidadedigital](https://www.instagram.com/yangoocontabilidadedigital/) |
| YouTube | [Yangoo Contabilidade Digital](https://www.youtube.com/@yangoocontabilidadedigital) |
| X | [@yangoo_oficial](https://x.com/yangoo_oficial) |

## Licença

[MIT](LICENSE). Contribuições: [CONTRIBUTING.md](CONTRIBUTING.md). Histórico: [CHANGELOG.md](CHANGELOG.md).
