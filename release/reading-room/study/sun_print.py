"""Build the optional Sun traditions invitation from the same text as the reader.

python -B sun_print.py SOURCE_NOVELS_DIR SUN_JSON OUTPUT_DIR
Keep this script with the shared handouts.py and invitations.json.
"""
import hashlib
import io
import json
import os
import sys
from pathlib import Path

import pymupdf as fitz
from reportlab import rl_config
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase.pdfmetrics import registerFont, stringWidth
from reportlab.pdfbase.ttfonts import TTFont

# A development checkout may keep these scripts one level outside the release.
here = Path(__file__).resolve().parent
if not (here / 'handouts.py').is_file() and (here / 'release/study/handouts.py').is_file():
    sys.path.insert(0, str(here / 'release/study'))
import handouts
from handouts import (COURSES, INK, MODULES, PAPER, SLATE, STEPS, TINT, TONE,
                      Invitation, annotation, check, lines)


class SunInvitation(Invitation):
    def __init__(self, source, seal, output, data, code):
        super().__init__(source, seal, output, 'k', data, code)
        self.out = output / f'k-sun-{code}.pdf'
        # Canvas writes on save. Keep the original invitation filename untouched.
        self.c._filename = str(self.out)
        self.total = 8 if self.all else 2
        self.home = self.base + 'sun/' if self.all else self.invite(code)
        self.c.setTitle(f'{self.book} · {data["title"]} · {self.edition}')
        self.c.setSubject('Before you read ' + self.book + ' by ' + self.author)

    def invite(self, code):
        return self.base + 'sun/' + (code.lower() + '/' if code != 'own' else '')

    def level(self, q, y, x=44, w=524):
        rank = q['rank']
        self.rect(x, y, w, 22, TINT[rank])
        self.rect(x, y, 4, 22, TONE[rank])
        self.block(x+11, y+4, STEPS[rank], w-112 if q['code']!='own' else w-17,
                   'B', 10.3, TONE[rank], role='H2', limit=1)
        if q['code'] != 'own':
            caption = q['code'] + '   /   ' + q['ref']
            self.block(x+w-9, y+4, caption, 99, 'B', 10.3, INK, align='right', limit=1)
            self.link(q['url'], x+w-110, y, 110, 22)

    def opening(self):
        data = self.item
        self.mark('opening', data['title'])
        self.strip('Seminar Schools    /    Before you read    /    ' + data['title'], 456)
        self.tag('Figure', 'Seminar Schools')
        self.c.drawImage(self.seal, 515, 708, 53, 53, mask='auto')
        self.end()
        self.block(44, 52, self.book, 284, 'H', 27, role='H1', limit=1)
        self.block(498, 66, self.author+'   ·   '+self.year, 160, 'S', 10.6,
                   self.ac, align='right', limit=1)
        self.band(90)
        art = data['art']
        self.picture(44, 111, 238, 298, art)
        y = self.block(44, 418, art['title'], 238, 'B', 10.4, self.ac)
        y = self.block(44, y+1, art['credit'], 238, 'D', 9.4, SLATE)
        self.link(art['url'], 44, 414, 238, y-414)
        q = self.selection
        if self.all:
            q = dict(title='Where does your eye go first?',
                     lead='Follow your eye across the print and notice when it leaves the middle of the page. What made you look away, and what brought you back?',
                     task='In your paper notebook, sketch the path your eye took or describe it in a sentence. Mark one place where another reader might take a different turn.',
                     evidence='Choose one question from pages 2–6 or write your own. Keep the print beside you while you work, then turn to page 7 to meet four other ways of seeing the sun.',
                     support='You can start anywhere and change questions while keeping everything in your notebook. Each course code opens its Ontario curriculum guide.')
            self.rect(302, 111, 266, 22, self.pale)
            self.block(312, 115, 'All levels    /    Your first look', 246, 'B', 10.4, self.ac, role='H2')
        else:
            self.level(q, 111, 302, 266)
        # Fit the question beside the whole print. Never crop the margins.
        for fs in (13, 12.5, 12, 11.5, 11, 10.5):
            title = fs * 1.63
            h1 = len(lines(q['title'], 266, 'H', title)) * title * 1.19
            h2 = len(lines(q['lead'], 266, 'D', fs)) * fs * 1.32
            h3 = len(lines(q['task'], 240, 'SB', fs)) * fs * 1.32 + 22
            gap = min(21, (445-134-h1-h2-h3)/3)
            if gap >= 10:
                break
        check(gap >= 7, (self.out, 'Opening overflow'))
        t = self.block(302, 134+gap, q['title'], 266, 'H', title, leading=title*1.19, role='H2')
        t = self.block(302, t+gap, q['lead'], 266, 'D', fs, leading=fs*1.32)
        self.balloon(302, t+gap, 266, h3)
        t = self.block(315, t+gap+10, q['task'], 240, 'SB', fs, leading=fs*1.32)
        top = max(y, t+18) + 12
        self.line(top, col=INK, weight=1.2)
        for fs in (12.5, 12, 11.7, 11.4, 11, 10.7, 10.5):
            lead = fs*1.29
            n = len(lines(q['evidence'], 524, 'D', fs))
            n += len(lines(q['support'], 501, 'D', fs))
            n += len(lines(data['notebook'], 524, 'D', fs))
            pad = min(17, (684-top-n*lead-52)/4)
            if pad >= 8:
                break
        check(pad >= 4, (self.out, 'Notebook overflow', top, pad))
        y = self.block(44, top+pad, 'Your paper notebook', 524, 'H', 17.5, self.ac, role='H2')
        y = self.block(44, y+5, q['evidence'], 524, 'D', fs, leading=lead)
        y += pad
        h = len(lines(q['support'], 501, 'D', fs))*lead + 14
        self.rect(44, y, 524, h, '#f1f6f7')
        self.rect(44, y, 3, h, '#2b6573')
        y = self.block(56, y+6, q['support'], 501, 'D', fs, leading=lead)
        y = self.block(44, y+8+pad, data['notebook'], 524, 'D', fs, leading=lead)
        check(y <= 689, (self.out, 'First page footer', y))
        self.footer()

    def pair(self, q, top, end):
        self.level(q, top)
        y = self.block(44, top+27, q['title'], 524, 'H', 17, role='H2')
        if q['code'] != 'own':
            self.link(self.invite(q['code']), 44, top+24, 524, y-top-22)
        stack = (('lead', 'D', INK), ('task', 'SB', self.ac),
                 ('evidence', 'D', INK), ('support', 'D', SLATE))
        for fs in (12.2, 11.9, 11.6, 11.3, 11, 10.8, 10.5):
            lead = fs*1.26
            n = sum(len(lines(q[key], 524, font, fs)) for key, font, _ in stack)
            pad = min(17, (end-y-lead*n-23)/4)
            if pad >= 7:
                break
        check(pad >= 3.5, (self.out, q['code'], 'Choice overflow', pad))
        for key, font, col in stack:
            y = self.block(44, y+pad, q[key], 524, font, fs, col, leading=lead)
        check(y <= end-21, (self.out, q['code'], 'Choice overflow', y))
        self.rect(44, end-18, 524, 18, TINT[q['rank']])
        for k, (caption, key) in enumerate((('The engraving   /   1', 'opening'),
                                             ('Four sources   /   7', 'comparisons'),
                                             ('Your second entry   /   8', 'second'))):
            x = 54+k*169
            self.block(x, end-16, caption, 163, 'B', 9.5, TONE[q['rank']], limit=1)
            self.c.linkRect(caption, key, annotation(x,end-18,163,18), relative=0, thickness=0)

    def choices(self):
        for j in range(0, 10, 2):
            pair = self.item['questions'][j:j+2]
            label = '   /   '.join('Independent inquiry' if q['code']=='own' else q['code'] for q in pair)
            self.mark('choice'+str(j), label)
            self.strip(self.book+'    /    '+self.item['title']+'    /    '+label)
            self.pair(pair[0], 67, 363)
            self.pair(pair[1], 381, 677)
            self.footer()

    def source_layout(self, src, w, fs):
        label = src['name']
        size = fs+2.1
        credit = src['by']
        offset = stringWidth(label, 'SB', size)+9
        together = offset + stringWidth(credit, 'B', 9.1) <= w
        head_h = size*1.22*len(lines(label, w, 'SB', size))
        by_h = 0 if together else len(lines(credit, w, 'B', 9.1))*11.5
        detail_h = fs*1.24*len(lines(src['text'], w, 'D', fs))
        ask_h = fs*1.24*len(lines(src['question'], w, 'B', fs))
        return head_h+by_h+detail_h+ask_h+7, offset if together else 0

    def source(self, src, x, top, w, fs):
        height, offset = self.source_layout(src, w, fs)
        y = self.block(x, top, src['name'], w, 'SB', fs+2.1, self.ac,
                       leading=(fs+2.1)*1.22, role='H2')
        by_end = self.block(x+offset, top+fs-7 if offset else y, src['by'],
                            w-offset, 'B', 9.1, SLATE, leading=11.5)
        y = max(y, by_end)
        self.link(src['url'], x, top, w, y-top)
        y = self.block(x, y+3, src['text'], w, 'D', fs, leading=fs*1.24)
        y = self.block(x, y+4, src['question'], w, 'B', fs, leading=fs*1.24)
        check(y <= top+height+.2, (src['name'], 'Source size'))
        return y

    def closing(self):
        sources = self.item['sources']
        self.mark('comparisons', 'After your first entry')
        self.strip(self.book+'    /    '+self.edition+'    /    '+self.item['title'])
        self.block(44, 56, 'What does the sun mean here?', 524, 'H', 18.5, role='H1')
        bridge = self.item['bridge']
        revisit = ('Return to the question you chose on pages 2–6 and use the prompt marked “After page 7” to add a second entry beside your first.'
                   if self.all else self.selection['return'])
        if self.all:
            revisit = 'Once you have tried one of the questions, find your course or your own inquiry on page 8 to see how the new evidence bears on your first entry.'
            bridge = ''
        for fs in (12, 11.7, 11.5, 11.3, 11.1, 11, 10.8, 10.6, 10.5):
            h = [self.source_layout(s, 407 if i==0 else 524, fs)[0] for i, s in enumerate(sources)]
            h[0] = max(h[0], 148)
            rev = fs*1.24*len(lines(revisit, 500, 'D', fs)) + 30
            bridge_h = fs*1.24*len(lines(bridge, 524, 'D', fs))
            pad = min(22, ((680 if self.all else 651)-87-sum(h)-rev-bridge_h)/5)
            if pad >= 9:
                break
        check(pad >= 4.5, (self.out, 'Sources overflow', pad, h, rev, bridge_h))
        y = 87
        plate = self.item['sculpture']
        self.picture(44, y+1, 98, 145, plate)
        self.source(sources[0], 161, y+(h[0]-self.source_layout(sources[0],407,fs)[0])/2, 407, fs)
        y += h[0]
        for src in sources[1:]:
            self.line(y+pad/2)
            y = self.source(src, 44, y+pad, 524, fs)
        y += pad
        self.rect(44, y, 524, rev, self.pale)
        self.rect(44, y, 3, rev, self.ac)
        self.block(56, y+4, 'Back to your first entry', 500, 'SB', 11.3, self.ac, role='H2')
        y = self.block(56, y+22, revisit, 500, 'D', fs, leading=fs*1.24)
        if self.all:
            self.footer()
            self.second_entry()
        else:
            y = self.block(44, y+8+pad, bridge, 524, 'D', fs, leading=fs*1.24)
            check(y <= 658, (self.out, 'Next steps footer', y))
        self.destinations()

    def second_entry(self):
        self.mark('second', 'Your second entry')
        self.strip(self.book+'    /    All levels    /    '+self.item['title'])
        self.block(44, 57, 'What would you keep or change?', 524, 'H', 18, role='H1')
        self.block(44, 86, 'Find your question below and add your response beside the one you wrote before reading page 7.',
                   524, 'D', 10.7, SLATE, limit=1)
        qs = self.item['questions']
        bridge = self.item['bridge']
        for fs in (12, 11.8, 11.6, 11.4, 11.2, 11, 10.8, 10.6, 10.5):
            lead = fs*1.25
            heights = [len(lines(q['return'], 424, 'D', fs))*lead for q in qs]
            bh = len(lines(bridge, 500, 'D', fs))*lead + 19
            pad = (654-110-sum(heights)-bh)/11
            if pad >= 11:
                break
        check(pad>=7, ('Second entry overflow', pad))
        y = 110
        for i,(q,h) in enumerate(zip(qs, heights)):
            rank = q['rank']
            self.line(y)
            self.rect(44,y+pad/2,87,h,TINT[rank])
            self.rect(44,y+pad/2,3,h,TONE[rank])
            label = q['code'] if q['code']!='own' else 'Your inquiry'
            self.block(52, y+pad/2+(h-13)/2, label, 78,'B',10.3,TONE[rank],role='H2',limit=1)
            self.c.linkRect(label, 'choice'+str(i//2*2), annotation(44,y+pad/2,87,h), relative=0, thickness=0)
            y = self.block(144, y+pad/2, q['return'], 424, 'D', fs, leading=lead)+pad/2
        self.rect(44, y+pad, 524, bh, self.pale)
        y = self.block(56, y+pad+8, bridge, 500, 'D', fs, leading=lead)
        check(y <= 658, (self.out, 'Second entry footer', y))

    def destinations(self):
        for j, (label, url, sub) in enumerate((('Start '+self.book, self.read, 'First seminar   ·   '+self.edition),
                                                ('Find more modules', MODULES, 'seminarschools.com/modules'))):
            x = 44+j*270
            self.panel(x, 669, 253, 50, self.pale if j==0 else PAPER)
            self.qr(url, x+204, 676, label)
            self.block(x+10, 675, label, 180, 'SB', 11.9, self.ac, role='H2', limit=1)
            self.block(x+10, 695, sub, 179, 'D', 9.7, INK, limit=1)
            self.link(url, x, 669, 253, 50)
        self.footer(invite=False)


def build(source, data, output):
    source = source.resolve(strict=True)
    os.environ['SOURCE_DATE_EPOCH'] = '1797897600'
    rl_config.useA85 = 0
    output.mkdir(exist_ok=True, parents=True)
    for alias, name in (('D','DMSans_400Regular'), ('B','DMSans_700Bold'),
                        ('S','Lora_400Regular'), ('SB','Lora_700Bold'), ('H','PlayfairDisplay_700Bold')):
        registerFont(TTFont(alias, str(source/'type'/(name+'.ttf'))))
    with fitz.open(source/'workshop/school.png') as image:
        scale = 320/max(image[0].rect.width, image[0].rect.height)
        seal = ImageReader(io.BytesIO(image[0].get_pixmap(matrix=fitz.Matrix(scale,scale),
                                                         alpha=True).tobytes('png')))
    item = json.loads(data.read_text(encoding='utf8'))
    original = json.loads(Path(handouts.__file__).with_name('invitations.json').read_text(encoding='utf8'))
    plate = next(p for p in original['p']['plates'] if p['id']=='p14')
    item['sculpture'] = dict(plate, image='workshop/'+plate['file'])
    item['art']['image'] = 'art/k02.jpg'
    for relative, digest in ((item['sculpture']['image'], plate['sha256']),
                             (item['art']['image'], '17f9348047f4f8d21c53bb004e190a8ba8850a90c1932f36c7709fd2ac7dc958')):
        f = source / relative
        check(not f.is_symlink() and hashlib.sha256(f.read_bytes()).hexdigest()==digest, relative)
    questions = item['questions']
    references = {q['code']:q for q in original['k']['questions']}
    check(sorted(q['code'] for q in questions)==sorted([*COURSES, 'own']), 'Course set')
    check(len(item['sources'])==4, 'Source set')
    for key in ('lead','task','evidence','support','return'):
        check(len(set(q[key] for q in questions if q[key].strip()))==10, 'Repeated '+key)
    for q in questions:
        ref = references[q['code']]
        q.setdefault('ref', ref['ref'])
        q.setdefault('url', ref['url'])
    check([q['rank'] for q in questions]==sorted(q['rank'] for q in questions), 'Level order')
    for code in [*COURSES, 'complete']:
        path = output / f'k-sun-{code}.pdf'
        check(not path.is_symlink(), 'Unexpected destination')
        SunInvitation(source, seal, output, item, code).run()
    print('Built nine course selections and the complete Sun traditions invitation.')


if __name__ == '__main__':
    check(len(sys.argv)==4, __doc__)
    build(*map(Path, sys.argv[1:]))
