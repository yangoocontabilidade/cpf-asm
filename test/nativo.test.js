import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calcularReferencia, gerarCasos, verificarReferencia } from './auxiliares/referencia.js';

// A versão x86-64 é exercitada no Windows: a DLL é carregada por um testador em C# compilado
// pelo PowerShell. As DLLs só de teste (adaptador System V e conferência dos registradores)
// são montadas quando NASM e LLD estão disponíveis nas variáveis de ambiente.

const raiz = fileURLToPath(new URL('..', import.meta.url));
const DLL = join(raiz, 'dist', 'windows-x64', 'cpf.dll');
const noWindows = process.platform === 'win32';

/** Arquivo de casos no formato do testador: função, esperado e texto em hexadecimal. */
function escreverCasos(pasta) {
  const { verificar, calcular } = gerarCasos();
  const linhas = [];
  for (const texto of verificar) {
    const bytes = Buffer.from(texto, 'utf8');
    const esperado = verificarReferencia(bytes.toString('latin1'));
    linhas.push(`verificar\t${esperado}\t${bytes.toString('hex')}`, `validar\t${esperado === 0 ? 1 : 0}\t${bytes.toString('hex')}`);
  }
  for (const texto of calcular) {
    const bytes = Buffer.from(texto, 'utf8');
    linhas.push(`calcular_dv\t${calcularReferencia(bytes.toString('latin1'))}\t${bytes.toString('hex')}`);
  }
  linhas.push('verificar\t1\tnulo', 'validar\t0\tnulo', 'calcular_dv\t-1\tnulo');
  const arquivo = join(pasta, 'casos.tsv');
  writeFileSync(arquivo, `${linhas.join('\n')}\n`);
  return { arquivo, quantidade: linhas.length };
}

function testarDll(dll, casos, prefixo) {
  const saida = execFileSync(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(raiz, 'test', 'auxiliares', 'testar-dll.ps1'), '-Dll', dll, '-Casos', casos, '-Prefixo', prefixo],
    { encoding: 'utf8' },
  );
  const resumo = saida.match(/total=(\d+) falhas=(\d+)/);
  assert.ok(resumo, saida);
  return { total: Number(resumo[1]), falhas: Number(resumo[2]), saida };
}

/** Monta uma DLL de teste a partir de um arquivo de test/x86-64, ou devolve nulo sem as ferramentas. */
function montarDllDeTeste(pasta, fonte, definicoes = []) {
  const { NASM: nasm, LLD: lld } = process.env;
  if (!nasm || !lld) return null;
  const objeto = join(pasta, `${fonte}.obj`);
  const dll = join(pasta, `${fonte}.dll`);
  execFileSync(nasm, ['-f', 'win64', ...definicoes, '-I', `${join(raiz, 'src', 'x86-64')}/`, join(raiz, 'test', 'x86-64', `${fonte}.asm`), '-o', objeto]);
  execFileSync(lld, ['-flavor', 'link', '-dll', '-noentry', '-nodefaultlib', '-machine:x64', objeto, `-out:${dll}`]);
  return dll;
}

describe('versão x86-64 no Windows', { skip: !noWindows || !existsSync(DLL) ? 'requer Windows e dist/windows-x64/cpf.dll' : false }, () => {
  const pasta = noWindows ? mkdtempSync(join(tmpdir(), 'cpf-asm-')) : null;
  const casos = noWindows ? escreverCasos(pasta) : null;

  test('a DLL confere com a referência em todos os casos', () => {
    const { total, falhas, saida } = testarDll(DLL, casos.arquivo, 'cpf_');
    assert.equal(total, casos.quantidade);
    assert.equal(falhas, 0, saida);
  });

  test('as entradas System V (Linux e macOS) conferem com a referência', (contexto) => {
    const dll = montarDllDeTeste(pasta, 'sysv', ['-DABI_SYSV']);
    if (!dll) return contexto.skip('defina NASM e LLD para montar a DLL de teste');
    const { falhas, saida } = testarDll(dll, casos.arquivo, 'sysv_');
    assert.equal(falhas, 0, saida);
  });

  test('os registradores não voláteis do Windows são preservados', (contexto) => {
    const dll = montarDllDeTeste(pasta, 'preserva');
    if (!dll) return contexto.skip('defina NASM e LLD para montar a DLL de teste');
    const { falhas, saida } = testarDll(dll, casos.arquivo, 'preserva_');
    assert.equal(falhas, 0, saida);
  });

  test.after?.(() => pasta && rmSync(pasta, { recursive: true, force: true }));
});
