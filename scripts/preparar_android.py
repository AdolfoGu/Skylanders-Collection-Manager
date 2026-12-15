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
    shutil.copyfile(ROOT/"android/bridge.js",OUT/"web/android-bridge.js")
    shutil.copyfile(ROOT/"android/drive.js",OUT/"web/drive.js")
    index=OUT/"web/index.html"
    h=index.read_text(encoding="utf-8")
    h=h.replace("<head>",'<head><script src="/android-bridge.js"></script>',1)
    index.write_text(h,encoding="utf-8")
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
