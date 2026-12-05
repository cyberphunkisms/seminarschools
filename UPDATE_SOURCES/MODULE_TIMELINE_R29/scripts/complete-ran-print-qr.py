"""Add the lesson QR on legacy Ran PDF pages with space for a footer."""

from pathlib import Path
from tempfile import NamedTemporaryFile

import fitz


ROOT = Path(__file__).resolve().parents[1]
FILES = ROOT / 'private-modules'
QR = FILES / 'assets' / 'qr' / 'module-1.png'
URL = 'https://seminarschools.com/modules/1/'


def add_footer(pdf_path):
    updated = []
    with fitz.open(pdf_path) as document:
        for page in document:
            links = page.get_links()
            if any(link.get('uri') == URL for link in links):
                continue
            occupied = [fitz.Rect(word[:4]) for word in page.get_text('words')]
            occupied += [fitz.Rect(info['bbox']) for info in page.get_image_info()]
            occupied += [link['from'] for link in links]
            occupied += [drawing['rect'] for drawing in page.get_drawings()]
            candidates = [fitz.Rect(x, y, x + 52, y + 52)
                          for y in (684, 697, 712) for x in (511, 484, 435, 385, 335)]
            available = next((rect for rect in candidates
                              if not any(rect.intersects(area) for area in occupied)), None)
            if available is None:
                raise ValueError(f'{pdf_path.name}: no available footer on page {page.number + 1}')
            page.insert_image(available, filename=QR)
            page.insert_link({'kind': fitz.LINK_URI, 'from': available, 'uri': URL})
            updated.append(page.number + 1)
        if not updated:
            return updated
        with NamedTemporaryFile(dir=pdf_path.parent, suffix='.pdf', delete=False) as handle:
            temporary = Path(handle.name)
        try:
            document.save(temporary, deflate=True)
            temporary.replace(pdf_path)
        finally:
            temporary.unlink(missing_ok=True)
    return updated


if __name__ == '__main__':
    for name in ('lesson.pdf', 'teacher.pdf'):
        path = FILES / '1' / name
        print(name, add_footer(path))
