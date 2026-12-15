# Ejecutar una vez; reutiliza la imagen cuando ya existe.
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-comun.ps1')
Prepare-AndroidImage
Write-Host 'PREPARACION ANDROID CORRECTA' -ForegroundColor Green
