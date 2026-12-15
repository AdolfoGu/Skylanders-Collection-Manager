#!/usr/bin/env bash
set -euo pipefail
apk="$1"
test -s "$apk"
apksigner verify --verbose --print-certs "$apk"
zipalign -c -P 16 4 "$apk"
aapt dump badging "$apk" | grep -E "^(package:|sdkVersion:|targetSdkVersion:|native-code:)"
aapt dump badging "$apk" | grep -q "package: name='mx.adolfogu.skylanders'"
python3 - "$apk" <<'PY'
import json, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    if z.testzip() is not None:
        raise SystemExit("APK corrupta")
    names=set(z.namelist())
    required={"AndroidManifest.xml","classes.dex","assets/web/index.html","assets/web/android-bridge.js","assets/web/style.css","assets/catalog/seed.json","lib/arm64-v8a/libskylanders_collection_manager.so","lib/x86_64/libskylanders_collection_manager.so"}
    if not required.issubset(names):
        raise SystemExit("Faltan archivos: "+str(required-names))
    for n in names:
        if n.endswith((".db",".sav",".jks",".keystore")) or n.split("/")[-1].startswith(".env"):
            raise SystemExit("Archivo privado en APK")
    rows=json.loads(z.read("assets/catalog/seed.json"))
    if not rows or any(r["quantity"]!=0 or r["notes"] or r["location"] or r["wishlist"] or r["purchase_cents"] or r["value_cents"] for r in rows):
        raise SystemExit("El catalogo contiene progreso personal")
    fotos=sum(n.startswith("assets/catalog/images/") and not n.endswith("/") for n in names)
    print(f"Catalogo base: {len(rows)} registros; fotografias: {fotos}; ARM64 y x86_64 presentes.")
print("VALIDACION ESTRUCTURAL APK CORRECTA")
PY
