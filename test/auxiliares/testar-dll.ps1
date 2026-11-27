# Chama as funções de uma DLL do cpf-asm para cada caso do arquivo e informa as divergências.
#
# Cada linha do arquivo de casos tem: função, valor esperado e texto em hexadecimal, separados
# por tabulação. A palavra "nulo" no lugar do texto passa um ponteiro nulo com tamanho 11.
#
# Uso: powershell -File testar-dll.ps1 -Dll <caminho> -Casos <caminho> [-Prefixo cpf_]

param(
  [Parameter(Mandatory = $true)][string]$Dll,
  [Parameter(Mandatory = $true)][string]$Casos,
  [string]$Prefixo = 'cpf_'
)

$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

public static class TestadorCpf {
  [DllImport("kernel32", SetLastError = true, CharSet = CharSet.Unicode)]
  static extern IntPtr LoadLibraryW(string caminho);

  [DllImport("kernel32", CharSet = CharSet.Ansi, ExactSpelling = true)]
  static extern IntPtr GetProcAddress(IntPtr modulo, string nome);

  [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
  delegate int FuncaoCpf(IntPtr texto, UIntPtr tamanho);

  static byte[] DeHexadecimal(string texto) {
    var bytes = new byte[texto.Length / 2];
    for (int i = 0; i < bytes.Length; i++) bytes[i] = Convert.ToByte(texto.Substring(i * 2, 2), 16);
    return bytes;
  }

  public static string Executar(string dll, string casos, string prefixo) {
    IntPtr modulo = LoadLibraryW(dll);
    if (modulo == IntPtr.Zero) return "ERRO: DLL não carregada: " + dll;
    var funcoes = new Dictionary<string, FuncaoCpf>();
    foreach (var nome in new[] { "verificar", "validar", "calcular_dv" }) {
      IntPtr endereco = GetProcAddress(modulo, prefixo + nome);
      if (endereco == IntPtr.Zero) return "ERRO: função não exportada: " + prefixo + nome;
      funcoes[nome] = (FuncaoCpf)Marshal.GetDelegateForFunctionPointer(endereco, typeof(FuncaoCpf));
    }
    int total = 0, falhas = 0;
    var relatorio = new StringBuilder();
    foreach (var linha in File.ReadLines(casos)) {
      if (linha.Length == 0) continue;
      var partes = linha.Split('\t');
      int esperado = int.Parse(partes[1]);
      int obtido;
      if (partes[2] == "nulo") {
        obtido = funcoes[partes[0]](IntPtr.Zero, (UIntPtr)11);
      } else {
        // Cópia em memória não gerenciada do tamanho exato do texto, para que qualquer leitura
        // além do tamanho caia fora da área e fique visível em ferramentas de memória.
        byte[] bytes = DeHexadecimal(partes[2]);
        IntPtr area = Marshal.AllocHGlobal(Math.Max(bytes.Length, 1));
        try {
          Marshal.Copy(bytes, 0, area, bytes.Length);
          obtido = funcoes[partes[0]](area, (UIntPtr)bytes.Length);
        } finally {
          Marshal.FreeHGlobal(area);
        }
      }
      total++;
      if (obtido != esperado) {
        falhas++;
        if (falhas <= 10) relatorio.AppendLine(partes[0] + "(" + partes[2] + "): esperado " + esperado + ", obtido " + obtido);
      }
    }
    return "total=" + total + " falhas=" + falhas + Environment.NewLine + relatorio.ToString();
  }
}
'@

[TestadorCpf]::Executar((Resolve-Path $Dll).Path, (Resolve-Path $Casos).Path, $Prefixo)
