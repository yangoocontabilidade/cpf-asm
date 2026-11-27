# Mede o tempo por validação da versão x86-64 no Windows. Monta ferramentas/medicao.asm numa
# pasta temporária e chama medir_validar, que repete cpf_validar sem sair do código nativo.
#
# Uso: powershell -File ferramentas/medir-nativo.ps1 -Nasm <nasm.exe> -Lld <rust-lld.exe> [-Repeticoes 100000000]

param(
  [Parameter(Mandatory = $true)][string]$Nasm,
  [Parameter(Mandatory = $true)][string]$Lld,
  [long]$Repeticoes = 100000000
)

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$raiz = Split-Path -Parent $PSScriptRoot
$pasta = Join-Path ([IO.Path]::GetTempPath()) ('cpf-asm-medicao-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $pasta | Out-Null

try {
  $objeto = Join-Path $pasta 'medicao.obj'
  $dll = Join-Path $pasta 'medicao.dll'
  # Barras normais: no Windows, uma barra invertida antes da aspa final escaparia a aspa.
  & $Nasm -f win64 -I "$raiz/src/x86-64/" "$raiz/ferramentas/medicao.asm" -o $objeto
  if ($LASTEXITCODE -ne 0) { throw 'Falha na montagem' }
  & $Lld -flavor link -dll -noentry -nodefaultlib -machine:x64 $objeto "-out:$dll"
  if ($LASTEXITCODE -ne 0) { throw 'Falha na ligação' }

  Add-Type -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
public static class MedicaoCpf {
  [DllImport(@"$dll", CallingConvention = CallingConvention.Cdecl)]
  static extern long medir_validar(byte[] texto, UIntPtr tamanho, ulong repeticoes);
  public static string Medir(string cpf, long repeticoes) {
    byte[] bytes = System.Text.Encoding.ASCII.GetBytes(cpf);
    medir_validar(bytes, (UIntPtr)bytes.Length, 1000000);
    var relogio = Stopwatch.StartNew();
    long validos = medir_validar(bytes, (UIntPtr)bytes.Length, (ulong)repeticoes);
    relogio.Stop();
    double nanossegundos = relogio.Elapsed.TotalMilliseconds * 1000000.0 / repeticoes;
    return String.Format("{0,-16} {1,6:0.0} ns por validação ({2} válidos)", cpf, nanossegundos, validos);
  }
}
"@

  foreach ($cpf in @('529.982.247-25', '52998224725', '529.982.247-24', '111.111.111-11')) {
    [MedicaoCpf]::Medir($cpf, $Repeticoes)
  }
} finally {
  Remove-Item -Recurse -Force $pasta -ErrorAction SilentlyContinue
}
