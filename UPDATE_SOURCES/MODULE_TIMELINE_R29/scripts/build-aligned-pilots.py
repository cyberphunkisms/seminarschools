from html import escape
from json import loads
from pathlib import Path
import re
from shutil import copyfile

from PIL import Image
import qrcode

ROOT = Path(__file__).resolve().parent.parent
MODULES = ROOT / 'private-modules'
INPUTS = ROOT / 'ALIGNED_PILOTS'


def h(value):
    return escape(str(value), quote=True)


def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f'Expected one exact match: {old[:140]}')
    return text.replace(old, new, 1)


def support(q, number):
    checks = ''.join(f'<li>{h(item)}</li>' for item in q['successCriteria'])
    return (f'<div class="question-support" data-question="{h(number)}">'
            f'<details><summary>Hint</summary><p>{h(q["hint"])}</p></details>'
            f'<details><summary>Check your answer</summary><ul>{checks}</ul></details></div>')


def rationale(questions):
    rows = []
    for number, sources in questions:
        entries = []
        for item in sources:
            label = ' · '.join(filter(None, (item.get('framework'), item.get('identifier'), item.get('title'))))
            locator = f' ({h(item["locator"])})' if item.get('locator') else ''
            kind = f' <small>{h(item["kind"])}</small>' if item.get('kind') else ''
            entries.append(f'<li><a href="{h(item["url"])}">{h(label)}</a>{locator}{kind}. {h(item["rationale"])}</li>')
        rows.append(f'<li><strong>{h(number)}</strong><ul>{"".join(entries)}</ul></li>')
    return (f'<details class="question-rationale"><summary>Why these questions?</summary>'
            f'<ul>{"".join(rows)}</ul></details>')


def ran_cards(questions, sources):
    for q in questions:
        citations = []
        for c in q['citations']:
            s = sources[c['source']]
            citations.append({**s, 'identifier': s.get('code'), 'kind': c.get('fit'), 'rationale': c['rationale']})
        yield f'Question {q["number"]}' if str(q['number'])[0].isdigit() else q['prompt'], citations


def ran():
    data = loads((INPUTS / 'ran-alignment.json').read_text())
    path = MODULES / '1/index.html'
    page = path.read_text()
    page = once(page, '<link rel="stylesheet" href="styles.css">',
                '<link rel="stylesheet" href="styles.css">\n  <link rel="stylesheet" href="../assets/question-support.css">')
    page = once(page, 'Pause around 0:58 when the blue prince takes the bundle. Predict what he’ll do, then resume and stop at 1:04.',
                'Watch until the blue prince takes the bundle at about 0:58. You can make a prediction or go straight to what happens next.')
    page = once(page, 'data-start="0" data-end="64"><span class="play-symbol" aria-hidden="true"></span>Play the scene</button>\n                <span class="clip-time">1:04</span>',
                'data-start="0" data-end="58"><span class="play-symbol" aria-hidden="true"></span>Play to 0:58</button>\n                <span class="clip-time">0:58</span>')
    page = once(page, 'Open on YouTube and stop at 1:04', 'Open on YouTube and pause at 0:58')
    page = once(page, '>Continue to the questions</button>', '>See what happens next</button>')
    page = once(page, '<p><a href="#bundle-video">Resume the clip</a> when you’re ready.</p>', '''<figure class="clip" id="bundle-reveal" data-video="Vwk0u5Y3b68" data-captions="in-picture" data-title="Ran, the blue prince’s response">
              <div class="clip-player" data-screen>
                <button class="clip-play" type="button" data-start="58" data-end="64"><span class="play-symbol" aria-hidden="true"></span>Play 0:58 to 1:04</button>
              </div>
              <figcaption><a href="https://www.youtube.com/watch?v=Vwk0u5Y3b68&amp;t=58s" target="_blank" rel="noopener">Open at 0:58 and stop at 1:04</a></figcaption>
            </figure>''')
    page = once(page, '<p>How would you test whether three arrows are harder to break than one?',
                '<p id="test-claim">How would you test whether three arrows are harder to break than one?')
    page = once(page, 'Word order can make a detail stand out in a sentence.',
                'Word order directs attention. Compare “The arrow crossed the room behind the father” with “Behind the father, an arrow crossed the room.” The same details arrive in a different order. In the still below, notice which detail your eye reaches first.')
    page = once(page, 'https://www.youtube.com/watch?v=doaQC-S8de8&t=28s" target="_blank" rel="noopener">Open on YouTube at 0:28',
                'https://www.youtube.com/watch?v=doaQC-S8de8&t=76s" target="_blank" rel="noopener">Open on YouTube at 1:16')
    for q in data['questions']:
        target = q['target']
        html = '\n' + support(q, q['number']) + '\n'
        needle = rf'(<(textarea|p)\b[^>]*\bid="{re.escape(target)}"[^>]*>.*?</\2>)'
        if target == 'final-question':
            needle = r'(<p id="paragraph-directions"[^>]*>.*?</p>)'
        page, matches = re.subn(needle, lambda m: m.group(1) + html, page, flags=re.S)
        if matches != 1:
            raise ValueError(f'Expected one prompt target in Ran for {target}; found {matches}')
    page = once(page, '<button class="button secondary" type="button" data-export="worksheet">Download worksheet</button>',
                '<button class="button secondary" type="button" data-export="worksheet">Generate worksheet</button>\n          <a class="button secondary" href="worksheet.pdf" download>Print blank worksheet</a>')
    page = once(page, '<footer class="site-footer">',
                '<footer class="site-footer">\n' + rationale(ran_cards(data['questions'], data['sources'])))
    path.write_text(page)
    notes_path = MODULES / '1/lesson-notes.js'
    notes_path.write_text(once(notes_path.read_text(), "link('#essay-video a', 'Composing Movement at 0:28')",
                               "link('#essay-video a', 'Composing Movement at 1:16')"))
    viking_path = MODULES / '6/index.html'
    vikings = viking_path.read_text()
    viking_path.write_text(once(vikings, 'data-clip-end="239"', 'data-clip-end="218"'))


def paragraph(value):
    if isinstance(value, str):
        return f'<p>{h(value)}</p>'
    if isinstance(value, list):
        return ''.join(paragraph(line) for line in value)
    raise TypeError(f'Expected a paragraph or list of paragraphs, got {type(value).__name__}')


def question_html(q):
    ident = q['id']
    number = ident.removeprefix('q')
    area = (f'<div class="art-question" id="{h(ident)}"><label for="answer-{h(ident)}">'
            f'<b>{h(number)}. {h(q["label"])}</b> {h(q["prompt"])}</label>')
    if q.get('support'):
        area += paragraph(q['support'])
    area += support(q, number)
    area += f'<textarea id="answer-{h(ident)}" name="{h(ident)}" rows="4" data-note></textarea>'
    if ident == 'q5':
        area += '<p id="sentence-count" aria-live="polite">Aim for at least six complete sentences.</p>'
    return area + '</div>'


def art_lesson(data):
    target = MODULES / '43'
    target.mkdir(exist_ok=True)
    copyfile(INPUTS / 'study-image.jpg', target / 'study-image.jpg')
    with Image.open(target / 'study-image.jpg') as image:
        width, height = image.size
    qr = qrcode.QRCode(box_size=9, border=4)
    qr.add_data('https://seminarschools.com/modules/43/')
    qr.make(fit=True)
    qr.make_image(fill_color='black', back_color='white').save(MODULES / 'assets/qr/module-43.png')
    by_id = {q['id']: q for q in data['questions']}
    pre = ''.join(question_html(by_id[key]) for key in ('q1', 'q2', 'q3'))
    post = question_html(by_id['q4']) + question_html(by_id['q5'])
    reveal = data['reveal']
    context = paragraph(reveal.get('context') or reveal.get('text'))
    museum = reveal.get('sourceUrl') or reveal.get('url') or data['painting'].get('sourceUrl')
    credits = h(reveal.get('caption') or reveal['title'])
    resources = rationale((f'Question {q["id"].removeprefix("q")}', q['alignments']) for q in data['questions'])
    image_alt = h(data['painting']['alt'])
    html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Look at a painting | Seminar Schools</title><link rel="stylesheet" href="../assets/question-support.css">
<script src="art-notes.js" defer></script><script src="../assets/pilot-exports.js" type="module"></script></head>
<body class="art-lesson" data-module-title="Look at a painting"><a class="skip-link" href="#lesson">Skip to the lesson</a>
<header><a href="../">Seminar Schools modules</a></header>
<main id="lesson"><h1>Look at a painting</h1>
{paragraph(data['opening'] if isinstance(data['opening'], str) else data['opening']['instruction'])}
<figure class="artwork"><img src="study-image.jpg" width="{width}" height="{height}" alt="{image_alt}"><figcaption>Look closely before you open the context.</figcaption></figure>
<details><summary>Read a description of the image</summary><p>{h(data["painting"]["visualDescription"])}</p></details>
{pre}
<details class="art-context" id="context"><summary>Open the context after Question 3</summary>
<h2>{h(reveal['title'])}</h2><p>{credits}</p>{context}
<p><a href="{h(museum)}" data-source-link>Musée d’Orsay collection record</a></p>
<section aria-label="Your earlier judgment"><h3>Your answer to Question 3</h3><p id="before-context">Your answer to Question 3 will appear here.</p></section>
{post}</details>
<section aria-labelledby="notes-heading"><h2 id="notes-heading">Your notes</h2>
<p id="save-indicator">Drafts stay in this browser.</p>
<div class="notes-actions">
<button data-export="pdf" type="button" disabled>Download notes PDF</button>
<button data-export="word" type="button" disabled>Download Word</button>
<button data-export="copy" type="button" disabled>Copy for Google Docs</button>
</div>
<p id="export-status" role="status"></p><div id="copy-fallback" hidden><label for="copy-text">Copy these notes</label><textarea id="copy-text" readonly rows="6"></textarea></div>
<p><a href="lesson.pdf" download>Print the lesson</a> · <a href="worksheet.pdf" download>Print a blank worksheet</a></p>
<details id="clear-notes"><summary>Start fresh</summary><p>Download a copy before clearing your answers on this browser.</p><button id="confirm-clear" type="button">Clear this lesson’s answers</button></details>
</section>
<footer>{resources}<p><a href="https://seminarschools.com/modules/43/">seminarschools.com/modules/43/</a></p></footer>
</main></body></html>'''
    (target / 'index.html').write_text(html)

    teacher = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Gleaners | Teacher guide</title><link rel="stylesheet" href="../assets/question-support.css"></head>
<body class="art-lesson"><main><h1>The Gleaners</h1><p>Teacher guide</p>
<ul><li>Show the painting before the museum caption or art history. Students can answer the five questions independently.</li>
<li>Ask students to separate what they can see from what they infer. Leave room for differing appraisals grounded in what is visible.</li>
<li>At Question 4, check whether they can explain how one contextual detail affects their earlier judgment. Keeping the same view can be a reasoned response.</li>
<li>At Question 5, ask how they decide what should count when judging artistic value, and which case could test their rule.</li></ul>
<p><a href="index.html">Open the student lesson</a> · <a href="teacher.pdf" download>Print the teacher guide</a></p>
{resources}</main></body></html>'''
    (target / 'teacher.html').write_text(teacher)


def catalogue():
    path = MODULES / 'index.html'
    page = path.read_text()
    page, count = re.subn(r'^\s*<li><a href="\d+/teacher\.html">Teacher guide</a></li>\n', '\n', page, flags=re.M)
    if not count:
        raise ValueError('Expected existing teacher links on the student catalogue.')
    new = '''      <li class="module-card" data-module-id="43" data-works="Painting" data-courses="ENG4U|IB English A" data-skills="Close observation|Context|Interpretation" data-sequences="{}">
        <h2>Look at a painting</h2>
        <p>Look closely, make a judgment, and see what changes when you learn its context.</p>
        <a class="module-start" href="43/">Start the lesson</a>
        <ul class="module-links"><li><a href="43/lesson.pdf" download>Download full lesson</a></li></ul>
      </li>
'''
    needle = '      <!-- End catalogue expansion -->'
    # Keep the added pilot outside the existing expansion generator's owned block.
    path.write_text(once(page, needle, needle + '\n' + new.rstrip()))


if __name__ == '__main__':
    ran()
    data = loads((INPUTS / 'gleaners-alignment.json').read_text())
    art_lesson(data)
    catalogue()
