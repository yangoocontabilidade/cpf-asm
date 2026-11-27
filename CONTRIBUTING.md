# Como contribuir

Obrigado pelo interesse no cpf-asm. Este guia reúne o que se espera de uma contribuição.

## Princípios

- **As duas versões andam juntas.** Toda mudança de regra vale para `src/x86-64/cpf.asm` e `src/wasm/cpf.wat`, e para a implementação de referência em `test/auxiliares/referencia.js`.
- **Segurança antes de desempenho.** Nenhuma leitura antes de conferir o tamanho, nenhuma escrita na memória e nenhum uso de registrador não volátil sem salvá-lo.
- **Medição, não suposição.** Otimizações vêm acompanhadas de medições com `ferramentas/medir-desempenho.js` ou `ferramentas/medir-nativo.ps1`.

## Antes de abrir um pull request

1. Monte os artefatos com `node ferramentas/montar.js` (ver o README para as ferramentas).
2. Rode `npm test`. No Windows, defina `NASM` e `LLD` para que os testes da convenção System V e da preservação de registradores também rodem.
3. Atualize a documentação em `docs/` e o [CHANGELOG](CHANGELOG.md), na seção "Não publicado".

## Estilo

- Nomes e comentários em português; comentários explicam o porquê, não repetem o código.
- Assembly na sintaxe do NASM, com as macros do arquivo para os trechos comuns às funções.
- Mensagens de commit curtas, no imperativo e em português.

## Licença das contribuições

Ao contribuir, você concorda que sua contribuição seja distribuída sob a [licença MIT](LICENSE) do projeto.
