import { MODULO_WASM } from './cpf-wasm.js';

/** Códigos devolvidos pela verificação. */
export const CODIGOS = Object.freeze({
  VALIDO: 0,
  FORMATO_INVALIDO: 1,
  CARACTERE_INVALIDO: 2,
  DIGITOS_REPETIDOS: 3,
  DV_INCORRETO: 4,
});

const MOTIVOS = Object.freeze({
  0: 'CPF válido',
  1: 'Tamanho ou formato inválido: informe 11 dígitos ou o formato 000.000.000-00',
  2: 'Caractere inválido',
  3: 'Sequência de dígitos repetidos',
  4: 'Dígito verificador incorreto',
});

/** Maior texto aceito: o CPF com máscara. */
const TAMANHO_MAXIMO = 14;

// O módulo tem poucas centenas de bytes, abaixo do limite de compilação síncrona dos
// navegadores, por isso é instanciado na carga, sem fetch nem leitura de arquivo.
const { memoria, verificar, validar, calcular_dv: calcularDv } = new WebAssembly.Instance(new WebAssembly.Module(MODULO_WASM)).exports;
const area = new Uint8Array(memoria.buffer, 0, TAMANHO_MAXIMO);

/**
 * Grava o texto no início da memória do módulo e devolve o tamanho, ou -1 se não couber. Cada
 * unidade do texto vira um byte; caracteres fora do ASCII viram 0, que é sempre inválido.
 */
function gravar(texto) {
  if (typeof texto !== 'string') throw new TypeError('O CPF deve ser informado como texto');
  if (texto.length > TAMANHO_MAXIMO) return -1;
  for (let i = 0; i < texto.length; i += 1) {
    const codigo = texto.charCodeAt(i);
    area[i] = codigo < 0x80 ? codigo : 0;
  }
  return texto.length;
}

/**
 * Indica se o CPF é válido. Aceita 11 dígitos ("52998224725") ou o formato com máscara
 * ("529.982.247-25"); qualquer outro formato é inválido.
 *
 * @param {string} cpf
 * @returns {boolean}
 */
export function validarCpf(cpf) {
  const tamanho = gravar(cpf);
  return tamanho >= 0 && validar(0, tamanho) === 1;
}

/**
 * Verifica o CPF e informa o motivo quando ele é inválido.
 *
 * @param {string} cpf
 * @returns {{ valido: boolean, codigo: number, motivo: string }}
 */
export function verificarCpf(cpf) {
  const tamanho = gravar(cpf);
  const codigo = tamanho < 0 ? CODIGOS.FORMATO_INVALIDO : verificar(0, tamanho);
  return { valido: codigo === CODIGOS.VALIDO, codigo, motivo: MOTIVOS[codigo] };
}

/**
 * Dígitos verificadores de uma base de 9 dígitos ("529982247" ou "529.982.247").
 *
 * @param {string} base
 * @returns {string} os dois dígitos verificadores, por exemplo "25"
 * @throws {RangeError} base em formato inválido ou com todos os dígitos iguais
 */
export function calcularDigitosVerificadores(base) {
  const tamanho = gravar(base);
  const resultado = tamanho < 0 ? -CODIGOS.FORMATO_INVALIDO : calcularDv(0, tamanho);
  if (resultado < 0) {
    const motivo = resultado === -CODIGOS.FORMATO_INVALIDO ? 'Tamanho ou formato inválido: informe 9 dígitos ou o formato 000.000.000' : MOTIVOS[-resultado];
    throw new RangeError(`Base de CPF inválida: ${motivo}`);
  }
  return String(resultado).padStart(2, '0');
}

/**
 * CPF com a máscara 000.000.000-00, a partir de 11 dígitos ou do texto já formatado.
 *
 * @param {string} cpf
 * @returns {string}
 * @throws {RangeError} texto que não tem 11 dígitos nem a máscara completa
 */
export function formatarCpf(cpf) {
  const { codigo, motivo } = verificarCpf(cpf);
  if (codigo === CODIGOS.FORMATO_INVALIDO || codigo === CODIGOS.CARACTERE_INVALIDO) throw new RangeError(`CPF em formato inválido: ${motivo}`);
  const digitos = cpf.replace(/\D/g, '');
  return `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`;
}

/**
 * CPF válido sorteado, para testes e dados de exemplo. Usa o gerador criptográfico do ambiente.
 *
 * @param {{ formatado?: boolean }} [opcoes]
 * @returns {string}
 */
export function gerarCpf({ formatado = false } = {}) {
  const sorteio = new Uint32Array(9);
  for (;;) {
    globalThis.crypto.getRandomValues(sorteio);
    const base = Array.from(sorteio, (valor) => valor % 10).join('');
    if (/^(\d)\1{8}$/.test(base)) continue;
    const cpf = base + calcularDigitosVerificadores(base);
    return formatado ? formatarCpf(cpf) : cpf;
  }
}
