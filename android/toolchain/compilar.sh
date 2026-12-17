#!/usr/bin/env bash
set -euo pipefail
cd /work
# Comprobar las pruebas compartidas antes de ejecutar el resto del pipeline.
for recurso in web/sync-policy.js tests/sync-policy.test.cjs tests/sincronizacion.test.cjs tests/autorizacion-drive.test.cjs; do
    if [ ! -f "$recurso" ]; then
        echo "Falta recurso en el archivo de compilación: $recurso" >&2
        exit 1
    fi
done
node --check android/theme.js
node android/tests/theme.test.cjs
node --check android/bridge.js
node --check android/drive.js
node --check android/login.js
node --check android/nfc.js
node android/tests/android.test.cjs
node android/tests/login.test.cjs
node tests/sync-policy.test.cjs
node android/tests/sync.test.cjs
node tests/sincronizacion.test.cjs
node tests/autorizacion-drive.test.cjs
node android/tests/nfc.test.cjs
node android/tests/identity.test.cjs
node android/tests/catalog-coverage.cjs /catalog/seed.json /output/cobertura-nfc.json
mkdir -p /tmp/skylanders-nfc-test
javac -encoding UTF-8 --release 17 -d /tmp/skylanders-nfc-test android/app/src/main/java/mx/adolfogu/skylanders/NfcIdentity.java android/tests/NfcIdentityTest.java
java -cp /tmp/skylanders-nfc-test mx.adolfogu.skylanders.NfcIdentityTest
# Comprueba también el lector Android antes de compilar Rust y ejecutar Gradle.
javac -encoding UTF-8 --release 17 -cp "$ANDROID_HOME/platforms/android-35/android.jar:/tmp/skylanders-nfc-test" -d /tmp/skylanders-nfc-test android/app/src/main/java/mx/adolfogu/skylanders/NfcReader.java
echo 'NFC: compilación Java del lector correcta'
javac -encoding UTF-8 --release 17 -cp "$ANDROID_HOME/platforms/android-35/android.jar" -d /tmp/skylanders-nfc-test android/app/src/main/java/mx/adolfogu/skylanders/SystemBarsTheme.java
echo 'ATLAS: compilación Java de barras del sistema correcta'
python3 scripts/preparar_android.py /catalog
cargo ndk -t arm64-v8a -t x86_64 --platform 26 -o android/app/generated/jniLibs build --release --lib
gradle --no-daemon -p android :app:assembleDebug
apk=/work/android/app/build/outputs/apk/debug/app-debug.apk
bash /work/android/toolchain/validar.sh "$apk" | tee /output/validacion.txt
printf '\nCommit: %s\n' "$SKYLANDERS_COMMIT" >> /output/validacion.txt
cp "$apk" /output/Skylanders.apk
(cd /output && sha256sum Skylanders.apk > Skylanders.apk.sha256)
