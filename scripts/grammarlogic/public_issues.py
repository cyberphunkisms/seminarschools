"""Generate issue workbooks, individual printable pages and their searchable index.

Usage: python public_issues.py <staged-public-grammar-dir> <output-issue-folder>
The input directory contains catalog.json and the registered grammarlogic-qr.png.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
from urllib.parse import urlsplit

import fitz
from reportlab.pdfgen import canvas

import issue_layout as layout
import issue_print as issue_print


def page_record(page, issue, activities, base_url):
    text = page.get_text('text', sort=True)
    urls = list(dict.fromkeys(link['uri'] for link in page.get_links() if link.get('uri')))
    if base_url not in urls:
        raise ValueError(f'Missing project destination on {issue["code"]} page {page.number + 1}')
    if 'Book and publisher sources' in text:
        role = 'sources'
        entries = [url for url in urls if not url.startswith((base_url+'#',)) and url != base_url]
        books = sum(url.startswith(base_url+'books/') for url in entries)
        publishers = len(entries)-books
        if books and publishers:
            title = 'Book lessons and publisher links'
        elif publishers:
            title = 'Publisher links'
        elif books:
            title = 'Book lesson links'
        else:
            title = 'Complete activity list'
        counts = []
        for n, name in [(books, 'book lesson'), (publishers, 'publisher resource')]:
            if n:
                counts.append(f'{n} {name}{"" if n == 1 else "s"}')
        description = ('Links to ' + ' and '.join(counts) + '.') if counts else 'Link to the complete activity list for this topic.'
        ids = []
    elif 'Issue print selection' in text:
        role = 'practice'
        ids = list(dict.fromkeys(
            urlsplit(url).fragment for url in urls
            if url.startswith(base_url+'#') and urlsplit(url).fragment in activities
        ))
        if not ids:
            raise ValueError(f'Worksheet has no linked activities: {issue["code"]} page {page.number+1}')
        titles = list(dict.fromkeys(activities[aid]['title'] for aid in ids))
        title = ' / '.join(titles[:2])
        actions = list(dict.fromkeys(activities[aid]['action'] for aid in ids))
        description = ' • '.join(actions)
    else:
        raise ValueError(f'Unknown page type: {issue["code"]} page {page.number + 1}')
    # Sort by visual line order and collapse only long inter-column gaps.
    fulltext = '\n'.join(re.sub(r'[ \t]+', ' ', line).strip() for line in text.splitlines() if line.strip())
    return dict(number=page.number+1, title=title, role=role, description=description,
                href=f'pages/{issue["code"]}/{page.number+1:03d}.pdf',
                activity_ids=ids, text=fulltext)


def linked(page):
    return sorted(item['uri'] for item in page.get_links() if item.get('uri'))


def split_issue(full, issue, activities, out, stage, index):
    code = issue['code']
    pages = []
    with fitz.open(full) as doc:
        for ix, page in enumerate(doc):
            data = page_record(page, issue, activities, layout.URL)
            target = out / data['href']
            target.parent.mkdir(parents=True, exist_ok=True)
            with fitz.open() as one:
                one.insert_pdf(doc, from_page=ix, to_page=ix, links=True, annots=True)
                one.set_metadata(dict(title=f'The Grammar Logic · {issue["title"]} · {data["title"]}',
                                      author='Seminar Schools', subject=f'{code} · Page {ix+1}'))
                one.set_toc([[1, data['title'], 1]])
                one.save(target, garbage=3, deflate=True, no_new_id=True)
            with fitz.open(target) as check:
                if len(check) != 1 or linked(check[0]) != linked(page):
                    raise ValueError(f'Single-page PDF lost links: {target}')
            pages.append(data)
    return dict(id=code, title=issue['title'], stage=stage['id'], stage_number=index,
                stage_title=stage['title'], href='modules/'+code+'.pdf', pages=pages)


def build_packet(issue, collections, context, target):
    activities, resources, lessons, books = collections
    selected = issue_print.selection(issue, activities)
    sources = issue_print.source_rows(issue, selected, resources, books)
    if not selected and not sources:
        raise ValueError('No publishable activities or sources for '+issue['code'])
    rule, model = issue_print.note(selected, lessons)
    signature = hashlib.sha256(json.dumps(
        [issue['code'], issue['title'], rule, model, selected, sources, context[:2]],
        sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    target.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(target), pagesize=(612, 792), pageCompression=1, invariant=1, lang='en-CA')
    c.setTitle('The Grammar Logic · '+issue['title'])
    c.setAuthor('Seminar Schools')
    c.setSubject('Issue print selection and source appendix · '+issue['code'])
    c.setKeywords('GLPrint-'+signature)
    queue = [(a, issue_print.group(a)) for a in selected]
    number = 1
    while queue:
        if number == 1:
            c.bookmarkPage('practice')
            c.addOutlineEntry('Issue print selection', 'practice')
        issue_print.pupil_page(c, issue, context, number, queue, number == 1, rule, model)
        number += 1
    c.bookmarkPage('sources')
    c.addOutlineEntry('Book and publisher sources', 'sources')
    issue_print.source_pages(c, issue, sources, context, number)
    c.save()


def unique_index(records, key):
    result = {record[key]: record for record in records}
    if len(result) != len(records):
        raise ValueError('Duplicate catalogue identifier in '+key)
    return result


def managed_paths(documents):
    paths = set()
    for document in documents:
        code = document.get('id', '')
        if not re.fullmatch(r'[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+', code):
            continue
        full = f'modules/{code}.pdf'
        if document.get('href') != full:
            continue
        paths.add(full)
        for page in document['pages']:
            number = page.get('number')
            if isinstance(number, int) and number > 0:
                leaf = f'pages/{code}/{number:03d}.pdf'
                if page.get('href') == leaf:
                    paths.add(leaf)
    return paths


def generate(public_grammar, output):
    catalogue = json.loads((public_grammar/'catalog.json').read_text())
    qr = public_grammar/'grammarlogic-qr.png'
    if catalogue['public_route'] != layout.URL:
        raise ValueError('The catalogue and printed Grammar Logic route must agree.')
    layout.authentic_modules(qr)
    stages = catalogue['progression']
    issues = unique_index(catalogue['issues'], 'code')
    codes = [code for stage in stages for code in stage['issues']]
    if len(codes) != len(set(codes)) or set(codes) != set(issues):
        raise ValueError('The progression must place every issue exactly once.')
    if any(not re.fullmatch(r'[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+', code) for code in codes):
        raise ValueError('An issue code is unsuitable as a public worksheet address.')
    activities = unique_index(catalogue['activities'], 'id')
    collections = (activities, unique_index(catalogue['resources'], 'code'),
                   unique_index(catalogue.get('lessons', []), 'code'),
                   unique_index(catalogue['books'], 'path'))
    layout.fonts()
    output.mkdir(exist_ok=True, parents=True)
    previous = output/'pages.json'
    old_paths = managed_paths(json.loads(previous.read_text())['documents']) if previous.is_file() else set()
    documents = []
    with tempfile.TemporaryDirectory(dir=output, prefix='.issue-build-') as work:
        temp = Path(work)
        for index, stage in enumerate(stages, 1):
            context = (index, stage['title'], qr)
            for code in stage['issues']:
                issue = issues[code]
                full = temp/'modules'/(code+'.pdf')
                build_packet(issue, collections, context, full)
                documents.append(split_issue(full, issue, activities, temp, stage, index))
        manifest = temp/'pages.json'
        manifest.write_text(json.dumps({'documents': documents}, indent=2, ensure_ascii=False)+'\n',encoding='utf-8',newline='\n')
        for file in sorted(temp.rglob('*.pdf')):
            destination = output/file.relative_to(temp)
            destination.parent.mkdir(parents=True, exist_ok=True)
            os.replace(file, destination)
        os.replace(manifest, output/'pages.json')
        for stale in sorted(old_paths - managed_paths(documents)):
            (output/stale).unlink(missing_ok=True)
    return len(documents), sum(len(doc['pages']) for doc in documents)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('public_grammar', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    issues, pages = generate(args.public_grammar.resolve(), args.output.resolve())
    print(f'{issues} issue packets, {pages} single-page PDFs.')


if __name__ == '__main__':
    main()
