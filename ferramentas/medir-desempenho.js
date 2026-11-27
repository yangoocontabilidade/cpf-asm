#!/usr/bin/env node
// Mede o tempo por validação da versão WebAssembly, pela API JavaScript e pelas funções cruas,
// e de uma validação típica escrita em JavaScript, para comparação. Os resultados variam com
// a máquina e a versão do Node.js.
//
// Uso: node ferramentas/medir-desempenho.js [repeticoes]

import { validarCpf } from '../js/index.js';
import { MODULO_WASM } from '../js/cpf-wasm.js';

const repeticoes = Number(process.argv[2] ?? 2_000_000);
const amostras = ['529.982.247-25', '52998224725', '529.982.247-24', '111.111.111-11', '123.456.789-09', '12345678900'];

/** Validação típica em JavaScript: remove a máscara, confere repetição e os dois dígitos. */
function validarEmJavaScript(cpf) {
  if (!/^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(cpf)) return false;
  const digitos = cpf.replace(/\D/g, '');
  if (/^(\d)\1{10}$/.test(digitos)) return false;
  const verificador = (quantidade) => {
    let soma = 0;
    for (let i = 0; i < quantidade; i += 1) soma += Number(digitos[i]) * (quantidade + 1 - i);
    return ((soma * 10) % 11) % 10;
  };
  return verificador(9) === Number(digitos[9]) && verificador(10) === Number(digitos[10]);
}

function medir(nome, funcao) {
  let validos = 0;
  for (let i = 0; i < 100_000; i += 1) validos += funcao(amostras[i % amostras.length]) ? 1 : 0;
  const inicio = process.hrtime.bigint();
  for (let i = 0; i < repeticoes; i += 1) validos += funcao(amostras[i % amostras.length]) ? 1 : 0;
  const nanossegundos = Number(process.hrtime.bigint() - inicio) / repeticoes;
  console.log(`${nome.padEnd(42)} ${nanossegundos.toFixed(1).padStart(7)} ns por validação  (${validos} válidos)`);
}

const { memoria, validar } = new WebAssembly.Instance(new WebAssembly.Module(MODULO_WASM)).exports;
const area = new Uint8Array(memoria.buffer);
const gravadas = amostras.map((amostra, indice) => {
  const inicio = indice * 16;
  area.set(Buffer.from(amostra), inicio);
  return [inicio, amostra.length];
});

console.log(`Node.js ${process.version}, ${repeticoes} repetições`);
let proxima = 0;
medir('cpf-asm: função WebAssembly crua', () => {
  const [inicio, tamanho] = gravadas[proxima];
  proxima = (proxima + 1) % gravadas.length;
  return validar(inicio, tamanho) === 1;
});
medir('cpf-asm: validarCpf (texto JavaScript)', validarCpf);
medir('JavaScript típico com expressões regulares', validarEmJavaScript);
