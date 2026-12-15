# Obtiene solo la huella publica de la APK instalada; nunca lee la clave privada.
param([string]$Apk="")
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'android-comun.ps1')
if (-not $Apk) { $Apk=Join-Path $AndroidOutput 'Skylanders.apk' }
if (-not (Test-Path -LiteralPath $Apk -PathType Leaf)) { throw 'No se encontro la APK anterior.' }
Test-AndroidDocker
if (-not (Get-AndroidImage)) { throw 'No existe la imagen compiladora Android.' }
Write-Host 'Paquete: mx.adolfogu.skylanders'
Invoke-AndroidDocker -Argumentos @('run','--rm','--network','none','--platform','linux/amd64',
 '--mount',(Get-AndroidMount $Apk '/input/Skylanders.apk' -Lectura),
 $AndroidImage,'apksigner','verify','--print-certs','/input/Skylanders.apk')
