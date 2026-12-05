"""Check every rendered module PDF page at native, Letter and A4 print sizes."""

import argparse
from concurrent.futures import ProcessPoolExecutor
import hashlib
from io import BytesIO
import json
from pathlib import Path
from subprocess import run

import fitz
from PIL import Image
from pypdf import PdfReader

from pdf_qr import decode


PROFILES = {'actual': None, 'Letter': (612, 792), 'A4': (595.28, 841.89)}


def fitted_image(image, profile, dpi):
    if profile is None:
        return image
    w, h = (round(points * dpi / 72) for points in profile)
    margin = round(18 * dpi / 72)
    factor = min((w - 2 * margin) / image.width, (h - 2 * margin) / image.height)
    resized = image.resize((round(image.width * factor), round(image.height * factor)), Image.Resampling.LANCZOS)
    fitted = Image.new('RGB', (w, h), 'white')
    fitted.paste(resized, ((w - resized.width) // 2, (h - resized.height) // 2))
    return fitted


def uri_links(page):
    targets = set()
    for ref in page.get('/Annots', []):
        link = ref.get_object()
        action = link.get('/A')
        if action and action.get('/S') == '/URI':
            targets.add(action['/URI'])
    return targets


def verify(path):
    module = path.parent.name
    url = f'https://seminarschools.com/modules/{module}/'
    report = {'path': f'{module}/{path.name}', 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
              'destination': url, 'checks': 0, 'errors': []}
    with fitz.open(path) as pdf:
        parser = PdfReader(path)
        report['pages'] = len(pdf)
        for index, page in enumerate(pdf):
            links = page.get_links()
            fitz_links = {link['uri'] for link in links if 'uri' in link}
            parser_links = uri_links(parser.pages[index])
            if fitz_links != parser_links or url not in fitz_links:
                report['errors'].append(f'Page {index + 1}: PDF link parsers disagree or project link is missing.')
            for link in links:
                if link.get('uri') and (link['from'].is_empty or not page.rect.contains(link['from'])):
                    report['errors'].append(f'Page {index + 1}: Link area lies outside the page.')

            for dpi in (150, 300):
                fitz_image = page.get_pixmap(dpi=dpi, colorspace=fitz.csRGB, alpha=False)
                poppler = run(['pdftoppm', '-f', str(index + 1), '-l', str(index + 1), '-singlefile',
                               '-r', str(dpi), str(path)], check=True, capture_output=True)
                images = {'MuPDF': Image.frombytes('RGB', (fitz_image.width, fitz_image.height), fitz_image.samples),
                          'Poppler': Image.open(BytesIO(poppler.stdout)).convert('RGB')}
                for engine, image in images.items():
                    for label, profile in PROFILES.items():
                        scan = fitted_image(image, profile, dpi)
                        if url not in {code.text for code in decode(scan)}:
                            report['errors'].append(f'Page {index + 1}: {engine}, {dpi} DPI, {label} lost its QR code.')
                        report['checks'] += 1
    return report


def main():
    arguments = argparse.ArgumentParser(description=__doc__)
    arguments.add_argument('--modules', type=Path, default=Path('private-modules'))
    arguments.add_argument('--report', type=Path, required=True)
    arguments.add_argument('--from-id', type=int, default=1)
    arguments.add_argument('--only', nargs='+', metavar='MODULE/FILENAME')
    arguments.add_argument('--jobs', type=int, default=2)
    args = arguments.parse_args()
    folders = sorted((folder for folder in args.modules.iterdir()
                      if folder.is_dir() and folder.name.isdecimal() and int(folder.name) >= args.from_id),
                     key=lambda folder: int(folder.name))
    files = []
    for folder in folders:
        for kind in ('lesson', 'teacher', 'worksheet'):
            path = folder / f'{kind}.pdf'
            if folder.name == '1' and kind == 'worksheet' and not path.is_file():
                continue
            if not path.is_file():
                raise FileNotFoundError(f'Required module PDF is missing: {path}')
            files.append(path)
    if args.only:
        files = [path for path in files if path.relative_to(args.modules).as_posix() in args.only]
        if len(files) != len(set(args.only)):
            raise ValueError('Some selected module PDFs were not found.')
    if not files:
        raise ValueError('No module PDFs found.')
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        reports = list(pool.map(verify, files))
    result = {'files': len(reports), 'pages': sum(r['pages'] for r in reports),
              'rendered_checks': sum(r['checks'] for r in reports), 'physical_scan': False,
              'failed_files': sum(bool(r['errors']) for r in reports), 'entries': reports}
    args.report.write_text(json.dumps(result, indent=2) + '\n')
    print({key: value for key, value in result.items() if key != 'entries'})
    return bool(result['failed_files'])


if __name__ == '__main__':
    raise SystemExit(main())
