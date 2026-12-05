"""Render and verify the numbered Seminar Schools print masters."""
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
from pathlib import Path
from io import BytesIO
import argparse
import json
import re
import fitz
import zxingcpp
from PIL import Image
from lxml import html
from pypdf import PdfReader
from weasyprint import HTML

ROOT = Path(__file__).resolve().parents[1]
PDFS = ROOT/'private-modules'
MASTERS = ROOT/'ALIGNED_PILOTS/print'
DEST = 'https://seminarschools.com/modules/'


def scan(page, expected):
    # The entire rendered page is scanned, regardless of QR placement.
    pix = page.get_pixmap(dpi=140, colorspace=fitz.csRGB, alpha=False)
    im = Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
    native = {r.text for r in zxingcpp.read_barcodes(im,formats=zxingcpp.BarcodeFormat.QRCode)}
    for size in ((1190,1684),(1224,1584)):  # A4, then Letter, at 144 dpi with a print margin.
        w,h = size
        fit = im.copy()
        fit.thumbnail((w-72,h-72),Image.Resampling.LANCZOS)
        page_fit=Image.new('RGB',size,'white')
        page_fit.paste(fit,((w-fit.width)//2,(h-fit.height)//2))
        codes = {r.text for r in zxingcpp.read_barcodes(page_fit,formats=zxingcpp.BarcodeFormat.QRCode)}
        if expected not in codes:
            return False
    return expected in native


def compose(pair):
    mid,kind = pair
    src = MASTERS / f'{mid}-{kind}.html'
    target = PDFS / str(mid) / f'{kind}.pdf'
    doc = html.parse(src)
    expected = f'{DEST}{mid}/'
    logical = len(doc.xpath('//main/section'))
    compiled = HTML(filename=src).render()
    data = compiled.write_pdf(pdf_tags=True,pdf_variant='pdf/ua-1')
    pdf = fitz.open(stream=data,filetype='pdf')
    parser = PdfReader(BytesIO(data))
    errors = []
    if len(pdf) != logical:
        errors.append(f'Expected {logical} physical pages; generated {len(pdf)}')
    if '/StructTreeRoot' not in parser.trailer['/Root']:
        errors.append('Missing tagged PDF structure')
    for i,page in enumerate(pdf):
        urls = {r['uri'] for r in page.get_links() if 'uri' in r}
        if expected not in urls:
            errors.append(f'Page {i+1} missing its canonical lesson link')
        if any(r.get('uri') and not page.rect.contains(r['from']) for r in page.get_links()):
            errors.append(f'Page {i+1} contains an out-of-bounds hyperlink')
        if not scan(page,expected):
            errors.append(f'Page {i+1} QR could not be read at the tested print sizes')
        if not page.get_text().strip():
            errors.append(f'Page {i+1} is blank')
    if not errors:
        target.write_bytes(data)
    return {'module':mid,'kind':kind,'pages':len(pdf),'logical_pages':logical,'sha256':sha256(data).hexdigest(),
            'errors':errors}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--modules',nargs='+',type=int,default=list(range(1,68)))
    parser.add_argument('--jobs',type=int,default=8)
    parser.add_argument('--report',type=Path,required=True)
    args = parser.parse_args()
    jobs = [(i,k) for i in args.modules for k in ('lesson','worksheet','teacher')]
    results=[]
    with ProcessPoolExecutor(max_workers=args.jobs) as executor:
        for result in executor.map(compose,jobs):
            results.append(result)
            if result['errors']:
                print(result,flush=True)
    summary={'pdfs':len(results),'pages':sum(r['pages'] for r in results),
             'failed':sum(bool(r['errors']) for r in results),'profiles':['native','Letter','A4'],
             'physical_print_scan':False,'results':results}
    args.report.write_text(json.dumps(summary,indent=2)+'\n')
    print({k:v for k,v in summary.items() if k!='results'},flush=True)
    return bool(summary['failed'])


if __name__=='__main__':
    raise SystemExit(main())
