#!/usr/bin/env python3
"""Place the original Bookworm QR where it leaves the document usable."""

import argparse
import hashlib
import json
import re
import shutil
import tempfile
from pathlib import Path

import fitz
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
QR = ROOT / 'public/bookwormcard/qr-ouroboros-indra.png'
DESTINATION = 'https://seminarschools.com/bookwormcard/'
PDF_AREAS = ('bookwormcard', 'polymyth/notebook', 'bbinvite', 'bb', 'games/bbmb')
RUBRIC = 'projects/assets/assessment/bookworm-burrows-pedagogical-rubric.pdf'
LABEL = 'Create'
FOOTER_ONLY = {
    'bookwormcard-v21.pdf', 'first-letters-v10.pdf', 'first-letters-writing-edition.pdf',
    'illustrated-character-book-v26.pdf', 'modular-adventure-book.pdf', 'opening-preview.pdf',
    'card-back.pdf', 'bookworm_burrows_adventure_notes.pdf',
    'bookworm_burrows_pedagogical_rubric.pdf', 'bookworm-burrows-pedagogical-rubric.pdf',
}


def public_paths():
    public = ROOT / 'public'
    paths = {path for area in PDF_AREAS for path in (public / area).rglob('*.pdf')}
    if (public / RUBRIC).is_file():
        paths.add(public / RUBRIC)
    return sorted(paths)


def rects_with_content(page):
    boxes = [fitz.Rect(word[:4]) for word in page.get_text('words')]
    boxes.extend(widget.rect for widget in page.widgets() or [])
    boxes.extend(link['from'] for link in page.get_links())
    boxes.extend(annotation.rect for annotation in page.annots() or [])
    return boxes


def already_stamped(page):
    return any(link.get('uri') == DESTINATION and link['from'].width >= 60
               and link['from'].height >= 60 for link in page.get_links())


def find_space(page, sizes=(76, 72, 68, 64)):
    """Find a pale, empty rectangle with a separate clearance for annotations."""
    if page.rotation:
        return None
    width, height = int(page.rect.width), int(page.rect.height)
    protected = rects_with_content(page)
    pixels = page.get_pixmap(colorspace=fitz.csRGB, alpha=False, annots=True)
    colors = np.frombuffer(pixels.samples, np.uint8).reshape(pixels.height, pixels.width, 3)
    # An integral image makes checking full rectangles and thin line work inexpensive.
    has_ink = colors.min(axis=2) < 231
    ink_sum = np.pad(has_ink.astype(np.int32), ((1, 0), (1, 0))).cumsum(0).cumsum(1)

    for size in sizes:
        box_width, box_height = size + 4, size + 15
        columns = np.arange(13, width - box_width - 12, 3)
        rows = np.arange(13, height - box_height - 12, 3)
        if not columns.size or not rows.size:
            continue
        left, top = np.meshgrid(columns, rows)
        right, bottom = left + box_width, top + box_height
        count = ink_sum[bottom, right] + ink_sum[top, left] - ink_sum[top, right] - ink_sum[bottom, left]
        candidates = zip(left[count == 0].tolist(), top[count == 0].tolist())
        for x, y in sorted(candidates, key=lambda item: (
            min(item[1], height - item[1] - box_height),
            min(width - item[0] - box_width, item[0] + 13),
        )):
            outer = fitz.Rect(x, y, x + box_width, y + box_height)
            clearance = outer + (-2, -2, 2, 2)
            if any(clearance.intersects(box) for box in protected):
                continue
            patch = colors[y:y + box_height, x:x + box_width]
            if patch.std(axis=(0, 1)).max() <= 2.25:
                return outer, size
    return None


def reserve_footer(doc, page, height=96, side=68):
    """Reserve a footer on a full page while keeping its printable size and live fields."""
    if page.rotation:
        raise ValueError('A rotated page needs an explicitly chosen QR location')
    scale = (page.rect.height - height) / page.rect.height
    if scale < .85:
        raise ValueError('QR footer would reduce the original page too much')
    inset = (page.rect.width * (1 - scale)) / 2
    shift = fitz.Matrix(scale, 0, 0, scale, inset, 0)
    transform = page.transformation_matrix * shift * ~page.transformation_matrix
    for ref, _, _ in page.annot_xrefs():
        for key in ('QuadPoints', 'Vertices', 'InkList', 'L', 'CL'):
            if doc.xref_get_key(ref, key)[0] != 'null':
                raise ValueError(f'Annotation {ref} needs a separate QR layout')
        kind, value = doc.xref_get_key(ref, 'Rect')
        numbers = [float(n) for n in re.findall(r'-?(?:\d+(?:\.\d*)?|\.\d+)', value)]
        if kind != 'array' or len(numbers) != 4:
            raise ValueError(f'Cannot preserve annotation {ref}')
        rect = fitz.Rect(numbers)
        rect.normalize()
        moved = rect * transform
        doc.xref_set_key(ref, 'Rect', '[' + ' '.join(f'{n:.6f}' for n in moved) + ']')
    original_contents = page.get_contents()
    wrapper = []
    for stream in (f"q\n{' '.join(f'{n:.9f}' for n in transform)} cm\n", '\nQ\n'):
        ref = doc.get_new_xref()
        doc.update_object(ref, '<<>>')
        doc.update_stream(ref, stream.encode('ascii'))
        wrapper.append(ref)
    contents = [wrapper[0], *original_contents, wrapper[1]]
    doc.xref_set_key(page.xref, 'Contents', '[' + ' '.join(f'{ref} 0 R' for ref in contents) + ']')
    box = fitz.Rect(page.rect.width - side - inset - 4, page.rect.height - height + 1,
                    page.rect.width - inset, page.rect.height - height + side + 16)
    return box, side


def place_stamp(page, box, size):
    image = fitz.Rect(box.x0 + 2, box.y0 + 2, box.x0 + size + 2, box.y0 + size + 2)
    page.insert_image(image, filename=QR, overlay=True)
    font_size = 7.5
    text_width = fitz.get_text_length(LABEL, fontname='hebo', fontsize=font_size)
    page.insert_text((image.x0 + (size - text_width) / 2, image.y1 + 9.25), LABEL,
                     fontname='hebo', fontsize=font_size, color=(.14, .19, .18), overlay=True)
    page.insert_link({'kind': fitz.LINK_URI, 'from': box, 'uri': DESTINATION})


def stamp(path, pages=None, footer_only=False):
    """Append a stamp while retaining the original PDF bytes and field objects."""
    with fitz.open(path) as source:
        targets = [0] if pages is None else pages
        targets = [index for index in targets if not already_stamped(source[index])]
        if not targets:
            return []
        if not source.can_save_incrementally():
            raise ValueError(f'{path}: cannot preserve the source in an incremental PDF update')
        positions = []
        for index in targets:
            match = None if footer_only else find_space(source[index])
            positions.append((index, *match) if match else (index, None, None))
    with tempfile.NamedTemporaryFile(dir=path.parent, suffix='.pdf') as temporary:
        new_file = Path(temporary.name)
        shutil.copyfile(path, new_file)
        with fitz.open(new_file) as updated:
            for offset, (index, box, size) in enumerate(positions):
                page = updated[index]
                if box is None:
                    box, size = reserve_footer(updated, page)
                    page = updated.reload_page(page)
                    positions[offset] = (index, box, size)
                place_stamp(page, box, size)
            updated.saveIncr()
        with new_file.open('rb') as final, path.open('rb') as original:
            while chunk := original.read(1024 * 1024):
                if final.read(len(chunk)) != chunk:
                    raise RuntimeError(f'{path}: the original PDF bytes changed')
        with fitz.open(new_file) as check:
            for index, _, _ in positions:
                if not already_stamped(check[index]):
                    raise RuntimeError(f'{path}: the character creator link did not persist')
        shutil.copymode(path, new_file)
        # Replace only after the exact original bytes and the working link are checked.
        moved = new_file.with_suffix('.ready')
        shutil.copy2(new_file, moved)
        moved.replace(path)
    return [{'page': index + 1, 'box': list(box), 'qr_points': size} for index, box, size in positions]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pdfs', nargs='*', type=Path, help='Defaults to the public Bookworm PDF collection')
    parser.add_argument('--pages', nargs='+', type=int, help='Stamp each requested page by its one-based number')
    parser.add_argument('--footer', action='store_true', help='Reserve a QR footer even on pages with spare space')
    args = parser.parse_args()
    failures = 0
    for pdf in args.pdfs or public_paths():
        try:
            pages = [page - 1 for page in args.pages] if args.pages else None
            if pages is None and pdf.name.lower() in ('bookworm_burrows_pedagogical_rubric.pdf', 'bookworm-burrows-pedagogical-rubric.pdf'):
                pages = [0, 1]
            before = hashlib.sha256(pdf.read_bytes()).hexdigest()
            placements = stamp(pdf, pages, args.footer or pdf.name.lower() in FOOTER_ONLY)
            print(json.dumps({'file': str(pdf), 'prior_sha256': before, 'stamps': placements}), flush=True)
        except (RuntimeError, ValueError) as error:
            failures += 1
            print(json.dumps({'file': str(pdf), 'error': str(error)}), flush=True)
    raise SystemExit(bool(failures))


if __name__ == '__main__':
    main()
