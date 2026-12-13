param(
    [Parameter(Mandatory=$true)][string]$Target,
    [string]$Source = (Join-Path $PSScriptRoot '..')
)
$ErrorActionPreference = 'Stop'
$Source = (Resolve-Path -LiteralPath $Source).Path
$Target = (Resolve-Path -LiteralPath $Target).Path
if ($Source -eq $Target) { throw 'Source y Target deben ser carpetas diferentes.' }
if ($Source.StartsWith($Target.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase) -or $Target.StartsWith($Source.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Source y Target no deben estar anidados.' }
$Names = @('web','src','scripts','Cargo.toml','Dockerfile','compose.yaml','README.md','.gitignore','.dockerignore','.github')
foreach ($Name in $Names) { if (!(Test-Path -LiteralPath (Join-Path $Source $Name))) { throw "Falta en el paquete nuevo: $Name" } }
$Images = Join-Path $Source 'data\images'
if (!(Test-Path -LiteralPath $Images -PathType Container) -or @(Get-ChildItem -LiteralPath $Images -File).Count -ne 603) { throw 'Paquete de imagenes incompleto.' }
$Db = Join-Path $Target 'data\collection.db'
if (!(Test-Path -LiteralPath $Db -PathType Leaf)) { throw "No se encontro la base original: $Db" }
$Seed = Join-Path $Source 'data\seed.json'
if (!(Test-Path -LiteralPath $Seed -PathType Leaf)) { throw 'Falta el catalogo inicial data\seed.json en el paquete nuevo.' }
$SeedItems = @(Get-Content -LiteralPath $Seed -Raw -Encoding UTF8 | ConvertFrom-Json)
if ($SeedItems.Count -ne 603 -or @($SeedItems | Group-Object id).Count -ne 603) { throw 'Catalogo inicial incompleto o con IDs duplicados.' }
$ids = @(docker ps -aq --filter 'label=com.docker.compose.service=skylanders')
if ($LASTEXITCODE -ne 0) { throw 'No se pudo consultar Docker.' }
$containers = @(foreach ($id in $ids) {
    $raw = docker inspect $id
    if ($LASTEXITCODE -ne 0) { throw "No se pudo inspeccionar $id" }
    $info = @($raw | Out-String | ConvertFrom-Json)[0]
    $dir = $info.Config.Labels.'com.docker.compose.project.working_dir'
    if ($dir -and (Test-Path -LiteralPath $dir) -and ((Resolve-Path -LiteralPath $dir).Path -eq $Target)) { $info }
})
if ($containers.Count -ne 1) { throw 'Se requiere exactamente un contenedor Skylanders asociado a Target. No se modificaron datos.' }
$Container = $containers[0]
$Project = $Container.Config.Labels.'com.docker.compose.project'
if (!$Project -or $Project -notmatch '^[a-z0-9][a-z0-9_-]*$') { throw 'No se pudo identificar el proyecto Compose original.' }
$Mount = @($Container.Mounts | Where-Object { $_.Destination -eq '/app/data' -and $_.Type -eq 'bind' })
if ($Mount.Count -ne 1) { throw 'El contenedor no usa el montaje de datos previsto. No se modificaron datos.' }
$MountPath = $Mount[0].Source -replace '\\','/'
if ($MountPath -match '^/(?:run/desktop/mnt/host|host_mnt|mnt)/([a-zA-Z])/(.*)$') { $MountPath = $Matches[1] + ':/' + $Matches[2] }
$Expected = (Join-Path $Target 'data') -replace '\\','/'
if ($MountPath.TrimEnd('/') -ne $Expected.TrimEnd('/')) { throw "Montaje inesperado: $MountPath. Se esperaba $Expected. No se modificaron datos." }
Write-Host "Proyecto original: $Project"
Write-Host "Base original: $Db"
$Backup = Join-Path (Split-Path $Target -Parent) ('Skylanders-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
New-Item -ItemType Directory -Path $Backup | Out-Null
# Stop only this container, even when the original Compose file is missing.
docker stop $Container.Id
if ($LASTEXITCODE -ne 0) { throw 'No fue posible detener Skylanders; no se modificaron archivos.' }
Copy-Item -LiteralPath (Join-Path $Target 'data') -Destination $Backup -Recurse -Force
foreach ($file in @(Get-ChildItem -LiteralPath (Join-Path $Target 'data') -File -Filter 'collection.db*' -Force)) {
    $copy = Join-Path (Join-Path $Backup 'data') $file.Name
    if (!(Test-Path -LiteralPath $copy) -or (Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath $copy).Hash) { throw "Respaldo no verificado: $($file.Name). Skylanders sigue detenido." }
}
$stream = [System.IO.File]::OpenRead($Db)
try { $header = New-Object byte[] 16; $read = $stream.Read($header,0,16) } finally { $stream.Dispose() }
if ($read -ne 16 -or [System.Text.Encoding]::ASCII.GetString($header,0,15) -ne 'SQLite format 3') { throw "Cabecera SQLite invalida. Respaldo: $Backup. No se actualizaron archivos." }
foreach ($Name in $Names) { $Old = Join-Path $Target $Name; if (Test-Path -LiteralPath $Old) { Copy-Item -LiteralPath $Old -Destination $Backup -Recurse -Force } }
Write-Host "Respaldo verificado: $Backup"
foreach ($Name in $Names) {
    $Entry = Join-Path $Source $Name
    if (Test-Path -LiteralPath $Entry -PathType Container) {
        $Destination = Join-Path $Target $Name
        New-Item -ItemType Directory -Force -Path $Destination | Out-Null
        Get-ChildItem -LiteralPath $Entry -Force | Copy-Item -Destination $Destination -Recurse -Force
    } else { Copy-Item -LiteralPath $Entry -Destination $Target -Force }
}
# Keep the repaired updater in the installation even when invoked externally.
Copy-Item -LiteralPath $PSCommandPath -Destination (Join-Path $Target 'scripts\update-windows.ps1') -Force
New-Item -ItemType Directory -Force -Path (Join-Path $Target 'data\images') | Out-Null
Get-ChildItem -LiteralPath $Images -File | Copy-Item -Destination (Join-Path $Target 'data\images') -Force
# Restore a missing seed only; never overwrite a user's existing seed or SQLite database.
if (!(Test-Path -LiteralPath (Join-Path $Target 'data\seed.json'))) {
    Copy-Item -LiteralPath $Seed -Destination (Join-Path $Target 'data\seed.json')
}
$Compose = Join-Path $Target 'compose.yaml'
Push-Location $Target
try {
    docker compose -p $Project -f $Compose config --quiet
    if ($LASTEXITCODE -ne 0) { throw "Compose invalido. Respaldo: $Backup" }
    docker compose -p $Project -f $Compose up -d --build
    if ($LASTEXITCODE -ne 0) { throw "Docker no inicio. Respaldo: $Backup" }
    docker compose -p $Project -f $Compose ps
    Write-Host "Comprueba http://localhost:8080 y tu inventario. Respaldo: $Backup"
} finally { Pop-Location }
