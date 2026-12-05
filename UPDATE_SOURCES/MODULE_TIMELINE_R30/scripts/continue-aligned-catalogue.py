"""Add reviewed item support and build new independent lessons from JSON inputs."""

from argparse import ArgumentParser
from html import escape
import json
from pathlib import Path
from shutil import copyfile
from runpy import run_path
from types import SimpleNamespace
from urllib.parse import urlsplit

from lxml import html
import qrcode


ROOT = Path(__file__).resolve().parents[1]
MODULES = ROOT / 'private-modules'
INPUTS = ROOT / 'ALIGNED_PILOTS' / 'continuation'
shared = run_path(str(ROOT / 'scripts' / 'build-aligned-pilots.py'))
original = run_path(str(ROOT / 'scripts' / 'build-lessons.py'))
printer = run_path(str(ROOT / 'scripts' / 'print-aligned-pilots.py'))
h, support, rationale, paragraph = (shared[k] for k in ('h', 'support', 'rationale', 'paragraph'))
FIELDS = ('q1', 'q2', 'q3', 'q4', 'q5', 'response')


def load(path):
    return json.loads(path.read_text())


def require_https(url):
    parts = urlsplit(url)
    if parts.scheme != 'https' or not parts.hostname:
        raise ValueError(f'Expected an HTTPS source URL, got {url!r}')
    return url


def sources_for(question, catalogue):
    if not question.get('hint', '').strip() or len(question.get('successCriteria', [])) < 2:
        raise ValueError(f'Missing support: {question!r}')
    result = []
    for placement in question['citations']:
        source = catalogue[placement['source']]
        result.append({
            'framework': source['framework'],
            'identifier': source['code'],
            'title': source['title'],
            'locator': source['locator'],
            'url': require_https(source['url']),
            'kind': placement['fit'],
            'rationale': placement['rationale'],
        })
    if not result or any(not row['rationale'].strip() or not row['locator'].strip() for row in result):
        raise ValueError(f'Missing evidence mapping for {question!r}')
    return result


def field_title(name):
    return 'Final paragraph' if name == 'response' else f'Question {name[1:]}'


def register_fields(module_id, fields, named_sources):
    if set(fields) != set(FIELDS):
        raise ValueError(f'Module {module_id}: {sorted(fields)}')
    return {key: {'module': module_id, 'field': key, **fields[key],
                  'alignments': sources_for(fields[key], named_sources)}
            for key in FIELDS}


def append_alignment(path, items, student, fallback=None):
    doc = html.document_fromstring(path.read_bytes())
    existing = doc.xpath('//link[@href="../assets/question-support.css"]')
    if not existing:
        doc.find('head').append(html.fragment_fromstring('<link rel="stylesheet" href="../assets/question-support.css">'))
    old = doc.xpath('//*[@data-question or contains(concat(" ", normalize-space(@class), " "), " question-rationale ")]')
    for element in old:
        element.getparent().remove(element)
    if student:
        fields = doc.xpath('//textarea[@data-note]')
        if [field.get('id') for field in fields] != list(FIELDS):
            raise ValueError(f'{path}: learner fields changed')
        for control in fields:
            field = control.get('id')
            item = items[field]
            control.addnext(html.fragment_fromstring(support(item, field_title(field))))
        if fallback:
            watch = doc.xpath('//*[@aria-labelledby="watch-heading"]')[0]
            if not watch.xpath('//*[@data-reading-fallback]'):
                watch.append(html.fragment_fromstring(
                    '<details class="disclosure" data-reading-fallback><summary>Read the scene</summary>'
                    + paragraph(fallback['text']) + links([{'label': fallback['sourceLabel'], 'url': fallback['sourceUrl']}]) + '</details>'))
    main = doc.xpath('//main')[0]
    main.append(html.fragment_fromstring(rationale((field_title(key), item['alignments'])
                                                   for key, item in items.items())))
    path.write_bytes(html.tostring(doc, encoding='utf-8', doctype='<!doctype html>', pretty_print=False) + b'\n')


def apply_existing(fallbacks):
    seen = {}
    for path in sorted(INPUTS.glob('alignment-*.json')):
        bundle = load(path)
        for key, fields in bundle['modules'].items():
            module_id = int(key)
            if module_id in seen or not 2 <= module_id <= 42:
                raise ValueError(f'Duplicate or unexpected module: {module_id}')
            items = register_fields(module_id, fields, bundle['sources'])
            for filename, student in [('index.html', True), ('teacher.html', False)]:
                append_alignment(MODULES / key / filename, items, student, fallbacks.get(key))
            seen[module_id] = items
    return seen


def links(rows, data=False):
    if not rows:
        return ''
    attributes = ' data-source-link' if data else ''
    return '<ul>' + ''.join(f'<li><a href="{h(require_https(row["url"]))}"{attributes}>{h(row["label"])}</a></li>'
                           for row in rows) + '</ul>'


def learner_field(q, rows):
    ident = q['field']
    return (f'<label for="{ident}">{h(field_title(ident))}. {h(q["prompt"])}</label>'
            f'<textarea id="{ident}" name="{ident}" rows="{rows}" data-note></textarea>'
            + support(q, field_title(ident)))


def artwork(data, print_version=False):
    image = data.get('image')
    if not image or not image.get('file'):
        return ''
    path = MODULES / str(data['id']) / 'portrait.jpg'
    src = printer['data_url'](path, image['mime']) if print_version else path.name
    return f'<figure><img src="{h(src)}" alt="{h(image["alt"])}" style="max-width:100%;height:auto"></figure>'


def new_student(data, items):
    info = SimpleNamespace(**data)
    before = ''.join(learner_field(items[key], 3) for key in FIELDS[:3])
    after = ''.join(learner_field(items[key], 4) for key in FIELDS[3:5])
    earlier = ''.join(f'<dt hidden>{h(field_title(key))}</dt><dd data-note-for="{key}" hidden></dd>'
                      for key in FIELDS[:5])
    primary = [data['primarySource']] if data.get('primarySource') and not data.get('primarySourceAfterReveal') else []
    reveal_sources = ([data['primarySource']] if data.get('primarySourceAfterReveal') else []) + data.get('revealSources', [])
    content = f"""{original['heading'](info, False)}
    <section aria-labelledby="watch-heading">
      <h2 id="watch-heading">Start here</h2>
      {paragraph(data['opening'])}{artwork(data)}{paragraph(data['beforeText'])}{links(primary, True)}
    </section>
    <section class="work-panel" aria-label="Questions 1 to 3">{before}</section>
    <details class="disclosure pilot-reveal">
      <summary>Open after Question 3</summary>
      <h2>{h(data['revealTitle'])}</h2>
      {paragraph(data['revealText'])}{paragraph(data['image']['credit']) if data.get('image', {}).get('credit') else ''}{links(reveal_sources, True)}
      <p><strong>Your first judgment</strong></p>
      <p data-compare-note="q3" class="comparison-note">Your answer to Question 3 will appear here.</p>
      <div class="work-panel">{after}</div>
    </details>
    <section class="work-panel" id="write" aria-labelledby="write-heading">
      <h2 id="write-heading">Final paragraph</h2>
      <details class="disclosure" data-pilot-note-preview hidden><summary>Read your earlier notes</summary><dl>{earlier}</dl></details>
      {learner_field(items['response'], 8)}
      <p id="sentence-count" aria-live="polite">Minimum 6 complete sentences.</p>
    </section>
    <section id="notes" class="work-panel" aria-labelledby="notes-heading">
      <h2 id="notes-heading">Your notes</h2>
      <p id="save-indicator" aria-live="polite">Notes stay in this browser. Download a copy to keep.</p>
      <div class="section-actions">
        <button type="button" class="button primary" data-export="pdf" disabled>Download notes PDF</button>
        <button type="button" class="button" data-export="word" disabled>Download notes Word</button>
        <button type="button" class="button" data-export="copy" disabled>Copy for Google Docs</button>
      </div>
      <p id="export-status" role="status"></p>
      <div id="copy-fallback" hidden><label for="copy-text">Copy your notes</label><textarea id="copy-text" rows="6" readonly></textarea></div>
      <div class="section-actions"><a href="lesson.pdf" download>Student lesson PDF</a><a href="worksheet.pdf" download>Blank worksheet PDF</a></div>
      <details class="disclosure" id="clear-notes"><summary>Start fresh</summary><p>Save a copy before clearing this lesson’s answers from this browser.</p><button id="confirm-clear" type="button" class="button">Clear this lesson’s answers</button></details>
    </section>
    {rationale((field_title(key), item['alignments']) for key, item in items.items())}"""
    return original['page'](info, False, content)


def new_teacher(data, items):
    info = SimpleNamespace(**data)
    all_sources = ([data['primarySource']] if data.get('primarySource') else []) + data.get('revealSources', []) + data.get('teacherSources', [])
    list_items = ''.join(f'<li><strong>{h(field_title(key))}.</strong> {h(item["prompt"])}</li>' for key, item in items.items())
    content = f"""{original['heading'](info, True)}
    <section class="work-panel"><h2>Using the lesson</h2>{paragraph(data['teacherNote'])}
    <p><a href="teacher.pdf" download>Print the teacher guide</a></p>
    <ol>{list_items}</ol>{links(all_sources)}</section>
    {rationale((field_title(key), item['alignments']) for key, item in items.items())}"""
    return original['page'](info, True, content)


def save_page(path, rendered):
    style = '  <link rel="stylesheet" href="../pilot.css">'
    if rendered.count(style) != 1:
        raise ValueError('The module page template changed its stylesheet marker')
    path.write_text(rendered.replace(style, style + '\n  <link rel="stylesheet" href="../assets/question-support.css">'))


def write_print(data, items):
    def prompt(key, blank=False):
        q = items[key]
        heading = f'<h3>{h(field_title(key))}</h3>' if key != 'response' else ''
        return (f'<div class="question">{heading}<p>{h(q["prompt"])}</p>'
                + (printer['answer_lines'](7 if key == 'response' else 3) if blank else '') + '</div>')

    def check(key):
        q = items[key]
        return (f'<div class="question"><h3>{h(field_title(key))}</h3><p><strong>Hint.</strong> {h(q["hint"])}</p><ul>'
                + ''.join(f'<li>{h(rule)}</li>' for rule in q['successCriteria']) + '</ul></div>')

    def sources(key):
        return (f'<div class="source-record"><h3>{h(field_title(key))}</h3><ul class="sources">'
                + ''.join(f'<li><a href="{h(s["url"])}">{h(s["framework"])} · {h(s["identifier"])}</a>. '
                          f'{h(s["locator"])}. {h(s["kind"])}. {h(s["rationale"])}</li>' for s in items[key]['alignments'])
                + '</ul></div>')

    primary = [data['primarySource']] if data.get('primarySource') and not data.get('primarySourceAfterReveal') else []
    context_sources = ([data['primarySource']] if data.get('primarySourceAfterReveal') else []) + data.get('revealSources', [])
    opening = paragraph(data['opening']) + paragraph(data['beforeText']) + links(primary)
    reveal = paragraph(data['revealText']) + links(context_sources) + '<p>Return to your Question 3 answer before continuing.</p>'
    break_note = '<p>Turn the page after answering Questions 1 to 3.</p>'
    out = printer['output']
    label = data['title']
    for filename, format_label in [('lesson', 'Student lesson'), ('worksheet', 'Blank worksheet')]:
        writing = filename == 'worksheet'
        pages = [
            (label, opening + ''.join(prompt(key, writing) for key in FIELDS[:3]) + break_note),
            (data['revealTitle'], reveal + ''.join(prompt(key, writing) for key in FIELDS[3:5])),
            ('Final paragraph', prompt('response', writing)),
        ]
        if artwork(data, True):
            pages.insert(0, (label, paragraph(data['opening']) + artwork(data, True)))
            pages[1] = ('Your first reading', paragraph(data['beforeText'])
                        + ''.join(prompt(key, writing) for key in FIELDS[:3]) + break_note)
        elif writing and data['id'] in (44, 51):
            pages[0:1] = [(label, opening), ('Questions 1 to 3', ''.join(prompt(key, writing)
                                                                          for key in FIELDS[:3]) + break_note)]
        if not writing:
            pages += [('Hints and criteria', ''.join(check(key) for key in FIELDS[:3])),
                      ('Hints and criteria continued', ''.join(check(key) for key in FIELDS[3:]))]
        out(filename, data['id'], label, format_label, pages)
    teacher_open = paragraph(data['teacherNote']) + links(primary + context_sources + data.get('teacherSources', []))
    out('teacher', data['id'], f'{label} teacher guide', 'Teacher guide',
        [(label, teacher_open), ('Questions 1 to 3', ''.join(sources(key) for key in FIELDS[:3])),
         ('Questions 4 and 5 and final paragraph', ''.join(sources(key) for key in FIELDS[3:]))])


def add_new():
    catalogue_file = MODULES / 'index.html'
    catalogue = html.document_fromstring(catalogue_file.read_bytes())
    items = catalogue.xpath('//*[@id="catalogue-list"]')[0]
    seen = {}
    for path in sorted(INPUTS.glob('new-*.json')):
        bundle = load(path)
        for data in bundle['lessons']:
            module_id = int(data['id'])
            if module_id < 44 or module_id in seen:
                raise ValueError(f'Unexpected module {module_id}')
            fields = {question['id']: question for question in data['questions']}
            alignment = register_fields(module_id, fields, bundle['sources'])
            directory = MODULES / str(module_id)
            directory.mkdir(exist_ok=True)
            if data.get('image', {}).get('file'):
                copyfile(INPUTS / Path(data['image']['file']).name, directory / 'portrait.jpg')
            qr = qrcode.QRCode(box_size=9, border=4)
            qr.add_data(f'https://seminarschools.com/modules/{module_id}/')
            qr.make(fit=True)
            qr.make_image(fill_color='black', back_color='white').save(MODULES / 'assets' / 'qr' / f'module-{module_id}.png')
            save_page(directory / 'index.html', new_student(data, alignment))
            save_page(directory / 'teacher.html', new_teacher(data, alignment))
            write_print(data, alignment)
            for previous in items.xpath(f'./li[@data-module-id="{module_id}"]'):
                items.remove(previous)
            tags = h('|'.join(data['searchTags']))
            courses = h('|'.join(data.get('courses', ['ENG4U'])))
            items.append(html.fragment_fromstring(
                f'<li class="module-card" data-module-id="{module_id}" data-works="{h(data["work"])}" data-courses="{courses}" '
                f'data-skills="{tags}" data-sequences="{{}}"><h2>{h(data["title"])}</h2><p>{h(data["description"])}</p>'
                f'<a class="module-start" href="{module_id}/">Start the lesson</a>'
                f'<ul class="module-links"><li><a href="{module_id}/lesson.pdf" download>Download full lesson</a></li></ul></li>'))
            seen[module_id] = alignment
    if seen:
        catalogue_file.write_bytes(html.tostring(catalogue, encoding='utf-8', doctype='<!doctype html>') + b'\n')
    return seen


def main():
    args = ArgumentParser(description=__doc__)
    args.add_argument('--existing-only', action='store_true')
    args.add_argument('--new-only', action='store_true')
    options = args.parse_args()
    if options.existing_only and options.new_only:
        args.error('Choose at most one scope.')
    fallback_path = INPUTS / 'scene-fallbacks.json'
    fallbacks = load(fallback_path) if fallback_path.exists() else {}
    existing = apply_existing(fallbacks) if not options.new_only else {}
    new = add_new() if not options.existing_only else {}
    result = ROOT / 'RESEARCH' / 'course-coverage' / 'alignment-evidence.json'
    result.parent.mkdir(parents=True, exist_ok=True)
    combined = {**(load(result) if result.exists() else {}), **{str(k): v for k, v in (existing | new).items()}}
    result.write_text(json.dumps(combined, ensure_ascii=False, indent=2) + '\n')
    print(f'Aligned {len(existing)} existing modules and built {len(new)} new modules. Evidence records: {len(combined)}.')


if __name__ == '__main__':
    main()
