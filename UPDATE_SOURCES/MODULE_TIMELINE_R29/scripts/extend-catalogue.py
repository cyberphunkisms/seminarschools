"""Render expansion entries and QR artwork from the editable lesson records."""

import json
from html import escape
from pathlib import Path

from pdf_qr import qr_png


ROOT = Path(__file__).resolve().parents[1]
MODULES = ROOT / 'private-modules'
START = '      <!-- Catalogue expansion -->'
END = '      <!-- End catalogue expansion -->'
LIST_CLOSE = '    </ul>\n    <details class="catalogue-browse"'


def card(record):
    number = int(record['id'])
    work = escape(record['work'])
    title = escape(record['title'])
    description = escape(record['description'])
    meta = record['catalogue']
    courses = escape('|'.join(meta['courses']))
    skills = escape('|'.join(meta['skills']))
    sequences = escape(json.dumps(meta['sequences']), quote=True)
    short_courses = escape(' · '.join(meta['courses'][:2]))
    return f'''      <li class="module-card" data-module-id="{number}"
          data-works="{work}" data-courses="{courses}"
          data-skills="{skills}" data-sequences="{sequences}">
        <p class="module-info">Module {number} · {short_courses}</p>
        <h2><cite>{work}</cite> · {title}</h2>
        <p>{description}</p>
        <a class="module-start" href="{number}/">Start the lesson</a>
        <ul class="module-links">
          <li><a href="{number}/lesson.pdf" download>Download full lesson</a></li>
        </ul>
      </li>'''


def main():
    records = json.loads((ROOT / 'Catalogue_Expansion_Lessons.json').read_text())
    numbers = [record['id'] for record in records]
    if len(set(numbers)) != len(numbers) or numbers != sorted(numbers) or any(n < 22 for n in numbers):
        raise ValueError('Expansion records must have distinct ascending route numbers after 21.')

    entries = '\n'.join(card(record) for record in records)
    block = f'{START}\n{entries}\n{END}\n'
    index = MODULES / 'index.html'
    html = index.read_text()
    if START in html:
        before, after = html.split(START, maxsplit=1)
        _, remainder = after.split(END + '\n', maxsplit=1)
        html = before + block + remainder
    else:
        if html.count(LIST_CLOSE) != 1:
            raise ValueError('Could not identify the end of the catalogue.')
        html = html.replace(LIST_CLOSE, block + LIST_CLOSE)
    index.write_text(html)

    for number in numbers:
        target = MODULES / 'assets' / 'qr' / f'module-{number}.png'
        target.write_bytes(qr_png(f'https://seminarschools.com/modules/{number}/'))


if __name__ == '__main__':
    main()
