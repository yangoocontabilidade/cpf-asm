"""Validação de CPF com a versão x86-64 do cpf-asm, carregada por ctypes.

Carrega a biblioteca de dist/ conforme o sistema (cpf.dll no Windows, libcpf.so no Linux) ou
o caminho informado na variável de ambiente CPF_ASM_BIBLIOTECA.

    >>> from cpf_asm import validar_cpf, verificar_cpf, calcular_digitos_verificadores
    >>> validar_cpf("529.982.247-25")
    True
    >>> verificar_cpf("111.111.111-11")
    3
    >>> calcular_digitos_verificadores("529982247")
    '25'
"""

import ctypes
import os
import platform
from pathlib import Path

CPF_VALIDO = 0
CPF_FORMATO_INVALIDO = 1
CPF_CARACTERE_INVALIDO = 2
CPF_DIGITOS_REPETIDOS = 3
CPF_DV_INCORRETO = 4

_DIST = Path(__file__).resolve().parents[2] / "dist"


def _caminho_da_biblioteca() -> str:
    informado = os.environ.get("CPF_ASM_BIBLIOTECA")
    if informado:
        return informado
    if platform.machine().lower() not in ("amd64", "x86_64"):
        raise OSError("A biblioteca nativa do cpf-asm é para processadores x86-64")
    if os.name == "nt":
        return str(_DIST / "windows-x64" / "cpf.dll")
    return str(_DIST / "linux-x64" / "libcpf.so")


_biblioteca = ctypes.CDLL(_caminho_da_biblioteca())
for _nome in ("cpf_verificar", "cpf_validar", "cpf_calcular_dv"):
    _funcao = getattr(_biblioteca, _nome)
    _funcao.argtypes = (ctypes.c_char_p, ctypes.c_size_t)
    _funcao.restype = ctypes.c_int32


def _bytes(texto: str) -> bytes:
    if not isinstance(texto, str):
        raise TypeError("O CPF deve ser informado como texto")
    # Caracteres fora do ASCII viram mais de um byte e tornam o texto inválido.
    return texto.encode("utf-8")


def verificar_cpf(cpf: str) -> int:
    """Código de verificação: CPF_VALIDO ou o motivo da invalidade."""
    dados = _bytes(cpf)
    return _biblioteca.cpf_verificar(dados, len(dados))


def validar_cpf(cpf: str) -> bool:
    """Indica se o CPF é válido (11 dígitos ou o formato 000.000.000-00)."""
    dados = _bytes(cpf)
    return _biblioteca.cpf_validar(dados, len(dados)) == 1


def calcular_digitos_verificadores(base: str) -> str:
    """Dígitos verificadores da base de 9 dígitos ("529982247" ou "529.982.247")."""
    dados = _bytes(base)
    resultado = _biblioteca.cpf_calcular_dv(dados, len(dados))
    if resultado < 0:
        raise ValueError(f"Base de CPF inválida (código {-resultado})")
    return f"{resultado:02d}"


if __name__ == "__main__":
    import doctest

    doctest.testmod(verbose=False)
    for exemplo in ("529.982.247-25", "52998224725", "529.982.247-24", "111.111.111-11", "529.982.247"):
        print(f"{exemplo:16} verificar = {verificar_cpf(exemplo)}")
