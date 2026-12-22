# Empaqueta código versionado y catálogo base local sin progreso personal.
param([string]$Datos = '')
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    $dirty = & git status --porcelain --untracked-files=no
    if ($LASTEXITCODE -ne 0 -or $dirty) { throw 'El repositorio debe estar limpio en archivos versionados.' }
    $commit = & git rev-parse HEAD
    if ($LASTEXITCODE -ne 0 -or $commit -notmatch '^[0-9a-f]{40}$') { throw 'No se pudo identificar el commit.' }
    $cargo = & git show "${commit}:Cargo.toml"
    if ($LASTEXITCODE -ne 0 -or -not ($cargo -contains 'version = "1.0.0"')) { throw 'Se requiere el commit de la version definitiva 1.0.0.' }
    if (-not $Datos) { $Datos = Join-Path (Get-Location).Path 'data' }
    $seed = Join-Path $Datos 'seed.json'
    $images = Join-Path $Datos 'images'
    if (-not (Test-Path -LiteralPath $seed -PathType Leaf) -or -not (Test-Path -LiteralPath $images -PathType Container)) { throw 'Falta el catalogo base: seed.json e images.' }
    $seed = (Resolve-Path -LiteralPath $seed).Path
    $images = (Resolve-Path -LiteralPath $images).Path
    $helper = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'catalogo_windows.py')).Path
    & docker image inspect skylanders-validacion --format '{{.Id}}' | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Ejecuta scripts/validar.ps1 con Docker Desktop primero.' }
    $paths = @('Cargo.toml','Dockerfile','Dockerfile.validation','Dockerfile.validation.dockerignore','compose.yaml','.dockerignore','.gitignore','.gitattributes','README.md','CHANGELOG.md','AGENTS.md','src','web','docs','scripts','tests','tools','android')
    $tracked = & git ls-tree -r --name-only $commit -- @paths
    if ($LASTEXITCODE -ne 0 -or -not $tracked) { throw 'No se pudo revisar el contenido del paquete.' }
    $unsafe = $tracked | Where-Object { $_ -match '(^|/)(data|dist|target|generated|\.gradle)(/|$)|\.(db|sqlite|sqlite3|sav|apk|aab|jks|keystore|pem|pfx|xlsx|zip)(\b|$)|(^|/)\.env(\.|$)' }
    if ($unsafe) { throw 'El paquete contiene rutas no permitidas. Revisar antes de distribuir.' }
    $out = Join-Path (Get-Location).Path 'dist/windows'
    New-Item -ItemType Directory -Force -Path $out | Out-Null
    $zip = Join-Path $out 'Skylanders-Collection-Manager-v1.0.0-Windows.zip'
    $temp = Join-Path $out ('temporal-' + [Guid]::NewGuid().ToString('N') + '.zip')
    try {
        & git archive --format=zip "--output=$temp" $commit -- @paths
        if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $temp -PathType Leaf)) { throw 'No se pudo crear el ZIP.' }
        # Solo montar los dos recursos base, en lectura; el ZIP temporal es la única salida.
        $argsDocker = @('run','--rm','--network','none',
            '--mount',"type=bind,source=$seed,target=/catalog/seed.json,readonly",
            '--mount',"type=bind,source=$images,target=/catalog/images,readonly",
            '--mount',"type=bind,source=$helper,target=/helper.py,readonly",
            '--mount',"type=bind,source=$out,target=/out",
            '--entrypoint','python3','skylanders-validacion','/helper.py','/catalog',("/out/" + [IO.Path]::GetFileName($temp)))
        & docker @argsDocker
        if ($LASTEXITCODE -ne 0) { throw 'No se pudo integrar o validar el catalogo local.' }
        Move-Item -LiteralPath $temp -Destination $zip -Force
    } finally {
        if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Force }
    }
    $hash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $([IO.Path]::GetFileName($zip))" | Set-Content -LiteralPath "$zip.sha256" -Encoding ascii
    "Version: 1.0.0`nCommit: $commit`nSHA256: $hash`nPaquete de codigo y catalogo base; sin progreso personal." | Set-Content -LiteralPath (Join-Path $out 'version.txt') -Encoding ascii
    Write-Host "ZIP: $zip"
    Write-Host "SHA256: $hash"
    Write-Host 'Incluye seed.json limpio e imagenes referenciadas. No incluye base personal, partidas, perfil, claves ni APK.'
} finally { Pop-Location }
