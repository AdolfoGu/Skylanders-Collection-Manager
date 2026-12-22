# Compila solo el commit actual, con datos de catalogo en modo lectura.
param([string]$Datos="")
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'android-comun.ps1')
Push-Location $AndroidRoot
$temporal = $null
try {
    if (-not $Datos) { $Datos = Join-Path $AndroidRoot 'data' }
    $seed = Join-Path $Datos 'seed.json'
    $images = Join-Path $Datos 'images'
    if (-not (Test-Path -LiteralPath $seed -PathType Leaf)) { throw 'Falta data/seed.json original.' }
    if (-not (Test-Path -LiteralPath $images -PathType Container)) { throw 'Falta data/images.' }
    $cambios = & git status --porcelain --untracked-files=no
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo consultar el repositorio.' }
    if ($cambios) { throw 'Hay cambios locales en archivos versionados. No se compilara una mezcla de versiones.' }
    $commit = & git rev-parse HEAD
    if ($LASTEXITCODE -ne 0 -or $commit -notmatch '^[0-9a-f]{40}$') { throw 'No se pudo identificar el commit.' }
    Prepare-AndroidImage
    New-Item -ItemType Directory -Force -Path $AndroidOutput,$AndroidFirma | Out-Null
    $temporal = Join-Path ([IO.Path]::GetTempPath()) ('skylanders-android-' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $temporal,(Join-Path $temporal 'salida') | Out-Null
    $tar = Join-Path $temporal 'fuente.tar'
    & git archive --format=tar "-o" $tar HEAD Cargo.toml src web android tests scripts/preparar_android.py
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar el codigo fuente.' }
    $argsDocker = @('run','--rm','--platform','linux/amd64',
      '--mount',(Get-AndroidMount $tar '/input/fuente.tar' -Lectura),
      '--mount',(Get-AndroidMount $seed '/catalog/seed.json' -Lectura),
      '--mount',(Get-AndroidMount $images '/catalog/images' -Lectura),
      '--mount',(Get-AndroidMount $AndroidFirma '/root/.android'),
      '--mount',(Get-AndroidMount (Join-Path $temporal 'salida') '/output'),
      '--mount','type=volume,source=skylanders-android-gradle,target=/root/.gradle',
      '--mount','type=volume,source=skylanders-android-cargo-registry,target=/usr/local/cargo/registry',
      '--mount','type=volume,source=skylanders-android-cargo-git,target=/usr/local/cargo/git',
      '--env',"SKYLANDERS_COMMIT=$commit",$AndroidImage,
      'bash','-ec','tar -xf /input/fuente.tar -C /work; bash /work/android/toolchain/compilar.sh')
    Invoke-AndroidDocker -Argumentos $argsDocker
    foreach ($nombre in @('Skylanders.apk','Skylanders.apk.sha256','validacion.txt','cobertura-nfc.json')) {
        $origen = Join-Path (Join-Path $temporal 'salida') $nombre
        if (-not (Test-Path -LiteralPath $origen -PathType Leaf)) { throw "Falta el resultado $nombre." }
    }
    foreach ($nombre in @('Skylanders.apk','Skylanders.apk.sha256','validacion.txt','cobertura-nfc.json')) {
        Copy-Item -LiteralPath (Join-Path (Join-Path $temporal 'salida') $nombre) -Destination (Join-Path $AndroidOutput $nombre) -Force
    }
    Write-Host "APK VALIDADA: $(Join-Path $AndroidOutput 'Skylanders.apk')" -ForegroundColor Green
    Write-Host "Conserva la firma de pruebas: $AndroidFirma"
} finally {
    if ($temporal -and (Test-Path -LiteralPath $temporal)) { Remove-Item -LiteralPath $temporal -Recurse -Force }
    Pop-Location
}
