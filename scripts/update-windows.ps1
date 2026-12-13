param([Parameter(Mandatory=$true)][string]$Target)
$ErrorActionPreference = 'Stop'
$Source = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Target = (Resolve-Path $Target).Path
if ($Source -eq $Target) { throw 'Extrae la actualizacion en una carpeta diferente.' }
if (!(Test-Path (Join-Path $Target 'compose.yaml')) -or !(Test-Path (Join-Path $Target 'data\seed.json'))) { throw 'No se encontro la instalacion original.' }
if ((Get-ChildItem (Join-Path $Source 'data\images') -File).Count -ne 603) { throw 'Paquete de imagenes incompleto.' }
Push-Location $Target
try {
    docker compose stop
    if ($LASTEXITCODE -ne 0) { throw 'No fue posible detener el proyecto; no se modificaron archivos.' }
    $Backup = Join-Path (Split-Path $Target -Parent) ('Skylanders-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
    New-Item -ItemType Directory -Path $Backup | Out-Null
    Copy-Item -LiteralPath (Join-Path $Target 'data') -Destination $Backup -Recurse
    foreach ($Name in @('web','src','scripts','Cargo.toml','Dockerfile','compose.yaml','README.md','.gitignore','.dockerignore','.github')) {
        $Old = Join-Path $Target $Name
        if (Test-Path -LiteralPath $Old) { Copy-Item -LiteralPath $Old -Destination $Backup -Recurse -Force }
    }
    foreach ($Name in @('web','src','scripts','Cargo.toml','Dockerfile','compose.yaml','README.md','.gitignore','.dockerignore','.github')) {
        $Entry = Join-Path $Source $Name
        if (Test-Path -LiteralPath $Entry -PathType Container) {
            $Destination = Join-Path $Target $Name
            New-Item -ItemType Directory -Force -Path $Destination | Out-Null
            Get-ChildItem -LiteralPath $Entry -Force | Copy-Item -Destination $Destination -Recurse -Force
        } else { Copy-Item -LiteralPath $Entry -Destination $Target -Force }
    }
    New-Item -ItemType Directory -Force -Path (Join-Path $Target 'data\images') | Out-Null
    Get-ChildItem (Join-Path $Source 'data\images') -File | Copy-Item -Destination (Join-Path $Target 'data\images') -Force
    Write-Host "Respaldo completo: $Backup"
    docker compose up -d --build
    if ($LASTEXITCODE -ne 0) { throw "Docker no inicio. Respaldo conservado en $Backup" }
    docker compose ps
} finally { Pop-Location }
