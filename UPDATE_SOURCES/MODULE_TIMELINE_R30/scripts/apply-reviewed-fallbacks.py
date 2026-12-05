"""Keep reading evidence, alternative prompts and the first judgment in their intended stage."""

import json
from pathlib import Path
import re
from runpy import run_path

from lxml import html


ROOT = Path(__file__).resolve().parents[1]
MODULES = ROOT / 'private-modules'
INPUTS = ROOT / 'ALIGNED_PILOTS' / 'continuation'
shared = run_path(str(ROOT / 'scripts' / 'continue-aligned-catalogue.py'))
h, paragraph, links = (shared[key] for key in ('h', 'paragraph', 'links'))


def write(tree, path):
    path.write_bytes(html.tostring(tree, encoding='utf-8', doctype='<!doctype html>') + b'\n')


def reading_exercises():
    records = json.loads((INPUTS / 'fallback-32-42.json').read_text())
    for module, item in records.items():
        path = MODULES / module / 'index.html'
        doc = html.document_fromstring(path.read_bytes())
        stage = doc.xpath('//*[@aria-labelledby="watch-heading"]//details[summary="Read the scene"]')[0]
        for child in list(stage)[1:]:
            stage.remove(child)
        fragments = paragraph(item['text']) + links([{'label': item['sourceLabel'], 'url': item['sourceUrl']}])
        for frag in html.fragments_fromstring(fragments):
            stage.append(frag)
        stage.set('data-reading-fallback', '')
        for field, alternative in item['alternativePrompts'].items():
            label = doc.xpath(f'//label[@for="{field}"]')[0]
            for sibling in label.xpath('./following-sibling::*[@data-alternative-prompt][1]'):
                if sibling.get('data-alternative-prompt') == field:
                    sibling.getparent().remove(sibling)
            alternate_id = f'if-reading-{field}'
            label.addnext(html.fragment_fromstring(
                f'<p id="{alternate_id}" data-alternative-prompt="{field}"><strong>If you read.</strong> {h(alternative)}</p>'))
            textarea = doc.xpath(f'//textarea[@id="{field}"]')[0]
            described = (textarea.get('aria-describedby') or '').split()
            textarea.set('aria-describedby', ' '.join(dict.fromkeys([*described, alternate_id])))
        write(doc, path)
        path = MODULES / module / 'teacher.html'
        lesson = html.document_fromstring(path.read_bytes())
        panel = lesson.xpath('//*[@aria-labelledby="teach-heading"]')[0]
        for old in panel.xpath('./details[summary="Read the scene" or @data-reading-fallback]'):
            panel.remove(old)
        exercise_list = [{'label': item['sourceLabel'], 'url': item['sourceUrl']}, *item['sourceReferences']]
        details = ('<details class="disclosure" data-reading-fallback><summary>Read the scene</summary>'
                   + paragraph(item['text'])
                   + paragraph(list(item['alternativePrompts'].values())) + links(exercise_list) + '</details>')
        panel.insert(2, html.fragment_fromstring(details))
        write(lesson, path)


def clean_openings():
    catalogue_file = MODULES / 'index.html'
    catalogue = html.document_fromstring(catalogue_file.read_bytes())
    for module, title, description in [
        ('40', 'A cup of cocoa', 'Decide when a conversation starts to feel out of place.'),
        ('42', 'A question about time', 'Follow how Katherine and her supervisor explain what happened.'),
    ]:
        path = MODULES / module / 'index.html'
        doc = html.document_fromstring(path.read_bytes())
        element = doc.xpath('//h1')[0]
        doc.xpath('//title')[0].text = f'{doc.xpath("string(//main//cite[1])")} | {title}'
        doc.xpath('//meta[@name="description"]')[0].set('content', description)
        element.text = title
        element.getnext().text = description
        card = catalogue.xpath(f'//*[@data-module-id="{module}"]')[0]
        card.find('h2').text = title
        card.find('p[@class="module-info"]').getnext().getnext().text = description
        write(doc, path)
    write(catalogue, catalogue_file)
    path = MODULES / '35' / 'index.html'
    doc = html.document_fromstring(path.read_bytes())
    player = doc.xpath('//*[@data-pilot-video]')[0]
    player.xpath('.//a')[0].text = 'Full upload on YouTube. Stop at 0:58 for the first run.'
    write(doc, path)


def bring_back_earlier_answer():
    for module in range(2, 43):
        path = MODULES / str(module) / 'index.html'
        doc = html.document_fromstring(path.read_bytes())
        prompt = doc.xpath('//label[@for="q4"]')[0]
        sentence = prompt.text_content()
        numbers = set(re.findall(r'\bQuestion ([123])\b', sentence))
        if not numbers and (re.search(r'\b(first answer|first judgment)\b', sentence) or module in (37, 40)):
            numbers = {'1'}
        if len(numbers) != 1:
            continue
        if doc.xpath('//*[@data-earlier-answer]'):
            continue
        number = numbers.pop()
        panel = html.fragment_fromstring(f'<div data-earlier-answer hidden><p><strong>Your answer to Question {number}</strong></p>'
                                         f'<p class="comparison-note" data-compare-note="q{number}"></p></div>')
        prompt.addprevious(panel)
        write(doc, path)


if __name__ == '__main__':
    reading_exercises()
    clean_openings()
    bring_back_earlier_answer()
