#!/usr/bin/env bash
set -euo pipefail
apk="$1"
test -s "$apk"
apksigner verify --verbose --print-certs "$apk"
zipalign -c -P 16 4 "$apk"
# Consume la salida completa antes de filtrar; grep -q puede cerrar el pipe y causar SIGPIPE.
badging=$(aapt dump badging "$apk")
grep -E "^(package:|sdkVersion:|targetSdkVersion:|native-code:)" <<< "$badging"
grep -q "^package: name='mx.adolfogu.skylanders'" <<< "$badging"
permissions=$(aapt dump permissions "$apk")
grep -q "android.permission.NFC" <<< "$permissions"
if grep -q "android.permission.INTERNET" <<< "$permissions"; then echo "Permiso de Internet inesperado"; exit 1; fi
python3 - "$apk" <<'PY'
import json, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    if z.testzip() is not None:
        raise SystemExit("APK corrupta")
    names=set(z.namelist())
    required={"AndroidManifest.xml","classes.dex","assets/web/index.html","assets/web/save.js","assets/web/profile-identity.js","assets/web/android-bridge.js","assets/web/style.css","assets/catalog/seed.json","lib/arm64-v8a/libskylanders_collection_manager.so","lib/x86_64/libskylanders_collection_manager.so"}
    if not required.issubset(names):
        raise SystemExit("Faltan archivos: "+str(required-names))
    for n in names:
        if n.endswith((".db",".sav",".jks",".keystore")) or n.split("/")[-1].startswith(".env"):
            raise SystemExit("Archivo privado en APK")
    if "assets/web/theme.js" not in names or b"native.tema(tema)" not in z.read("assets/web/theme.js"):
        raise SystemExit("Sincronizacion de tema nativo ausente")
    if {"assets/web/login.html","assets/web/drive.js","assets/web/android-login.js"} & names:
        raise SystemExit("Recursos de nube no permitidos")
    html=z.read("assets/web/index.html")
    if b'id="save-download"' not in html or b'id="save-open"' not in html or b'id="drive-accordion"' in html:
        raise SystemExit("Interfaz local incorrecta")
    if not {"assets/web/android-nfc.js","assets/web/android-nfc.css"}.issubset(names):
        raise SystemExit("Faltan recursos NFC Android")
    if b'id="android-nfc-start"' not in z.read("assets/web/index.html") or b'id="android-nfc-identity"' not in z.read("assets/web/index.html") or b'nfcEstado' not in z.read("assets/web/android-nfc.js") or b'mostrarIdentidad' not in z.read("assets/web/android-nfc.js"):
        raise SystemExit("Lector NFC Android incorrecto")
    if b'const identidadesNfc=' not in z.read('assets/web/nfc.js') or b'id="android-nfc-details"' not in z.read('assets/web/index.html'):
        raise SystemExit('Diccionario o presentación NFC ausentes')
    rows=json.loads(z.read("assets/catalog/seed.json"))
    if not rows or any(r["quantity"]!=0 or r["notes"] or r["location"] or r["wishlist"] or r["purchase_cents"] or r["value_cents"] for r in rows):
        raise SystemExit("El catalogo contiene progreso personal")
    fotos=sum(n.startswith("assets/catalog/images/") and not n.endswith("/") for n in names)
    print(f"Catalogo base: {len(rows)} registros; fotografias: {fotos}; ARM64 y x86_64 presentes.")
print("VALIDACION ESTRUCTURAL APK CORRECTA")
PY
