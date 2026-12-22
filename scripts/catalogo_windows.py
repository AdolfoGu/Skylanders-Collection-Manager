"""Añade al ZIP temporal solo el catálogo inicial y sus imágenes autorizadas."""
import json
import re
import sys
import zipfile
from pathlib import Path

SAFE = re.compile(r"[A-Za-z0-9_-][A-Za-z0-9_.-]{0,199}\Z")
PUBLIC = ("id", "name", "series", "category", "source_cell", "image")
DEFAULTS = dict(quantity=0, condition="", packaging="", notes="", priority="Normal",
                purchase_cents=0, value_cents=0, location="", wishlist=False)


def clean_seed(path):
    rows = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(rows, list) or not 0 < len(rows) <= 20000:
        raise ValueError("Catálogo inválido.")
    clean, ids = [], set()
    for row in rows:
        if not isinstance(row, dict) or not set(PUBLIC).issubset(row):
            raise ValueError("Registro incompleto.")
        key = row["id"]
        if type(key) is not int or not 0 < key <= 9007199254740991 or key in ids:
            raise ValueError("ID inválido o duplicado.")
        ids.add(key)
        for field in PUBLIC[1:]:
            value = row[field]
            if not isinstance(value, str) or len(value.encode("utf-8")) > 200:
                raise ValueError("Campo de catálogo inválido.")
        if any(not row[k].strip() for k in ("name", "series", "category")):
            raise ValueError("Nombre, colección o categoría vacíos.")
        if row["image"] and not SAFE.fullmatch(row["image"]):
            raise ValueError("Nombre de imagen inválido.")
        clean.append({**{k: row[k] for k in PUBLIC}, **DEFAULTS})
    return clean


def is_image(path):
    with path.open("rb") as f:
        head = f.read(16)
    ext = path.suffix.lower()
    return ((ext in (".jpg", ".jpeg", ".jfif") and head.startswith(b"\xff\xd8\xff"))
            or (ext == ".png" and head.startswith(b"\x89PNG\r\n\x1a\n"))
            or (ext == ".gif" and head[:6] in (b"GIF87a", b"GIF89a"))
            or (ext == ".webp" and head[:4] == b"RIFF" and head[8:12] == b"WEBP")
            or (ext == ".bmp" and head.startswith(b"BM"))
            or (ext == ".avif" and head[4:8] == b"ftyp" and head[8:12] in (b"avif", b"avis")))


def add_catalog(data, archive):
    seed, images = data / "seed.json", data / "images"
    if not seed.is_file() or seed.is_symlink() or not images.is_dir() or images.is_symlink():
        raise ValueError("Falta el catálogo base: seed.json e images/.")
    clean = clean_seed(seed)
    referenced = {r["image"] for r in clean if r["image"]}
    with zipfile.ZipFile(archive, "a", compression=zipfile.ZIP_DEFLATED) as z:
        if any(n.casefold().startswith("data/") for n in z.namelist()):
            raise ValueError("El ZIP ya contiene data; usa un ZIP temporal nuevo.")
        app = z.read("web/app.js").decode("utf-8")
        portals = set(re.findall(r"['\"]?file['\"]?\s*:\s*['\"]([A-Za-z0-9_.-]+)['\"]", app))
        names = referenced | portals
        if len({n.casefold() for n in names}) != len(names):
            raise ValueError("Nombres de imágenes incompatibles con Windows.")
        included, missing = [], []
        for name in sorted(names):
            if not SAFE.fullmatch(name):
                raise ValueError("Referencia de imagen inválida.")
            path = images / name
            if path.is_symlink():
                raise ValueError("No se permiten enlaces simbólicos de imágenes.")
            if not path.is_file():
                missing.append(name)
                continue
            if not is_image(path):
                raise ValueError("Formato de imagen no reconocido: " + name)
            z.write(path, "data/images/" + name)
            included.append(name)
        if referenced and not (referenced & set(included)):
            raise ValueError("No se encontró ninguna fotografía del catálogo base.")
        z.writestr("data/images/", b"") if not included else None
        z.writestr("data/seed.json", json.dumps(clean, ensure_ascii=False, separators=(",", ":")))
        report = {"registros": len(clean), "imagenes_incluidas": len(included),
                  "imagenes_no_disponibles": missing, "progreso_personal": False}
        z.writestr("catalogo-empaquetado.json", json.dumps(report, ensure_ascii=False, indent=2))
    with zipfile.ZipFile(archive) as z:
        if z.testzip() is not None:
            raise ValueError("ZIP corrupto.")
        expected = {"data/seed.json"} | {"data/images/" + n for n in included}
        if not included:
            expected.add("data/images/")
        actual = {n for n in z.namelist() if n.startswith("data/")}
        if actual != expected:
            raise ValueError("Contenido de catálogo inesperado.")
    return report


if __name__ == "__main__":
    try:
        report = add_catalog(Path(sys.argv[1]), Path(sys.argv[2]))
        print(f"Catalogo base: {report['registros']} registros, {report['imagenes_incluidas']} imagenes incluidas, {len(report['imagenes_no_disponibles'])} no disponibles.")
        if report["imagenes_no_disponibles"]:
            print("Revisar catalogo-empaquetado.json; las imagenes ausentes usan el marcador de Atlas.")
    except (OSError, ValueError, KeyError, zipfile.BadZipFile) as e:
        raise SystemExit("No se pudo empaquetar el catalogo: " + str(e))
