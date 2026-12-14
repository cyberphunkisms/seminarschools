"""Add Chekhov to the existing student library after the practice-set build."""
from collections import Counter
from hashlib import sha256
from html import escape
from pathlib import Path
import json
import re
import sys

from bs4 import BeautifulSoup
import qrcode

HERE = Path(__file__).resolve().parent
ROOT = 'https://seminarschools.com'
CODE = '292'
NUMBERED = f'/modules/{CODE}/'
SLUG = '/modules/english/short-stories/the-lottery-ticket/'
PDF = 'The-Lottery-Ticket.pdf'
PRACTICE = f'/modules/assets/practice/{CODE}.pdf'
TOPIC = 'Short Stories'
ENGLISH = '/modules/english/'
FILTER = '?topic=Short+Stories#catalogue'
TITLE = 'The Lottery Ticket · Why would Ivan rather wait?'
PRACTICE_TITLE = 'Suspense and point of view'
INTRO = ('Masha owns the ticket. When Ivan starts to spend the prize in his head, '
         'whose money is it?')
SKILLS = [TOPIC, 'Irony and perspective', 'Character and motive', 'Close reading',
          'Perspective', 'Argument and evidence', 'Writing and revision', 'Vocabulary']
WORDS = ' '.join([CODE, TITLE, INTRO, PRACTICE_TITLE, *SKILLS, 'English short story short fiction '
                   'Anton Chekhov Tchekhov Constance Garnett annotation annotated '
                   'narrator Russian dialogue close reading seminar irony'])
COMPARE = {
    '44': 'What can Louise and Ivan imagine doing alone? Which details could a witness report?',
    '51': 'What can the narrator tell us about a private thought that another character could only guess?'
}
RELEASE = 'seminar-schools-chekhov-2026-12-14'


def parse(text):
    return BeautifulSoup(text, 'html.parser')


def digest(data):
    return sha256(data).hexdigest()


def dump(obj):
    return (json.dumps(obj, ensure_ascii=False, indent=2) + '\n').encode()


def row():
    return dict(kind='Lesson', title='Anton Chekhov · ' + TITLE, url=NUMBERED,
                info=INTRO, words=WORDS, related=[], subject='english', track='',
                code=CODE, skills=SKILLS, flagged=False, series=TOPIC,
                practice=PRACTICE_TITLE, practice_pdf=PRACTICE,
                related_lessons=[f'/modules/{x}/' for x in COMPARE])


def lesson_card():
    return parse(f"""<li id="module-{CODE}" data-code="{CODE}" data-kind="numbered"
        data-lesson-entry="{CODE}" data-study-entry="{CODE}" data-subject="english"
        data-shelf="{TOPIC}" data-track="" data-skills="{escape('|'.join(SKILLS))}"
        data-words="{escape(WORDS)}">
        <article class="study-card">
        <p class="study-meta"><span class="study-code">{CODE}</span> · Anton Chekhov<span data-state-name=""></span></p>
        <h3 class="study-card-title"><a href="{NUMBERED}">{escape(TITLE)}</a></h3>
        <p class="practice-topic">{PRACTICE_TITLE}</p><p>{escape(INTRO)}</p>
        <p class="study-meta">About 60 min · Close reading</p>
        <p class="study-matches" data-study-match="" hidden=""></p>
        <div class="study-downloads"><a href="{SLUG}{PDF}" class="practice-pdf"
        aria-label="The Lottery Ticket, annotated PDF">Annotated PDF</a></div>
        </article></li>""").li


def add_source(soup):
    shelf = soup.select_one('.ss-shelf #fiction')
    assert shelf and not shelf.find('a', href=NUMBERED)
    shelf.ul.insert(0, parse(f'<li><a href="{NUMBERED}">Anton Chekhov · {escape(TITLE)}</a></li>'))
    shelf.select_one('summary span').string = str(len(shelf.select('li a')))


def add_topic(soup, url, lessons):
    region = soup.select_one('[data-study-results]')
    form = soup.select_one('form[data-study-filter]')
    options = form.select_one('[name=topic]')
    assert not options.find('option', value=TOPIC)
    options.insert(1, parse(f'<option value="{TOPIC}">{TOPIC}</option>'))
    soup.select_one('.topic-list .topic-links').insert(0, parse(
        f'<a data-topic-name="{TOPIC}" href="{url}{FILTER}">{TOPIC}</a>'))

    # Keep each work in the catalogue once. All original skills still work as filters.
    group = parse(f'''<section class="study-group" id="short-stories" data-study-group="">
        <h3>{TOPIC} <span class="study-count" data-study-count=""></span></h3>
        <ul class="study-grid"></ul></section>''').section
    group.ul.append(lesson_card())
    for code in COMPARE:
        card = region.select_one(f'li[data-code="{code}"]')
        assert card['data-subject'] == 'english'
        card['data-words'] += ' ' + TOPIC
        card['data-skills'] += '|' + TOPIC
        group.ul.append(card.extract())
    region.select_one('section[data-study-group]').insert_before(group)
    for section in region.select('[data-study-group]'):
        n = len(section.select('li[data-study-entry]'))
        assert n
        section.select_one('[data-study-count]').string = f'{n} lesson' + ('s' if n != 1 else '')
    hub = url == '/modules/'
    expected = [k for k, data in lessons.items() if hub or data['subject'] == 'english']
    assert Counter(x['data-code'] for x in region.select('[data-study-entry]')) == Counter(expected)
    if hub:
        counts = Counter(x['subject'] for x in lessons.values())
        n = sum(k.isdigit() for k in lessons)
        soup.select_one('.study-lead').string = (
            f'{len(lessons)} lessons across {len(counts)} subjects. Browse {n} numbered lessons '
            f'and {len(lessons)-n} geography workbooks.')
        card = soup.select_one(f'#subjects h3 a[href="{ENGLISH}"]').find_parent('li')
        card.select_one('.study-meta').string = f'{counts["english"]} lessons'
        card.p.append(parse(f' <a href="{ENGLISH}{FILTER}" style="position:relative;z-index:1;display:inline-block">{TOPIC}</a>'))


def crosslink(soup, code):
    trail = soup.select_one('#related-practice')
    assert trail and not trail.find('a', href=NUMBERED)
    trail.select_one('nav.topic-links').append(parse(f'<a href="{ENGLISH}{FILTER}">{TOPIC}</a>'))
    trail.ul.insert(0, parse(f'<li><a href="{NUMBERED}">Lesson {CODE} · The Lottery Ticket</a>'
                             f'<span>{escape(COMPARE[code])}</span></li>'))


def publish(site):
    def at(url):
        return site / url.lstrip('/') / 'index.html'

    meta_path = site / 'site-release.json'
    meta = json.loads(meta_path.read_bytes())
    modules = meta['learning_modules']
    idx = site / 'js/teaching-index.json'
    index = json.loads(idx.read_bytes())
    lessons = {r['code']: r for r in index if r['kind'] == 'Lesson'}
    repeat = meta['release_id'] == RELEASE
    if repeat:
        assert lessons[CODE]['url'] == NUMBERED
    else:
        assert CODE not in lessons and all(r['url'] not in (NUMBERED, SLUG) for r in index)
        assert not any(at(u).exists() for u in (NUMBERED, SLUG))
        assert len(lessons) == modules['practice_lessons']
        index.append(row())
        lessons[CODE] = index[-1]
        for code in COMPARE:
            lessons[code]['words'] += ' ' + TOPIC
            lessons[code]['skills'].append(TOPIC)
            lessons[code]['related_lessons'].append(NUMBERED)
        meta.update(predecessor_release_id=meta['release_id'], release_id=RELEASE,
                    note='Added The Lottery Ticket and grouped English short stories by Chekhov, Chopin and Poe.')
        modules['practice_exercises'] += 6
        modules['lessons_with_external_worksheets'] += 1
        modules['external_worksheets'] += 1

    touched = set()

    def emit(dest, body):
        touched.add(dest.relative_to(site).as_posix())
        raw = body if isinstance(body, bytes) else str(body).encode()
        if not dest.exists() or dest.read_bytes() != raw:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(raw)

    lesson = (HERE / 'lesson.html').read_bytes()
    check = parse(lesson.decode())
    assert check.select_one('#workshop[data-code="292"]')
    assert check.select_one('[data-mark-lesson]') and check.select_one('[data-written]')
    assert all(check.select_one(f'a[href^="/modules/{k}/"]') for k in COMPARE)
    assert len(check.select('#story p[data-p]')) == 52
    assert len(check.select('button[data-gloss]')) == 40
    assert len(check.select('#practice-set .lesson-step')) == 6
    assert len(check.select('#quiz fieldset')) == 10
    assert len(check.select('#bank li')) == 24
    assert check.select_one('a[href*="the_lottery_ticket_questions.pdf"]')
    pdf = (HERE / PDF).read_bytes()
    assert pdf.startswith(b'%PDF-')
    def surface(path):
        return (lesson.replace(b'data-geometry-key="/modules/292/"',
                               f'data-geometry-key="{path}"'.encode())
                .replace(digest(NUMBERED.encode())[:16].encode(), digest(path.encode())[:16].encode()))

    for url in (NUMBERED, SLUG):
        emit(at(url), surface(url))
    for name in ('reading.css', 'reading.js'):
        emit(at(SLUG).parent / name, (HERE / name).read_bytes())
    emit(at(SLUG).parent / PDF, pdf)
    emit(site / PRACTICE.lstrip('/'), pdf)
    qr = site / f'modules/assets/qr/module-{CODE}.png'
    if not repeat:
        qr.parent.mkdir(exist_ok=True, parents=True)
        qrcode.make(ROOT+NUMBERED, box_size=6, border=4).save(qr)
    touched.add(qr.relative_to(site).as_posix())

    if not repeat:
        emit(idx, dump(index))
        search = at('/search/')
        text, n = re.subn('/js/teaching-index.json[?]v=[a-f0-9]+',
                          '/js/teaching-index.json?v=' + digest(idx.read_bytes())[:12], search.read_text())
        assert n == 1
        emit(search, text)
        sitemap = site / 'sitemap.xml'
        xml = sitemap.read_text()
        assert ROOT + NUMBERED not in xml and xml.count('</urlset>') == 1
        emit(sitemap, xml.replace('</urlset>', f'  <url><loc>{ROOT}{NUMBERED}</loc></url>\n</urlset>'))
        for url in ('/modules/', ENGLISH, '/teaching/'):
            soup = parse(at(url).read_text())
            add_source(soup)
            if url != '/teaching/':
                add_topic(soup, url, lessons)
            if url != ENGLISH:
                assert Counter(a['href'] for a in soup.select('.ss-shelf a')) == Counter(r['url'] for r in lessons.values())
            emit(at(url), soup)

    # As in the preceding release, verify both lesson routes and all practice files.
    pages = {}
    copies = Counter()
    for f in (site / 'modules').rglob('index.html'):
        raw = f.read_bytes()
        if b'id="workshop"' not in raw:
            continue
        owner = re.search(rb'<[^>]*\bid="workshop"[^>]*>', raw)[0]
        code = re.search(rb'data-code="([^"]+)"', owner)[1].decode()
        copies[code] += 1
        if code in COMPARE and not repeat:
            soup = parse(raw.decode())
            crosslink(soup, code)
            emit(f, soup)
            raw = f.read_bytes()
        pages['/' + f.parent.relative_to(site).as_posix() + '/'] = digest(raw)
    assert copies == Counter({k: 2 for k in lessons})
    assert all(r['url'] in pages for r in lessons.values())
    assert pages[NUMBERED] == digest(lesson) and pages[SLUG] == digest(surface(SLUG))
    pdfs = {k: digest((site / r['practice_pdf'].lstrip('/')).read_bytes()) for k,r in lessons.items()}
    modules.update(practice_lessons=len(lessons), practice_routes=len(pages),
                   numbered_student_lessons=sum(k.isdigit() for k in lessons),
                   english_lessons=sum(r['subject'] == 'english' for r in lessons.values()),
                   short_story_lessons=sum(TOPIC in r['skills'] for r in lessons.values()),
                   practice_pdf_count=len(pdfs),
                   practice_pdfs_sha256=digest(dump(dict(sorted(pdfs.items())))),
                   lesson_pages_sha256=digest(dump(dict(sorted(pages.items())))))
    for key in sorted(touched):
        meta['asset_digests'][key] = digest((site/key).read_bytes())
    emit(meta_path, dump(meta))
    print('Verified', len(lessons), 'lessons,', len(pages), 'routes,', len(pdfs), 'practice PDFs and',
          modules['short_story_lessons'], 'short stories.')


if __name__ == '__main__':
    publish(Path(sys.argv[1]).resolve())
