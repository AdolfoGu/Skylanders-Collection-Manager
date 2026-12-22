# Valida en una imagen aislada; no monta ni modifica data.
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    docker build --progress=plain -f Dockerfile.validation -t skylanders-validacion .
    if ($LASTEXITCODE -ne 0) { throw 'Validación fallida. Revisa la salida de Docker.' }
    Write-Host 'VALIDACION CORRECTA: Rust, JavaScript y compilación Linux.' -ForegroundColor Green
    Write-Host 'El lector USB de Windows y el intercambio físico Android requieren pruebas separadas.'
} finally { Pop-Location }
