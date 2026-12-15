# Compila la APK en Windows; el teléfono no requiere Docker, Java ni Rust.
param([string]$Gradle="gradle",[string]$Datos="",[string]$NdkVersion="28.2.13676358")
$ErrorActionPreference="Stop"
$root=Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    $sdk=$env:ANDROID_HOME
    if (-not $sdk) { $sdk=$env:ANDROID_SDK_ROOT }
    if (-not $sdk) { $sdk=Join-Path $env:LOCALAPPDATA "Android\Sdk" }
    if (-not (Test-Path (Join-Path $sdk "platforms\android-35"))) { throw "Instala Android SDK Platform 35." }
    $ndk=Join-Path $sdk "ndk\$NdkVersion"
    if (-not (Test-Path $ndk)) { throw "Instala Android NDK $NdkVersion desde SDK Manager." }
    $env:ANDROID_HOME=$sdk
    $env:ANDROID_NDK_HOME=$ndk
    if (-not (Get-Command $Gradle -ErrorAction SilentlyContinue)) { throw "Instala Gradle 8.11.1 o indica -Gradle con su ruta." }
    if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) { throw "Instala Rust mediante rustup." }
    if (-not (Get-Command python -ErrorAction SilentlyContinue)) { throw "Instala Python 3." }
    if (-not $Datos) { $Datos=Join-Path $root "data" }
    if (Get-Command node -ErrorAction SilentlyContinue) {
        & node --check android/bridge.js
        if ($LASTEXITCODE -ne 0) { throw "Error de sintaxis del puente Android." }
        & node android/tests/android.test.cjs
        if ($LASTEXITCODE -ne 0) { throw "Fallaron las pruebas estructurales Android." }
    } else { Write-Warning "Node no disponible; comprobaciones estructurales omitidas." }
    & python scripts/preparar_android.py $Datos
    if ($LASTEXITCODE -ne 0) { throw "No se pudo preparar el catálogo." }
    & cargo ndk -t arm64-v8a -t x86_64 -p 26 -o android/app/generated/jniLibs build --release --lib
    if ($LASTEXITCODE -ne 0) { throw "Falló el núcleo Android. Verifica cargo-ndk y los targets Rust." }
    & $Gradle -p android :app:assembleDebug
    if ($LASTEXITCODE -ne 0) { throw "Falló la compilación Android." }
    $apk=Join-Path $root "android\app\build\outputs\apk\debug\app-debug.apk"
    if (-not (Test-Path $apk)) { throw "No se encontró la APK." }
    Write-Host "APK generada: $apk" -ForegroundColor Green
} finally { Pop-Location }
