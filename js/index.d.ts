/** Códigos devolvidos pela verificação. */
export declare const CODIGOS: Readonly<{
  VALIDO: 0;
  FORMATO_INVALIDO: 1;
  CARACTERE_INVALIDO: 2;
  DIGITOS_REPETIDOS: 3;
  DV_INCORRETO: 4;
}>;

/** Resultado da verificação de um CPF. */
export interface VerificacaoDeCpf {
  valido: boolean;
  codigo: 0 | 1 | 2 | 3 | 4;
  motivo: string;
}

/** Indica se o CPF é válido. Aceita 11 dígitos ou o formato 000.000.000-00. */
export declare function validarCpf(cpf: string): boolean;

/** Verifica o CPF e informa o motivo quando ele é inválido. */
export declare function verificarCpf(cpf: string): VerificacaoDeCpf;

/** Dígitos verificadores de uma base de 9 dígitos ("529982247" ou "529.982.247"), por exemplo "25". */
export declare function calcularDigitosVerificadores(base: string): string;

/** CPF com a máscara 000.000.000-00. */
export declare function formatarCpf(cpf: string): string;

/** CPF válido sorteado, para testes e dados de exemplo. */
export declare function gerarCpf(opcoes?: { formatado?: boolean }): string;
