"""Verify module inventory, question support, staged reveals and local assets."""

from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path
from runpy import run_path
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile

import fitz
from lxml import html


ROOT = Path(__file__).resolve().parents[1]
MODULES = ROOT / 'private-modules'
PDF_KINDS = ['lesson', 'worksheet', 'teacher']


def page(module, filename='index.html'):
    return html.parse(MODULES / str(module) / filename)


def local_assets(doc, folder):
    for node in doc.xpath('//script[@src]|//link[@href]|//img[@src]|//a[@href]'):
        target = urlsplit(node.get('src') or node.get('href'))
        if target.path and not (target.scheme or target.netloc or target.path.startswith('/')):
            assert (folder / unquote(target.path)).exists(), (folder.name, node.tag, target.path)


def inspect_support(doc, teacher, items, module):
    expected = len(items)
    supports = doc.xpath('//*[@data-question]')
    assert len(supports) == expected, (module, len(supports), expected)
    for support in supports:
        assert len(support.xpath('./details[summary="Hint" and p]')) == 1, (module, 'hint')
        assert len(support.xpath('./details[summary="Check your answer"]/ul/li')) >= 2, (module, 'check')
        assert not support.xpath('./details[@open]'), (module, 'premature hint')
    total_links = sum(len(item['alignments']) for item in items.values())
    for current in [doc] if module == 1 else [doc, teacher]:
        rationale = current.xpath('//details[contains(@class, "question-rationale")]')
        assert len(rationale) == 1 and rationale[0].get('open') is None, (module, 'rationale')
        assert len(rationale[0].xpath('./ul/li')) == expected, (module, 'rationale items')
        assert len(rationale[0].xpath('./ul/li/ul/li/a')) == total_links, (module, 'mapped sources')
    return total_links


def inspect_pdf(path, module, require_tagging):
    with fitz.open(path) as doc:
        if require_tagging:
            assert doc.xref_get_key(doc.pdf_catalog(), 'MarkInfo/Marked')[1] == 'true', path
        for page in doc:
            assert f'https://seminarschools.com/modules/{module}/' in [
                link.get('uri') for link in page.get_links()
            ], (path, page.number, 'website link')
            assert len(page.get_text().strip()) > 61, (path, page.number, 'empty page')
        if module == 37 and path.name != 'teacher.pdf':
            text = ' '.join(doc[0].get_text().casefold().split())
            assert 'ketchup' not in text and 'pass the heinz' in text, (path, 'spoiler on first page')
            assert 'ketchup' in doc[1].get_text().casefold(), (path, 'missing staged cue')
        return len(doc)


def check_release(original):
    canonical_records = run_path(str(ROOT / 'scripts' / 'make-eng4u-coverage.py'))['canonical_records']
    records = canonical_records()
    expected_numbers = list(range(1, max(map(int, records)) + 1))
    catalogue = html.parse(MODULES / 'index.html')
    number_ids = [int(node.get('data-module-id')) for node in catalogue.xpath('//li[@data-module-id]')]
    assert number_ids == expected_numbers
    assert not catalogue.xpath('//a[contains(@href, "/teacher.")]')
    local_assets(catalogue, MODULES)
    file_names, file_pages, fallback = [], 0, []
    mappings = 0
    for module in expected_numbers:
        doc, teacher = page(module), page(module, 'teacher.html')
        folder = MODULES / str(module)
        assert {path.stem for path in folder.glob('*.pdf')} == set(PDF_KINDS), module
        for current in [doc, teacher]:
            local_assets(current, folder)
        mappings += inspect_support(doc, teacher, records[str(module)], module)
        if doc.xpath('//*[@data-reading-fallback]'):
            fallback.append(module)
        for kind in PDF_KINDS:
            path = folder / f'{kind}.pdf'
            file_names.append(path.relative_to(ROOT).as_posix())
            file_pages += inspect_pdf(path, module, module != 1 or kind == 'worksheet')
        if module == 37:
            assert not doc.xpath('//textarea[@id="q1"]/ancestor::details')
            assert doc.xpath('//*[@id="after-first-ad-judgment"]//textarea[@id="q3"]')
        if module >= 44:
            assert len(doc.xpath('//details[@class="disclosure pilot-reveal"]//textarea[@data-note]')) == 2
            assert doc.xpath('//*[@data-compare-note="q3"]')
            assert doc.xpath('//textarea[@id="q1"]') and not doc.xpath('//textarea[@id="q1"]/ancestor::details')
            assert {e.get('data-export') for e in doc.xpath('//*[@data-export]')} == {'pdf', 'word', 'copy'}
    result = {
        'modules': len(expected_numbers),
        'learner_items': sum(map(len, records.values())),
        'question_mappings': mappings,
        'pdfs': len(file_names),
        'pdf_pages': file_pages,
        'new_or_revised_reading_modules': fallback,
        'local_html_assets_checked': True,
    }
    if original:
        with ZipFile(original) as predecessor:
            manifest = json.loads(predecessor.read('CONTENT_SHA256.json'))
            unchanged = [name for name in file_names if name in manifest
                         and sha256((ROOT / name).read_bytes()).hexdigest() == manifest[name]]
            result['predecessor_zip_sha256'] = sha256(original.read_bytes()).hexdigest()
            result['byte_identical_prior_module_pdfs'] = unchanged
    return result


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--original', type=Path)
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    result = check_release(args.original)
    rendered = json.dumps(result, indent=2) + '\n'
    if args.report:
        args.report.write_text(rendered)
    print(rendered, end='')
