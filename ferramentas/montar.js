#!/usr/bin/env node
// Monta os artefatos de dist/ e o módulo js/cpf-wasm.js a partir das fontes em src/.
//
// Ferramentas, localizadas pela variável de ambiente ou pelo PATH:
//   NASM      montador x86-64 (https://www.nasm.us)
//   LLD       linker LLD (rust-lld, ld.lld ou lld-link); procurado também na instalação do Rust
//   WAT2WASM  montador de WebAssembly do wabt; sem ele, usa npx -p wabt@1.0.36
//
// Uso: node ferramentas/montar.js [--somente=wasm|x86-64]

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const somente = process.argv.find((argumento) => argumento.startsWith('--somente='))?.split('=')[1] ?? null;
const VERSAO_DO_WABT = '1.0.36';

/** Executa um programa e interrompe a montagem com a saída dele em caso de erro. */
function executar(programa, argumentos, opcoes = {}) {
  try {
    return execFileSync(programa, argumentos, { cwd: raiz, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', ...opcoes });
  } catch (erro) {
    throw new Error(`Falha em ${programa} ${argumentos.join(' ')}\n${erro.stdout ?? ''}${erro.stderr ?? erro.message}`);
  }
}

/** Caminho do programa: variável de ambiente, PATH ou os candidatos informados. */
function localizar(variavel, nomes, candidatos = []) {
  if (process.env[variavel]) return process.env[variavel];
  for (const nome of nomes) {
    try {
      execFileSync(nome, ['--version'], { stdio: 'ignore' });
      return nome;
    } catch {
      // Tenta o próximo nome.
    }
  }
  return candidatos.find((caminho) => existsSync(caminho)) ?? null;
}

/** rust-lld da instalação do Rust, quando houver. */
function lldDoRust() {
  const pasta = join(homedir(), '.rustup', 'toolchains');
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta).flatMap((toolchain) => {
    const rustlib = join(pasta, toolchain, 'lib', 'rustlib');
    if (!existsSync(rustlib)) return [];
    return readdirSync(rustlib).map((alvo) => join(rustlib, alvo, 'bin', process.platform === 'win32' ? 'rust-lld.exe' : 'rust-lld'));
  });
}

/** Script do npx que acompanha o Node, executado sem shell intermediário. */
function npxCli() {
  const caminho = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js');
  if (!existsSync(caminho)) throw new Error('wat2wasm não encontrado: instale o wabt ou informe o caminho em WAT2WASM');
  return caminho;
}

function montarWasm() {
  const wat = 'src/wasm/cpf.wat';
  const wasm = 'dist/cpf.wasm';
  mkdirSync(join(raiz, 'dist'), { recursive: true });
  const wat2wasm = localizar('WAT2WASM', ['wat2wasm']);
  if (wat2wasm) executar(wat2wasm, [wat, '-o', wasm]);
  else executar(process.execPath, [npxCli(), '-y', '-p', `wabt@${VERSAO_DO_WABT}`, 'wat2wasm', wat, '-o', wasm]);
  const bytes = readFileSync(join(raiz, wasm));
  writeFileSync(
    join(raiz, 'js', 'cpf-wasm.js'),
    [
      '// Gerado por ferramentas/montar.js a partir de src/wasm/cpf.wat. Não edite.',
      '',
      `/** Bytes do módulo WebAssembly (${bytes.length} bytes). */`,
      `export const MODULO_WASM = Uint8Array.from(atob('${bytes.toString('base64')}'), (caractere) => caractere.charCodeAt(0));`,
      '',
    ].join('\n'),
  );
  console.log(`dist/cpf.wasm: ${bytes.length} bytes`);
}

function montarX86() {
  const nasm = localizar('NASM', ['nasm']);
  const lld = localizar('LLD', ['rust-lld', 'ld.lld'], lldDoRust());
  if (!nasm) throw new Error('NASM não encontrado: instale-o ou informe o caminho em NASM');
  const fonte = join(raiz, 'src', 'x86-64', 'cpf.asm');
  const destinos = {
    windows: join(raiz, 'dist', 'windows-x64'),
    linux: join(raiz, 'dist', 'linux-x64'),
    macos: join(raiz, 'dist', 'macos-x64'),
  };
  Object.values(destinos).forEach((pasta) => mkdirSync(pasta, { recursive: true }));
  executar(nasm, ['-f', 'win64', '-Werror', fonte, '-o', join(destinos.windows, 'cpf.obj')]);
  executar(nasm, ['-f', 'elf64', '-Werror', fonte, '-o', join(destinos.linux, 'cpf.o')]);
  executar(nasm, ['-f', 'macho64', '-Werror', fonte, '-o', join(destinos.macos, 'cpf.o')]);
  console.log('objetos: windows-x64/cpf.obj, linux-x64/cpf.o, macos-x64/cpf.o');
  if (!lld) {
    console.log('LLD não encontrado: as bibliotecas dinâmicas não foram geradas');
    return;
  }
  // DLL sem dependências: sem ponto de entrada, sem biblioteca padrão e com as proteções do
  // Windows (ASLR de 64 bits, DEP e compatibilidade com CET). -Brepro torna a saída reproduzível.
  executar(lld, [
    '-flavor', 'link', '-dll', '-noentry', '-nodefaultlib', '-machine:x64', '-Brepro',
    '-dynamicbase', '-highentropyva', '-nxcompat', '-cetcompat',
    join(destinos.windows, 'cpf.obj'), `-out:${join(destinos.windows, 'cpf.dll')}`, `-implib:${join(destinos.windows, 'cpf.lib')}`,
  ]);
  // Biblioteca compartilhada com RELRO completo, pilha não executável e build-id determinístico.
  executar(lld, [
    '-flavor', 'gnu', '-shared', '-soname', 'libcpf.so', '-z', 'relro', '-z', 'now', '-z', 'noexecstack',
    '--build-id=sha1', '--hash-style=both',
    join(destinos.linux, 'cpf.o'), '-o', join(destinos.linux, 'libcpf.so'),
  ]);
  console.log('bibliotecas: windows-x64/cpf.dll e cpf.lib, linux-x64/libcpf.so');
}

if (somente !== 'x86-64') montarWasm();
if (somente !== 'wasm') montarX86();
