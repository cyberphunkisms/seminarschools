"""Assemble verified student volumes from shared public illustrations and PDF data."""
import hashlib
import json
import lzma
import os
from pathlib import Path
import re
import struct
import tempfile


PARTS = 16
BUNDLE_SHA256 = "c5bdc82e67031b96fc22c667d4c76c8615fd4508da4fd966ad9a099d06fd8d42"
FILENAME = r"(?:extra-)?[kp]-[A-Za-z0-9][A-Za-z0-9_-]*[.]pdf"


def _sha(data):
    return hashlib.sha256(data).hexdigest()


def _read_parts():
    folder = Path(__file__).resolve().parent
    payload = b"".join((folder / ("volume-%03d.bin" % i)).read_bytes() for i in range(PARTS))
    if _sha(payload) != BUNDLE_SHA256:
        raise ValueError("The student PDF archive is incomplete or altered.")
    data = lzma.decompress(payload)
    end = 4 + struct.unpack_from(">I", data)[0]
    manifest = json.loads(data[4:end])
    return manifest, memoryview(data)[end:]


def assets():
    """Return the relative public artwork paths and required SHA256 hashes."""
    manifest, _ = _read_parts()
    return {path: digest for kind, path, digest in manifest["pieces"] if kind == -1}


def _restore(room):
    manifest, data = _read_parts()
    pieces = []
    for kind, a, b in manifest["pieces"]:
        if kind == -1:
            if not re.fullmatch(r"(?:art|workshop(?:/comparisons)?)/[A-Za-z0-9_.-]+[.]jpg", a):
                raise ValueError("Unexpected illustration path")
            piece = (room / a).read_bytes()
            if _sha(piece) != b:
                raise ValueError("Public illustration differs from student workbook: " + a)
        else:
            piece = data[a:a+b]
        pieces.append(piece)
    for name, size, digest, ids in manifest["files"]:
        if not re.fullmatch(FILENAME, name):
            raise ValueError("Unexpected student PDF filename")
        pdf = b"".join(pieces[i] for i in ids)
        if len(pdf) != size or _sha(pdf) != digest:
            raise ValueError("Student PDF hash mismatch: " + name)
        yield name, digest, pdf


def install(room):
    """Verify all volumes before installing under the public novel study directory."""
    room = Path(room).resolve()
    workshop = room / "workshop"
    report = {}
    with tempfile.TemporaryDirectory(prefix=".student-verify-", dir=room) as stage:
        for name, digest, pdf in _restore(room):
            if name in report:
                raise ValueError("Duplicate student volume")
            (Path(stage) / name).write_bytes(pdf)
            report[name] = digest
        (workshop / "print").mkdir(parents=True, exist_ok=True)
        for name, digest in report.items():
            target = workshop / name[6:] if name.startswith("extra-") else workshop / "print" / name
            os.replace(Path(stage) / name, target)
            if _sha(target.read_bytes()) != digest:
                raise ValueError("Installed PDF differs: " + name)
    return report


if __name__ == "__main__":
    import sys
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 volumes.py PUBLIC_MODULES_NOVELS_DIRECTORY")
    print("Verified and installed", len(install(sys.argv[1])), "student PDFs.")
