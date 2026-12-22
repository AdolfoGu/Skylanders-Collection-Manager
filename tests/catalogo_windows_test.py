import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from catalogo_windows import add_catalog


class CatalogTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        self.data = root / "data"
        self.images = self.data / "images"
        self.images.mkdir(parents=True)
        self.archive = root / "code.zip"
        self.row = dict(id=1, name="Bash", series="Spyro", category="Figura",
                        source_cell="A7", image="bash.jpg", quantity=7, notes="PRIVADO",
                        purchase_cents=123, location="Casa", wishlist=True, secret="NO COPIAR")
        self.seed([self.row])
        for name in ("bash.jpg", "portal.jpg", "private.jpg"):
            (self.images / name).write_bytes(b"\xff\xd8\xff" + b"fixture")
        for name in ("collection.db", "personal.sav", "collection.db-wal"):
            (self.data / name).write_bytes(b"private")
        with zipfile.ZipFile(self.archive, "w") as z:
            z.writestr("web/app.js", 'const p={"file":"portal.jpg"}; const q={"file":"missing.jpg"};')

    def seed(self, rows):
        (self.data / "seed.json").write_text(json.dumps(rows), encoding="utf-8")

    def test_catalog_without_private_progress(self):
        report = add_catalog(self.data, self.archive)
        self.assertEqual(report["imagenes_incluidas"], 2)
        self.assertEqual(report["imagenes_no_disponibles"], ["missing.jpg"])
        with zipfile.ZipFile(self.archive) as z:
            self.assertEqual({n for n in z.namelist() if n.startswith("data/")},
                             {"data/seed.json", "data/images/bash.jpg", "data/images/portal.jpg"})
            row = json.loads(z.read("data/seed.json"))[0]
            self.assertEqual((row["quantity"], row["notes"], row["purchase_cents"], row["location"], row["wishlist"]),
                             (0, "", 0, "", False))
            self.assertNotIn("secret", row)
            self.assertIsNone(z.testzip())
        self.assertEqual(json.loads((self.data / "seed.json").read_text())[0], self.row)

    def test_reject_duplicate_ids(self):
        self.seed([self.row, self.row])
        with self.assertRaises(ValueError):
            add_catalog(self.data, self.archive)

    def test_reject_traversal(self):
        self.seed([{**self.row, "image": "../private.jpg"}])
        with self.assertRaises(ValueError):
            add_catalog(self.data, self.archive)

    def test_reject_fake_image(self):
        (self.images / "bash.jpg").write_bytes(b"private text")
        with self.assertRaises(ValueError):
            add_catalog(self.data, self.archive)

    def test_reject_missing_all_referenced_photos(self):
        (self.images / "bash.jpg").unlink()
        with self.assertRaises(ValueError):
            add_catalog(self.data, self.archive)

    def test_reject_existing_data(self):
        with zipfile.ZipFile(self.archive, "a") as z:
            z.writestr("data/collection.db", b"private")
        with self.assertRaises(ValueError):
            add_catalog(self.data, self.archive)


if __name__ == "__main__":
    unittest.main()
