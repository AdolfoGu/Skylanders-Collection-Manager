"""Empaqueta interfaz y catálogo base; nunca copia partidas ni credenciales."""
import json, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "data"
OUT = ROOT / "android/app/generated/assets"
SAFE = re.compile(r"[A-Za-z0-9_-][A-Za-z0-9_.-]{0,199}\Z")
FIELDS = {"id","name","series","category","source_cell","image","quantity","condition","packaging","notes","priority","purchase_cents","value_cents","location","wishlist"}
PUBLIC = {"id","name","series","category","source_cell","image"}

def main():
    seed = DATA / "seed.json"
    if not seed.is_file():
        raise SystemExit("Falta data/seed.json original. No se utiliza la base de datos ni un SAV como catálogo.")
    rows = json.loads(seed.read_text(encoding="utf-8-sig"))
    if not isinstance(rows,list) or not rows or len(rows)>20000:
        raise SystemExit("Catálogo inválido.")
    clean=[]; ids=set()
    for row in rows:
        if not isinstance(row,dict) or not PUBLIC.issubset(row) or not isinstance(row["id"],int) or isinstance(row["id"],bool) or not 0<row["id"]<=9007199254740991 or row["id"] in ids:
            raise SystemExit("Registro inválido o duplicado.")
        ids.add(row["id"])
        for k in PUBLIC-{"id"}:
            if not isinstance(row[k],str) or len(row[k].encode("utf-8"))>200:
                raise SystemExit("Campo de catálogo inválido.")
        if any(not row[k].strip() for k in ("name","series","category")):
            raise SystemExit("Nombre, colección o categoría vacíos.")
        if row["image"] and not SAFE.fullmatch(row["image"]):
            raise SystemExit("Nombre de imagen inválido.")
        item={k:row[k] for k in PUBLIC}
        item.update(quantity=0,condition="",packaging="",notes="",priority="Normal",purchase_cents=0,value_cents=0,location="",wishlist=False)
        assert set(item)==FIELDS
        clean.append(item)
    if OUT.exists(): shutil.rmtree(OUT)
    shutil.copytree(ROOT/"web",OUT/"web")
    # Login y catálogo ya cargan theme.js; solo Android recibe el enlace nativo.
    with (OUT/"web/theme.js").open("a",encoding="utf-8") as tema:
        tema.write("\n"+(ROOT/"android/theme.js").read_text(encoding="utf-8"))

    # Objetivo táctil Android de Atlas, sin cambiar la hoja de estilo de escritorio.
    with (OUT/"web/style.css").open("a",encoding="utf-8") as css:
        css.write("\n#drive-accordion .drive-actions button,#drive-accordion .drive-auto,#drive-accordion select{min-height:48px}\n")
    shutil.copyfile(ROOT/"android/bridge.js",OUT/"web/android-bridge.js")
    shutil.copyfile(ROOT/"android/drive.js",OUT/"web/drive.js")
    index=OUT/"web/index.html"
    h=index.read_text(encoding="utf-8")
    h=h.replace("<head>",'<head><script src="/android-bridge.js"></script>',1)
    # Adaptaciones exclusivas del paquete Android; la versión web permanece intacta.
    def sustituir(texto, anterior, nuevo):
        if texto.count(anterior) != 1:
            raise SystemExit("El componente Atlas cambió: " + anterior[:80])
        return texto.replace(anterior, nuevo, 1)
    h=sustituir(h,'<button id="profile-logout"', '<button id="android-account-connect" class="primary" type="button" hidden>Vincular cuenta de Google</button><button id="profile-logout"')
    h=sustituir(h,'El tema se guarda en este navegador.', 'El tema se guarda en este dispositivo.')
    h=sustituir(h,'Tu colección permanecerá guardada. La autorización de Drive se conserva en esta instalación; puedes retirarla desde Desconectar Drive. Para volver a consultar la colección, inicia sesión con Google.', 'Tu colección permanece en este dispositivo. Se retira la vinculación local de Google y se vuelve a la pantalla de acceso. Tus partidas de Drive no se eliminan.')
    # Escanear usa lector nativo en Android, con JSON del portal como alternativa.
    h=sustituir(h,'<section id="nfc-view" hidden aria-label="Identificación NFC"><div class="progress-panel">',
        '<section id="nfc-view" hidden aria-label="Lectura NFC"><div id="android-nfc-panel" class="progress-panel"><div id="android-nfc-status" class="atlas-feedback" role="status" aria-live="polite" aria-atomic="true">Preparando lector…</div><div class="nfc-actions"><button id="android-nfc-start" class="primary" type="button" hidden>Iniciar lectura NFC</button><button id="android-nfc-stop" class="secondary" type="button" hidden>Cancelar lectura</button><button id="android-nfc-settings" class="secondary" type="button" hidden>Abrir ajustes NFC</button></div><div id="android-nfc-identity" hidden></div><details id="android-nfc-details" hidden><summary>Detalles técnicos NFC</summary><div id="android-nfc-data" hidden></div></details></div><details id="android-nfc-portal"><summary>Identificar con JSON del portal USB</summary><div class="progress-panel">')
    h=sustituir(h,'<div id="nfc-result" role="status" aria-live="polite"></div></div></section>',
        '<div id="nfc-result" role="status" aria-live="polite"></div></div></details></section>')
    h=sustituir(h,'</head>','<link rel="stylesheet" href="/android-nfc.css"></head>')
    h=sustituir(h,'</body>','<script defer src="/android-nfc.js"></script></body>')
    shutil.copyfile(ROOT/"android/nfc.js",OUT/"web/android-nfc.js")
    shutil.copyfile(ROOT/"android/nfc.css",OUT/"web/android-nfc.css")
    index.write_text(h,encoding="utf-8")
    login=OUT/"web/login.html"
    l=login.read_text(encoding="utf-8")
    l=sustituir(l,'<a class="auth-button" href="/auth/google">','<button id="android-login-google" class="auth-button" type="button">')
    l=sustituir(l,'Iniciar sesión con Google</a>','Iniciar sesión con Google</button><p id="android-login-email" hidden></p><button id="android-login-confirm" class="auth-button" type="button" hidden>Confirmar esta cuenta</button><button id="android-login-cancel" class="auth-button android-local" type="button" hidden>Cancelar vinculación</button><button id="android-login-local" class="auth-button android-local" type="button">Continuar en modo local</button><p id="android-login-status" role="status" aria-live="polite">Preparando acceso…</p>')
    l=sustituir(l,'Solo solicitamos identidad, correo y nombre. No pedimos tu contraseña ni acceso a Gmail o Drive.', 'Google permite comprobar tu identidad y consultar partidas privadas de Skylanders. No solicitamos tu contraseña ni acceso a Gmail o a otros archivos de Drive. El modo local no requiere internet.')
    l=sustituir(l,'</head>','<link rel="stylesheet" href="/android-login.css"><script defer src="/android-login.js"></script></head>')
    login.write_text(l,encoding="utf-8")
    shutil.copyfile(ROOT/"android/login.js",OUT/"web/android-login.js")
    shutil.copyfile(ROOT/"android/login.css",OUT/"web/android-login.css")
    photos=OUT/"catalog/images";photos.mkdir(parents=True)
    (OUT/"catalog/seed.json").write_text(json.dumps(clean,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    # Solo imágenes asociadas al catálogo base o portales de referencia.
    names={r["image"] for r in clean if r["image"]}
    app=(ROOT/"web/app.js").read_text(encoding="utf-8")
    names.update(re.findall(r"['\"]?file['\"]?\s*:\s*['\"]([A-Za-z0-9_.-]+)['\"]",app))
    missing=0; copied=0
    for name in sorted(names):
        if not SAFE.fullmatch(name): continue
        p=DATA/"images"/name
        if p.is_file() and not p.is_symlink():
            shutil.copyfile(p,photos/name);copied+=1
        else: missing+=1
    print(f"Catálogo base: {len(clean)} registros, {copied} imágenes empaquetadas, {missing} no disponibles.")
    if missing: print("Las imágenes ausentes usarán el marcador de Atlas. No se descargan imágenes ni se copia el progreso.")

if __name__=="__main__":
    main()
