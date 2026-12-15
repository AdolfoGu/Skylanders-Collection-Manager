# Funciones compartidas; no modifican la instalacion web.
$ErrorActionPreference = 'Stop'
$AndroidRoot = Split-Path -Parent $PSScriptRoot
$AndroidContext = Join-Path $AndroidRoot 'android\toolchain'
$AndroidOutput = Join-Path $AndroidRoot 'dist\android'
$AndroidFirma = Join-Path $env:LOCALAPPDATA 'Skylanders-Collection-Manager\android-firma'
$AndroidImage = 'skylanders-android:' + (Get-FileHash (Join-Path $AndroidContext 'Dockerfile') -Algorithm SHA256).Hash.Substring(0,16).ToLowerInvariant()

function Invoke-AndroidDocker {
    param([string[]]$Argumentos)
    & docker @Argumentos
    if ($LASTEXITCODE -ne 0) { throw "Docker fallo ($LASTEXITCODE). Revisa el error anterior." }
}
function Test-AndroidDocker {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Se requiere Docker Desktop en Windows.' }
    $os = & docker info --format '{{.OSType}}'
    if ($LASTEXITCODE -ne 0 -or $os -ne 'linux') { throw 'Abre Docker Desktop y usa contenedores Linux.' }
}
function Get-AndroidImage {
    $id = & docker image ls --quiet $AndroidImage
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo consultar Docker.' }
    return [bool]$id
}
function Prepare-AndroidImage {
    Test-AndroidDocker
    if (Get-AndroidImage) { Write-Host 'Entorno Android disponible.'; return }
    Write-Host 'Se descargaran el SDK, NDK, Java, Rust y Gradle oficiales en una imagen local.'
    Write-Host 'Licencias del SDK: https://developer.android.com/studio#terms-and-conditions'
    $aceptar = Read-Host 'Si aceptas las licencias del SDK y sus paquetes, escribe ACEPTO'
    if ($aceptar -cne 'ACEPTO') { throw 'Preparacion cancelada; no se aceptaron las licencias.' }
    Invoke-AndroidDocker -Argumentos @('build','--platform','linux/amd64','--progress=plain','--build-arg','ACEPTAR_LICENCIAS=si','-t',$AndroidImage,$AndroidContext)
}
function Get-AndroidMount {
    param([string]$Origen,[string]$Destino,[switch]$Lectura)
    $p = (Resolve-Path -LiteralPath $Origen).Path
    if ($p.Contains(',') -or $p.Contains('"')) { throw 'La ruta contiene caracteres incompatibles con Docker --mount.' }
    $m = "type=bind,source=$p,target=$Destino"
    if ($Lectura) { $m += ',readonly' }
    return $m
}
