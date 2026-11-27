import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CODIGOS, calcularDigitosVerificadores, formatarCpf, gerarCpf, validarCpf, verificarCpf } from '../js/index.js';
import { MODULO_WASM } from '../js/cpf-wasm.js';
import { calcularReferencia, gerarCasos, verificarReferencia } from './auxiliares/referencia.js';

const casos = gerarCasos();

describe('módulo WebAssembly', () => {
  test('o módulo embutido é o mesmo de dist/cpf.wasm', () => {
    assert.deepEqual(Buffer.from(MODULO_WASM), readFileSync(new URL('../dist/cpf.wasm', import.meta.url)));
    assert.ok(MODULO_WASM.length < 1024, `${MODULO_WASM.length} bytes`);
  });

  test('funções cruas conferem com a referência em todos os casos', () => {
    const { memoria, verificar, validar, calcular_dv: calcularDv } = new WebAssembly.Instance(new WebAssembly.Module(MODULO_WASM)).exports;
    const bytes = new Uint8Array(memoria.buffer);
    const gravar = (texto) => {
      const codificado = Buffer.from(texto, 'utf8');
      bytes.set(codificado, 100);
      return [codificado.length, codificado.toString('latin1')];
    };
    for (const texto of casos.verificar) {
      const [tamanho, comoBytes] = gravar(texto);
      const esperado = verificarReferencia(comoBytes);
      assert.equal(verificar(100, tamanho), esperado, `verificar(${JSON.stringify(texto)})`);
      assert.equal(validar(100, tamanho), esperado === 0 ? 1 : 0, `validar(${JSON.stringify(texto)})`);
    }
    for (const texto of casos.calcular) {
      const [tamanho, comoBytes] = gravar(texto);
      assert.equal(calcularDv(100, tamanho), calcularReferencia(comoBytes), `calcular_dv(${JSON.stringify(texto)})`);
    }
  });

  test('não escreve na memória', () => {
    const { memoria, verificar, calcular_dv: calcularDv } = new WebAssembly.Instance(new WebAssembly.Module(MODULO_WASM)).exports;
    const bytes = new Uint8Array(memoria.buffer);
    bytes.fill(0xa5);
    bytes.set(Buffer.from('529.982.247-25'), 0);
    const antes = Buffer.from(bytes).toString('base64');
    verificar(0, 14);
    calcularDv(0, 11);
    assert.equal(Buffer.from(bytes).toString('base64'), antes);
  });
});

describe('API JavaScript', () => {
  test('validação e motivo', () => {
    assert.equal(validarCpf('529.982.247-25'), true);
    assert.equal(validarCpf('52998224725'), true);
    assert.equal(validarCpf('52998224724'), false);
    assert.deepEqual(verificarCpf('111.111.111-11'), { valido: false, codigo: CODIGOS.DIGITOS_REPETIDOS, motivo: 'Sequência de dígitos repetidos' });
    assert.equal(verificarCpf('529.982.247-2').codigo, CODIGOS.FORMATO_INVALIDO);
    assert.equal(verificarCpf('529.982.247/25').codigo, CODIGOS.CARACTERE_INVALIDO);
    assert.equal(verificarCpf('529.982.247-26').codigo, CODIGOS.DV_INCORRETO);
    assert.equal(verificarCpf('5'.repeat(1000)).codigo, CODIGOS.FORMATO_INVALIDO);
    assert.equal(verificarCpf('５２９９８２２４７２５').codigo, CODIGOS.CARACTERE_INVALIDO);
  });

  test('a API concorda com a referência em todos os casos', () => {
    for (const texto of casos.verificar) assert.equal(verificarCpf(texto).codigo, verificarReferencia(texto), JSON.stringify(texto));
  });

  test('texto que não é string é recusado', () => {
    assert.throws(() => validarCpf(52998224725), TypeError);
    assert.throws(() => validarCpf(null), TypeError);
  });

  test('dígitos verificadores, formatação e geração', () => {
    assert.equal(calcularDigitosVerificadores('529982247'), '25');
    assert.equal(calcularDigitosVerificadores('529.982.247'), '25');
    assert.equal(calcularDigitosVerificadores('123456789'), '09');
    assert.throws(() => calcularDigitosVerificadores('111111111'), /dígitos repetidos/);
    assert.throws(() => calcularDigitosVerificadores('52998224'), /formato inválido/);
    assert.equal(formatarCpf('52998224725'), '529.982.247-25');
    assert.equal(formatarCpf('529.982.247-25'), '529.982.247-25');
    assert.throws(() => formatarCpf('5299822472'), RangeError);
    for (let i = 0; i < 1000; i += 1) {
      assert.equal(validarCpf(gerarCpf()), true);
      assert.match(gerarCpf({ formatado: true }), /^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
    }
  });
});
