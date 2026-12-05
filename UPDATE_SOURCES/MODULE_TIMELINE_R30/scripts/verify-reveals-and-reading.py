"""Apply the reviewed alternative questions and preserve the first judgment in Module 37."""

import json
from pathlib import Path
from runpy import run_path

from lxml import html


ROOT = Path(__file__).resolve().parents[1]
MODULES = ROOT / 'private-modules'
BASE = ROOT / 'ALIGNED_PILOTS' / 'continuation'
shared = run_path(str(ROOT / 'scripts' / 'continue-aligned-catalogue.py'))
printer = run_path(str(ROOT / 'scripts' / 'print-aligned-pilots.py'))


def read(module):
    return html.document_fromstring((MODULES / str(module) / 'index.html').read_bytes())


def write(doc, path):
    path.write_bytes(html.tostring(doc, encoding='utf-8', doctype='<!doctype html>') + b'\n')


def edit_prompt(doc, ident, old, new):
    for label in doc.xpath(f'//label[@for="{ident}"]'):
        for element in (label, *label.iterdescendants()):
            if element.text and old in element.text:
                element.text = element.text.replace(old, new)
            if element.tail and old in element.tail:
                element.tail = element.tail.replace(old, new)
    for note in doc.xpath(f'//dd[@data-note-for="{ident}"]/preceding-sibling::dt[1]'):
        if note.text and old in note.text:
            note.text = note.text.replace(old, new)


def choices():
    texts = {
        10: [
            ('q1', 'did the animation make easier to believe?', 'did the excerpt or reading make easier to believe?'),
            ('q2', 'For each, note what the narrator says and what the animation shows.',
             'If you watch, compare what you hear and see. If you read, match each message to the action it leads to.')
        ],
        11: [
            ('q2', 'What changes about the shape, the direction, or the way the mark is made?',
             'If you read the alternative, draw a labelled model of one sign before and after a quarter turn. Explain what changes and what stays the same.'),
            ('q3', 'from the animation as evidence.', 'from the animation or your model as evidence.'),
            ('q5', 'Trade records without speaking. Which information survived the exchange and which conventions did your reader need to learn?',
             'With a partner, trade records without speaking and note what the other person understood. If working alone, set your key aside and identify what a reader could infer from the marks and what would still require the key.'),
            ('response', 'one detail from the animation, one from the tablet and an example from the record your partner had to interpret.',
             'one detail from the animation or model, one from the tablet and one example from your record test.')
        ]
    }
    for module, edits in texts.items():
        doc = read(module)
        if not doc.xpath('//*[@data-reading-fallback]'):
            continue
        for ident, old, new in edits:
            edit_prompt(doc, ident, old, new)
        write(doc, MODULES / str(module) / 'index.html')


def protect_ad_reveal():
    module = 37
    doc = read(module)
    if doc.xpath('//*[@id="after-first-ad-judgment"]'):
        return
    title = 'How much can an ad leave out?'
    description = 'Use a print campaign to test how pictures and wording guide a first impression.'
    reading = ('Three designs show fries, steak or a burger against a white background. '
               'Each uses the line “Pass the Heinz.” Study these layouts in words and commit to a first reading.')
    client_response = ('In the meeting, a client asks why the layouts omit the ketchup. Don argues that viewers '
                       'can supply it themselves. If you watch the excerpt, compare that conversation with your first answer.')
    doc.xpath('//title')[0].text = f'Mad Men | {title}'
    doc.xpath('//meta[@name="description"]')[0].set('content', description)
    heading = doc.xpath('//h1')[0]
    heading.text, heading.getnext().text = title, description
    watch = doc.xpath('//*[@aria-labelledby="watch-heading"]')[0]
    look = doc.xpath('//*[@id="look"]')[0]
    after = html.fragment_fromstring('<details id="after-first-ad-judgment" class="disclosure pilot-reveal">'
                                      '<summary>Open after Question 1</summary>'
                                      '<div class="work-panel" id="second-ad-reading"></div></details>')
    later = after.xpath('//*[@id="second-ad-reading"]')[0]
    later.append(html.fragment_fromstring(f'<p>{client_response}</p>'))
    later.append(watch.xpath('./figure')[0])
    for node in list(watch)[1:]:
        watch.remove(node)
    watch[0].text = 'Look at the layouts'
    watch.append(html.fragment_fromstring(f'<p>{reading}</p>'))
    look[0].text = 'First judgment'
    move = False
    for node in list(look)[1:]:
        if node.get('for') == 'q2':
            move = True
        if move:
            later.append(node)
    look.addnext(after)
    write(doc, MODULES / '37' / 'index.html')
    catalogue = html.document_fromstring((MODULES / 'index.html').read_bytes())
    card = catalogue.xpath('//*[@data-module-id="37"]')[0]
    title_node = card.find('h2')
    title_node.clear()
    title_node.text = title
    card.find('p[@class="module-info"]').getnext().getnext().text = description
    write(catalogue, MODULES / 'index.html')

    def q(ident, worksheet=False):
        text = doc.xpath(f'//label[@for="{ident}"]')[0].text_content().strip()
        return f'<div class="question"><p>{shared["h"](text)}</p>' + (printer['answer_lines'](4) if worksheet else '') + '</div>'

    context = doc.xpath('//details[summary[text()="Open after Question 3"]]')[0]
    context_html = ''.join(html.tostring(child, encoding='unicode') for child in context if child.tag in {'p', 'ul'})
    video = '<p><a href="https://www.youtube.com/watch?v=Df4p6yi1cnA">Optional video excerpt</a></p>'
    for filename, label in [('lesson', 'Student lesson'), ('worksheet', 'Blank worksheet')]:
        blank = filename == 'worksheet'
        pages = [(title, f'<p>{reading}</p>' + q('q1', blank) + '<p>Turn the page after recording your first reading.</p>'),
                 ('What happens in the meeting', f'<p>{client_response}</p>' + video + q('q2', blank) + q('q3', blank)),
                 ('The later campaign', context_html + q('q4', blank) + q('q5', blank)),
                 ('Final paragraph', q('response', blank))]
        if not blank:
            evidence = json.loads((ROOT / 'RESEARCH' / 'course-coverage' / 'alignment-evidence.json').read_text())['37']
            for group in [list(evidence)[:3], list(evidence)[3:]]:
                content = ''
                for ident in group:
                    item = evidence[ident]
                    content += (f'<h3>{shared["field_title"](ident)}</h3><p>{shared["h"](item["hint"])}</p>'
                                + '<ul>' + ''.join(f'<li>{shared["h"](rule)}</li>' for rule in item['successCriteria']) + '</ul>')
                pages.append(('Hints and criteria', content))
        printer['output'](filename, module, title, label, pages)


if __name__ == '__main__':
    choices()
    protect_ad_reveal()
