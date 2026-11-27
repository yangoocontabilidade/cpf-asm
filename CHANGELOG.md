# Changelog

Todas as mudanças relevantes do projeto são registradas aqui. O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto adota o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Não publicado]

## [0.1.0] - 2026-11-27

Primeira versão.

### Adicionado

- Validação de CPF em assembly x86-64 (NASM) para Windows, Linux e macOS: `cpf_verificar`, `cpf_validar` e `cpf_calcular_dv`, com cabeçalho C.
- Mesma validação em WebAssembly (561 bytes), com API JavaScript síncrona: `validarCpf`, `verificarCpf`, `calcularDigitosVerificadores`, `formatarCpf` e `gerarCpf`, e tipos para TypeScript.
- DLL do Windows e biblioteca compartilhada do Linux sem dependências, com ASLR, DEP, RELRO e compatibilidade com CET.
- Exemplos em C, Python e navegador; ferramentas de montagem e de medição de desempenho.
- Testes das duas versões contra uma implementação de referência, inclusive da convenção System V e da preservação de registradores.
