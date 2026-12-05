"""Focused QR release gate fixtures, generated without network access."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from PIL import Image
import pymupdf
import zxingcpp

from verify_print_qr import run


HOME = "https://seminarschools.com/"
PROJECT = "https://seminarschools.com/bookwormcard/"


def code(text, quiet=True):
    mark = zxingcpp.create_barcode(text, zxingcpp.BarcodeFormat.QRCode)
    bitmap = zxingcpp.write_barcode_to_image(mark, 8, add_quiet_zones=quiet)
    height, width = bitmap.shape
    result = BytesIO()
    Image.frombytes("L", (width, height), bytes(memoryview(bitmap))).save(result, "PNG")
    return result.getvalue()


class QRTests(unittest.TestCase):
    def setUp(self):
        self.workspace = TemporaryDirectory()
        self.addCleanup(self.workspace.cleanup)
        self.root = Path(self.workspace.name)

    def config(self, **rule):
        path = self.root / "policy.json"
        path.write_text(json.dumps({"version": 1, "rules": [
            {"glob": "*", "required": [HOME]} | rule
        ]}))
        return path

    def verify(self, source, policy, **settings):
        args = dict(source=source, policy=policy, manifest=None, embedded_manifest=None,
                    include=None, expect=[], logical_path=None, all_pages=False,
                    measure_quiet=False, strict_dpi=False) | settings
        return run(argparse.Namespace(**args))

    def test_png_fails_for_url_without_trailing_slash(self):
        path = self.root / "art.png"
        path.write_bytes(code(HOME.rstrip("/")))
        files, _ = self.verify(path, self.config())
        self.assertTrue(any("unexpected QR payload" in err for err in files[0]["failures"]))

    def test_svg_decodes_artwork_and_quiet_zone(self):
        path = self.root / "art.svg"
        mark = zxingcpp.create_barcode(HOME, zxingcpp.BarcodeFormat.QRCode)
        path.write_text(zxingcpp.write_barcode_to_svg(mark, 8))
        files, _ = self.verify(path, self.config(min_quiet_modules=4))
        self.assertEqual(files[0]["failures"], [])

    def test_png_rejects_missing_quiet_zone_where_required(self):
        path = self.root / "art.png"
        path.write_bytes(code(HOME, quiet=False))
        files, _ = self.verify(path, self.config(min_quiet_modules=4))
        self.assertTrue(any("QR quiet zone" in err for err in files[0]["failures"]))

    def test_pdf_exact_placement_and_nested_alias(self):
        with pymupdf.open() as pdf:
            page = pdf.new_page()
            page.insert_image(pymupdf.Rect(100, 100, 244, 244), stream=code(HOME))
            page.insert_image(pymupdf.Rect(250, 100, 394, 244), stream=code(PROJECT))
            data = pdf.tobytes()
        digest = sha256(data).hexdigest()
        archive = self.root / "release.zip"
        nested = BytesIO()
        with ZipFile(nested, "w") as pack:
            pack.writestr("current.pdf", data)
        with ZipFile(archive, "w") as pack:
            pack.writestr("public/current.pdf", data)
            pack.writestr("public/copies.zip", nested.getvalue())
            pack.writestr("manifest.json", json.dumps({
                "direct_pdfs": [{"path": "public/current.pdf", "output_sha256": digest,
                                  "output_pages": 1, "placements": [
                    {"page": 1, "points": [100, 100, 244, 244], "destination": HOME},
                    {"page": 1, "points": [250, 100, 394, 244], "destination": PROJECT}
                ]}],
                "packed_cv_copies": [{"path": "public/copies.zip!current.pdf",
                                      "loose_path": "public/current.pdf", "output_sha256": digest}]
            }))
        files, aliases = self.verify(
            archive, self.config(required=[HOME, PROJECT], min_artwork_in=1.6),
            embedded_manifest="manifest.json"
        )
        self.assertEqual(files[0]["failures"], [])
        self.assertEqual(aliases[0]["failures"], [])

    def test_sheet_rule_requires_printed_size(self):
        path = self.root / "sheet.pdf"
        with pymupdf.open() as pdf:
            page = pdf.new_page()
            page.insert_image(pymupdf.Rect(100, 100, 244, 244), stream=code(HOME))
            pdf.save(path)
        files, _ = self.verify(path, self.config(
            min_artwork_in=2.2,
            placements=[{"page": 1, "rect": [100, 100, 244, 244]}]
        ))
        self.assertTrue(any("below 2.2 in" in err for err in files[0]["failures"]))


if __name__ == "__main__":
    unittest.main()
