from base64 import b64encode
from html import escape
from json import loads
from pathlib import Path

from lxml import html

ROOT = Path(__file__).resolve().parent.parent
INPUTS = ROOT / 'ALIGNED_PILOTS'
MODULES = ROOT / 'private-modules'
PRINT = INPUTS / 'print'


def h(value):
    return escape(str(value), quote=True)


def data_url(path, mime):
    return f'data:{mime};base64,' + b64encode(path.read_bytes()).decode('ascii')


CSS = '''
@page { size: Letter; margin: .55in .62in; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Arial, sans-serif; color: #182c25; font-size: 11.4pt; line-height: 1.35; }
h1 { font: bold 32pt/1.05 Georgia, serif; margin: .07in 0 .17in; }
h2 { font: bold 22pt/1.1 Georgia, serif; margin: .06in 0 .15in; }
h3 { font-size: 13pt; margin: .07in 0 .06in; }
p { margin: 0 0 .11in; }
small { font-size: 9.5pt; }
header { font-size: 10pt; color: #395a4d; padding: 0 0 .08in; border-bottom: 1px solid #9db3a8; }
section { display: flex; flex-direction: column; min-height: 9.75in; break-after: page; }
section:last-child { break-after: auto; }
section>div { flex: 1; }
figure { margin: .08in 0 .15in; }
figure img { display: block; max-height: 4.10in; max-width: 100%; margin-inline: auto; }
figcaption { font-size: 9.5pt; }
.answer { margin: .02in 0 .08in; }
.answer div { height: .245in; border-bottom: .6px solid #8c9e95; }
.question, .source-record { break-inside: avoid; margin-bottom: .09in; }
.question p { margin-bottom: .05in; }
.source-record { margin-bottom: .15in; }
.source-record li { margin-bottom: .075in; }
.sources li { overflow-wrap: anywhere; }
ul { margin: .02in 0 .1in; padding-inline-start: .24in; }
footer { min-height: .78in; border-top: 1px solid #9db3a8; display: flex; gap: .16in; align-items: center; padding-top: .06in; font-size: 9.5pt; }
footer img { width: .7in; height: .7in; margin-left: auto; }
a { color: #11483b; text-decoration: underline; }
'''


def page(title, body, module, label, number):
    url = f'https://seminarschools.com/modules/{module}/'
    qr = data_url(MODULES / f'assets/qr/module-{module}.png', 'image/png')
    heading = 'h1' if number == 1 else 'h2'
    return (f'<section><header>Seminar Schools · {h(label)}</header><div><{heading}>{h(title)}</{heading}>'
            f'{body}</div><footer><a href="{url}">seminarschools.com/modules/{module}/</a>'
            f'<img src="{qr}" alt="QR code for this lesson"><span>Page {number}</span></footer></section>')


def output(filename, module, title, label, pages):
    body = ''.join(page(heading, content, module, label, i) for i, (heading, content) in enumerate(pages, 1))
    name = f'{module}-{filename}.html'
    (PRINT / name).write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{h(title)}</title>
<style>{CSS}</style></head><body><main>{body}</main></body></html>''')


def answer_lines(n):
    return '<div class="answer" aria-hidden="true">' + '<div></div>' * n + '</div>' if n else ''


def art_question(q, lines=0):
    number = q['id'].removeprefix('q')
    return (f'<div class="question"><h3>{h(number)}. {h(q["label"])}</h3>'
            f'<p>{h(q["prompt"])}</p>{answer_lines(lines)}</div>')


def art_check(q):
    checks = ''.join(f'<li>{h(x)}</li>' for x in q['successCriteria'])
    return (f'<div class="question"><h3>Question {q["id"].removeprefix("q")}</h3>'
            f'<p><strong>Hint.</strong> {h(q["hint"])}</p><ul>{checks}</ul></div>')


def art_sources(q):
    sources = ''.join(f'<li><a href="{h(row["url"])}">{h(row["framework"])} · {h(row["identifier"])}</a> '
                      f'<small>({h(row["locator"])})</small>. {h(row["rationale"])}</li>' for row in q['alignments'])
    return f'<div class="source-record"><h3>Question {q["id"].removeprefix("q")}</h3><ul class="sources">{sources}</ul></div>'


def build_gleaners():
    data = loads((INPUTS / 'gleaners-alignment.json').read_text())
    image = data_url(INPUTS / 'study-image.jpg', 'image/jpeg')
    q = data['questions']
    r = data['reveal']
    media = f'<figure><img src="{image}" alt="{h(data["painting"]["alt"])}"></figure>'
    context = f'<p>{h(r["caption"])}</p><p>{h(r["text"])}</p><p><a href="{h(r["sourceUrl"])}">Read the museum record</a></p>'
    for file, name in [('lesson', 'Student lesson'), ('worksheet', 'Blank worksheet')]:
        blank = file == 'worksheet'
        p1 = f'<p>{h(data["opening"])}</p>{media}' + art_question(q[0], 2 if blank else 0) + art_question(q[1], 3 if blank else 0)
        p2 = art_question(q[2], 10 if blank else 0) + '<p>Keep this page open so you can return to your answer after reading the context.</p>'
        p3 = context + art_question(q[3], 5 if blank else 0) + art_question(q[4], 8 if blank else 0)
        pages = [('Look at a painting', p1), ('Your first judgment', p2), (r['title'], p3)]
        if not blank:
            p2 += f'<h3>Visual description</h3><p>{h(data["painting"]["visualDescription"])}</p>'
            pages[1] = ('Your first judgment', p2)
            pages.extend([('Hints and success criteria', ''.join(art_check(x) for x in group)) for group in (q[:3], q[3:])])
        output(file, 43, 'Look at a painting', name, pages)
    guide_intro = (f'{context}<h3>Before Question 4</h3><p>Give the learner the picture and Questions 1–3 first. '
                   'Ask them to keep their first interpretation in view when they open the museum context.</p>'
                   '<h3>Read the reasoning</h3><p>Look for a visible detail, a defensible interpretation, and an explanation of why the context leaves it in place or changes it. '
                   'At Question 5, ask for a principle the student can apply to another work.</p>')
    pages = [('The Gleaners', guide_intro)]
    pages.extend([('Curriculum and teaching rationale', ''.join(art_sources(x) for x in group)) for group in (q[:2], q[2:4], q[4:])])
    output('teacher', 43, 'The Gleaners teacher guide', 'Teacher guide', pages)


def build_ran():
    data = loads((INPUTS / 'ran-alignment.json').read_text())
    q = {r['number']: r for r in data['questions']}
    original = html.fromstring((MODULES / '1/index.html').read_text())
    movement = [' '.join(' '.join(original.xpath(f'//label[@for="{key}"]/text()')).split())
                for key in q['7']['fields']]
    p = lambda key, lines: f'<div class="question"><h3>{h(key)}</h3><p>{h(q[key]["prompt"])}</p>{answer_lines(lines)}</div>'
    opening = '<p><a href="https://www.youtube.com/watch?v=Vwk0u5Y3b68">Watch the first clip</a>. Pause around 0:58 when the blue prince takes the bundle. The prediction is optional.</p>'
    reveal = '<p><a href="https://www.youtube.com/watch?v=Vwk0u5Y3b68&amp;t=58s">Resume the first clip at 0:58</a>. Stop at 1:04.</p>'
    image = data_url(MODULES / '1/images/ran-at-028.png', 'image/png')
    frame = ('<p><a href="https://www.youtube.com/watch?v=doaQC-S8de8">Open <cite>Composing Movement</cite></a>. Pause at 0:28.</p>'
             f'<figure><img src="{image}" alt="The father sits still as a bright streak cuts across the dark frame."><figcaption>The shot at 0:28 in <cite>Composing Movement</cite>.</figcaption></figure>')
    examples_link = '<p><a href="https://www.youtube.com/watch?v=doaQC-S8de8&amp;t=76s">Watch the five examples from 1:16 to 4:10</a>.</p>'
    movement_tasks = ''.join(f'<p><strong>{h(x)}</strong></p>{answer_lines(1)}' for x in movement)
    pages = [('The three arrows', opening + p('1', 5) + p('2', 5)),
             ('After the first clip', reveal + p('3', 4) + p('4a', 4) + p('4b', 4)),
             ('The shot at 0:28', frame + p('5', 3) + p('6', 3)),
             ('How movement works', examples_link + p('7', 0) + movement_tasks),
             ('Try a different shot', p('8', 2) + p('9', 2) + p('10', 2) + p('11', 2) + p('12', 2)),
             ('Put your reading together', p('13', 17))]
    output('worksheet', 1, 'Ran blank worksheet', 'Blank worksheet', pages)


if __name__ == '__main__':
    PRINT.mkdir(exist_ok=True)
    build_gleaners()
    build_ran()
