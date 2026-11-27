// Implementação de referência, escrita da forma mais direta possível e independente das
// versões em assembly, usada como gabarito nos testes.

export const CODIGOS = Object.freeze({ VALIDO: 0, FORMATO: 1, CARACTERE: 2, REPETIDOS: 3, DV: 4 });

/** Dígito verificador da soma ponderada: 11 menos o resto por 11, ou 0 se o resto for 0 ou 1. */
function digitoVerificador(soma) {
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

/** Dígitos do texto conforme as regras de formato; código de erro quando não aceito. */
function lerDigitos(texto, quantidade) {
  const comMascara = quantidade === 11 ? /^\d{3}\.\d{3}\.\d{3}-\d{2}$/ : /^\d{3}\.\d{3}\.\d{3}$/;
  const tamanhoComMascara = quantidade === 11 ? 14 : 11;
  if (texto.length === quantidade) {
    return /^\d+$/.test(texto) ? [...texto].map(Number) : CODIGOS.CARACTERE;
  }
  if (texto.length !== tamanhoComMascara) return CODIGOS.FORMATO;
  return comMascara.test(texto) ? [...texto.replace(/\D/g, '')].map(Number) : CODIGOS.CARACTERE;
}

/** Código de verificação do CPF, como cpf_verificar. */
export function verificarReferencia(texto) {
  const digitos = lerDigitos(texto, 11);
  if (typeof digitos === 'number') return digitos;
  if (digitos.every((digito) => digito === digitos[0])) return CODIGOS.REPETIDOS;
  const primeiro = digitoVerificador(digitos.slice(0, 9).reduce((soma, digito, i) => soma + digito * (10 - i), 0));
  const segundo = digitoVerificador(digitos.slice(0, 10).reduce((soma, digito, i) => soma + digito * (11 - i), 0));
  return primeiro === digitos[9] && segundo === digitos[10] ? CODIGOS.VALIDO : CODIGOS.DV;
}

/** Dígitos verificadores da base (0 a 99), ou o código de erro negativo, como cpf_calcular_dv. */
export function calcularReferencia(base) {
  const digitos = lerDigitos(base, 9);
  if (typeof digitos === 'number') return -digitos;
  if (digitos.every((digito) => digito === digitos[0])) return -CODIGOS.REPETIDOS;
  const primeiro = digitoVerificador(digitos.reduce((soma, digito, i) => soma + digito * (10 - i), 0));
  const segundo = digitoVerificador([...digitos, primeiro].reduce((soma, digito, i) => soma + digito * (11 - i), 0));
  return primeiro * 10 + segundo;
}

/** Gerador pseudoaleatório determinístico (xorshift), para que os testes sejam reproduzíveis. */
export function criarSorteio(semente = 0x2f6b9a1) {
  let estado = semente >>> 0 || 1;
  return () => {
    estado ^= estado << 13;
    estado ^= estado >>> 17;
    estado ^= estado << 5;
    estado >>>= 0;
    return estado;
  };
}

/**
 * Casos de teste: os fixos, que cobrem cada regra, e casos sorteados de CPFs válidos, com um
 * dígito alterado, formatados e com caracteres trocados.
 *
 * @param {number} sorteados quantidade de casos sorteados
 * @returns {{ verificar: string[], calcular: string[] }}
 */
export function gerarCasos(sorteados = 20000) {
  const sortear = criarSorteio();
  const digito = () => String(sortear() % 10);
  const base9 = () => Array.from({ length: 9 }, digito).join('');
  const mascarar = (cpf) => `${cpf.slice(0, 3)}.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-${cpf.slice(9)}`;
  const verificar = [
    '', '5', '52998224725', '529.982.247-25', '52998224724', '529.982.247-24', '00000000000', '11111111111', '99999999999',
    '000.000.000-00', '529982247-25', '529.982.24725', '529-982-247.25', '529.982.247/25', '5299822472a', ' 52998224725',
    '52998224725 ', '529.982.247-2', '529.982.247-255', '5299822472', '529982247255', '12345678909', '123.456.789-09',
    '123.456.789-0X', '０１２３４５６７８９０', '529.982.247\u201325', '\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000',
  ];
  const calcular = ['', '529982247', '529.982.247', '000000000', '111.111.111', '52998224', '5299822471', '529.982.24', '529-982-247', '52998224a', '123456789'];
  for (let i = 0; i < sorteados; i += 1) {
    const base = base9();
    calcular.push(base, `${base.slice(0, 3)}.${base.slice(3, 6)}.${base.slice(6)}`);
    const dv = calcularReferencia(base);
    if (dv < 0) continue;
    const cpf = base + String(dv).padStart(2, '0');
    verificar.push(cpf, mascarar(cpf));
    const posicao = sortear() % 11;
    const trocado = String((Number(cpf[posicao]) + 1 + (sortear() % 9)) % 10);
    verificar.push(cpf.slice(0, posicao) + trocado + cpf.slice(posicao + 1));
    const caractere = String.fromCharCode(32 + (sortear() % 95));
    verificar.push(cpf.slice(0, posicao) + caractere + cpf.slice(posicao + 1));
  }
  return { verificar, calcular };
}
