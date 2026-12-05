"""Refresh the earlier printable lessons from the reviewed student and guide pages."""

from argparse import ArgumentParser
from pathlib import Path
from runpy import run_path

from lxml import html


ROOT = Path(__file__).resolve().parents[1]
MODULES = ROOT / 'private-modules'
printer = run_path(str(ROOT / 'scripts' / 'print-aligned-pilots.py'))
h, output, lines = (printer[key] for key in ('h', 'output', 'answer_lines'))


def markup(node):
    return html.tostring(node, encoding='unicode', with_tail=False)


def content(nodes):
    return ''.join(markup(node) for node in nodes)


def prompts(doc, fields, answer_space):
    blocks = []
    for field in fields:
        label = doc.xpath(f'//label[@for="{field}"]')[0]
        alt = doc.xpath(f'//*[@data-alternative-prompt="{field}"]')
        answer = lines(10 if field == 'response' else 2) if answer_space else ''
        blocks.append(f'<div class="question"><p>{h(label.text_content().strip())}</p>'
                      + content(alt) + answer + '</div>')
    return ''.join(blocks)


def parts(doc):
    watch = doc.xpath('//*[@aria-labelledby="watch-heading"]')[0]
    reveal = doc.xpath('//details[contains(@class, "pilot-reveal") and summary="Open after Question 3"]')[0]
    context = content(reveal.xpath('./p|./ul|./h2'))
    if doc.xpath('//*[@id="after-first-ad-judgment"]'):
        clip = doc.xpath('//*[@id="after-first-ad-judgment"]//figcaption/a')[0]
        second = doc.xpath('//*[@id="second-ad-reading"]/p')[0]
        first = content(watch.xpath('./p'))
        extra = (markup(second) + f'<p><a href="{h(clip.get("href"))}">Optional excerpt</a></p>')
        return first, extra, context
    scene = watch.xpath('./details[summary="Read the scene"]')
    if scene:
        reading = '<h3>Read the scene</h3>' + content(scene[0].xpath('./p|./ul'))
    else:
        reading = ''
    watch_links = ''.join(f'<p>{markup(link)}</p>' for link in watch.xpath('./figure//figcaption/a'))
    return content(watch.xpath('./p')) + watch_links + content(watch.xpath('./ul')) + reading, '', context


def support(doc, fields):
    blocks = []
    for field in fields:
        question = doc.xpath(f'//textarea[@id="{field}"]/following-sibling::*[@data-question][1]')[0]
        hint = question.xpath('string(./details[1]/p)')
        criteria = question.xpath('./details[2]/ul')
        blocks.append(f'<div class="question"><h3>{h(question.get("data-question"))}</h3>'
                      f'<p><strong>Hint.</strong> {h(hint)}</p>' + content(criteria) + '</div>')
    return ''.join(blocks)


def printing(module):
    folder = MODULES / str(module)
    student = html.parse(folder / 'index.html')
    guide = html.parse(folder / 'teacher.html')
    title = student.xpath('string(//main//h1)')
    work = student.xpath('string(//main//cite[1])')
    before, stage_two, after = parts(student)
    fields = ['q1', 'q2', 'q3', 'q4', 'q5', 'response']

    for filename, label in [('lesson', 'Student lesson'), ('worksheet', 'Blank worksheet')]:
        blank = filename == 'worksheet'
        initial = ['q1'] if stage_two else fields[:3]
        break_instruction = ('Turn the page after answering Question 1.' if stage_two
                             else 'Turn the page after answering Questions 1 to 3.')
        pages = [(title, before + prompts(student, initial, blank) + f'<p>{break_instruction}</p>')]
        if stage_two:
            pages.append(('What happens in the meeting', stage_two + prompts(student, fields[1:3], blank)
                          + '<p>Turn the page after answering Question 3.</p>'))
        pages += [('After Question 3', after + prompts(student, fields[3:5], blank)),
                  ('Final paragraph', prompts(student, fields[5:], True))]
        if not blank:
            pages += [('Hints and criteria', support(student, fields[:3])),
                      ('Hints and criteria continued', support(student, fields[3:]))]
        output(filename, module, f'{work} · {title}', label, pages)

    guides = guide.xpath('//main/section')
    if not guides:
        raise ValueError(f'Module {module} has no teacher material')
    pages = []
    for index, section in enumerate(guides):
        heading = section.find('h2')
        heading_text = title if index == 0 else heading.text_content()
        pages.append((heading_text, content(section.xpath('./p|./ol|./ul|./h3|./details/p|./details/ul'))))
    rationales = guide.xpath('//details[contains(@class,"question-rationale")]/ul/li')
    if len(rationales) != len(fields):
        raise ValueError(f'Module {module} has an incomplete teacher rationale')
    for start in range(0, len(rationales), 3):
        items = rationales[start:start + 3]
        blocks = ''.join(f'<div class="source-record"><h3>{h(row.find("strong").text_content())}</h3>'
                         + content(row.xpath('./ul')) + '</div>' for row in items)
        pages.append(('Why these questions?', blocks))
    output('teacher', module, f'{work} · {title}', 'Teacher guide', pages)


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--modules', nargs='+', type=int, default=range(2, 43))
    for module in parser.parse_args().modules:
        printing(module)
