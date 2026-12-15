# Comprueba el APK existente sin internet ni acceso al inventario.
param([string]$Apk="")
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-comun.ps1')
if (-not $Apk) { $Apk = Join-Path $AndroidOutput 'Skylanders.apk' }
if (-not (Test-Path -LiteralPath $Apk -PathType Leaf)) { throw 'Primero compila la APK.' }
Test-AndroidDocker
if (-not (Get-AndroidImage)) { throw 'Ejecuta preparar-android.ps1 primero.' }
Invoke-AndroidDocker -Argumentos @('run','--rm','--network','none','--platform','linux/amd64',
  '--mount',(Get-AndroidMount $Apk '/input/Skylanders.apk' -Lectura),
  '--mount',(Get-AndroidMount (Join-Path $AndroidContext 'validar.sh') '/input/validar.sh' -Lectura),
  $AndroidImage,'bash','/input/validar.sh','/input/Skylanders.apk')
Get-FileHash -LiteralPath $Apk -Algorithm SHA256
