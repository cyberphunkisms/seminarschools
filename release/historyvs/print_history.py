"""One classroom reading and one response sheet per History vs. module."""
from pathlib import Path
from urllib.parse import urlsplit
import qrcode
import zxingcpp
import pymupdf as fitz
from PIL import Image
from pypdf import PdfReader
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

W, H = letter
LEFT, RIGHT = 45, 567
WIDTH = RIGHT - LEFT
INK, GREEN, RUST, RULE = map(HexColor, ('#233630', '#294c43', '#793c28', '#b4b9aa'))
BODY, BOLD = 'HistoryRegular', 'HistoryBold'
width = pdfmetrics.stringWidth


def wrap(value, font, size, limit=WIDTH):
    lines = []
    for word in value.split():
        if not lines or width(lines[-1] + ' ' + word, font, size) > limit:
            lines.append(word)
        else:
            lines[-1] += ' ' + word
    # Prevent a dangling last word on headings and long paragraphs.
    if len(lines) > 1:
        while ' ' in lines[-2]:
            start, end = lines[-2].rsplit(' ', 1)
            last = end + ' ' + lines[-1]
            if width(last, font, size) > limit or len(start) < len(last):
                break
            if size < 17 and len(lines[-1]) > 13:
                break
            lines[-2:] = [start, last]
    return lines


def address_lines(url, limit):
    """Wrap only when necessary, preserving every character of the URL."""
    if urlsplit(url).scheme != 'https' or not urlsplit(url).netloc:
        raise ValueError(url)
    size = min(8.6, max(8.0, (limit - .1) / width(url, BODY, 1)))
    while width(url, BODY, size) > limit:
        cut = next(i for i in range(len(url), 0, -1) if width(url[:i], BODY, size) <= limit)
        end = max(url.rfind(ch, 0, cut) for ch in '/-?&=') + 1
        if end < cut * .55:
            end = cut
        yield url[:end], size
        url = url[end:]
    yield url, size


class Handout:
    def __init__(self, record, kind, scale):
        self.d = d = record
        self.kind = kind
        self.number = d['n']
        self.name = 'Student lesson' if kind == 'lesson' else 'Worksheet'
        self.uri = f'https://seminarschools.com/modules/{self.number}/'
        self.scale = scale
        self.rows = []
        self.footer = []
        self.blocks = []
        self.links = []
        self.y = 0
        self.references()
        self.label(f'SEMINAR SCHOOLS / {self.name.upper()} / {self.number}', LEFT, 44, BOLD, 9)
        self.y = 51
        self.paragraph(d['title'], size=20, leading=1.2)
        self.paragraph(f'History vs. {d["name"]}  ·  {d["skill"]}', size=9.8, gap=5)
        self.y += 8
        self.rule = self.y
        if kind == 'lesson':
            self.reading()
        else:
            self.worksheet()

    def label(self, value, x, y, font=BODY, size=11, colour=INK, link=None):
        if x < LEFT or x + width(value, font, size) > RIGHT + .01:
            raise ValueError((self.number, 'Page width exceeded', value))
        self.rows.append((value, x, y, font, size, colour, link))

    def paragraph(self, text, font=BODY, size=11.2, gap=0, leading=1.32, colour=INK):
        self.y += gap * self.scale
        size *= self.scale
        self.blocks.append(text)
        for line in wrap(text, font, size):
            self.y += size * leading
            self.label(line, LEFT, self.y, font, size, colour)

    def heading(self, title):
        self.paragraph(title, BOLD, 11.3, gap=10, colour=GREEN)

    def references(self):
        d = self.d
        links = [('YouTube', 'https://www.youtube.com/watch?v=' + d['video']),
                 ('TED-Ed', d['ted']), ('Source', d['source']), ('Lesson', self.uri)]
        for name, link in links:
            for i, (text, size) in enumerate(address_lines(link, WIDTH - 111)):
                self.footer.append((name if i == 0 else '', link, text, size))
        self.bottom = H - 22 - 12 * len(self.footer) - 20

    def lines(self, minimum, weight):
        self.rows.append((None, minimum, weight, self.y))

    def reading(self):
        d = self.d
        self.paragraph(d['focus'], size=14.2, gap=7, leading=1.25)
        self.paragraph(d['context'], gap=5)
        self.heading('Watch the TED-Ed film')
        self.paragraph(d['watch'])
        self.heading('Your first reading')
        self.paragraph(d['task'])
        self.paragraph(d['check'], size=10.1, gap=3, colour=GREEN)
        self.lines(2, 1)
        self.heading('Check the evidence')
        self.paragraph(d['sourceTitle'] + ' · ' + d['publisher'], size=10.3, colour=RUST)
        self.paragraph(d['guide'], gap=2)
        self.heading('Your judgement')
        self.paragraph(d['final'])
        self.paragraph(d['criteria'], size=10.1, gap=3, colour=GREEN)
        self.lines(2, 2)

    def worksheet(self):
        d = self.d
        self.paragraph('Name ____________________________________      Date ______________________',
                       size=10.5, gap=8)
        self.paragraph(d['sourceTitle'] + ' · ' + d['publisher'], size=10.1, gap=4, colour=RUST)
        for i, (question, hint) in enumerate(d['questions'], 1):
            self.paragraph(f'{i}. {question}', BOLD, size=11, gap=11)
            self.paragraph(hint, size=10.2, gap=2, colour=GREEN)
            self.lines(2, 1)
        self.heading('Your judgement')
        self.paragraph(d['final'])
        self.paragraph(d['criteria'], size=10.1, gap=3, colour=GREEN)
        self.lines(4, 3)

    def spacing(self):
        fields = [row for row in self.rows if row[0] is None]
        free = self.bottom - self.y - 3 * len(fields)
        minimum = sum(row[1] for row in fields)
        if free < 17 * minimum:
            return None
        count = max(minimum, int(free / 18.8))
        weights = [row[2] for row in fields]
        counts = [row[1] for row in fields]
        # Allocate extra room proportionally, favouring the final response.
        for _ in range(count - minimum):
            i = min(range(len(counts)), key=lambda j: (counts[j] / weights[j], -j))
            counts[i] += 1
        return counts, free / count

    def save(self, path):
        counts, step = self.spacing()
        c = Canvas(str(path), pagesize=letter, invariant=True, pageCompression=1)
        c.setTitle(f'{self.d["title"]} · {self.name} {self.number}')
        c.setSubject('History vs. ' + self.d['name'])
        c.setAuthor('Seminar Schools')
        c.setCreator('Seminar Schools')
        c.setFillColor(GREEN)
        c.rect(0, H - 12, W, 12, fill=1, stroke=0)

        def rule(y, weight=.65):
            c.setLineWidth(weight)
            c.setStrokeColor(RULE)
            c.line(LEFT, H - y, RIGHT, H - y)

        def draw(value, x, y, font, size, colour, link=None):
            c.setFillColor(colour)
            c.setFont(font, size)
            c.drawString(x, H - y, value)
            if link:
                end = x + width(value, font, size)
                c.setLineWidth(.4)
                c.setStrokeColor(colour)
                c.line(x, H - y - 1.5, end, H - y - 1.5)
                c.linkURL(link, (x, H - y - 2, end, H - y + size * .88), thickness=0)
                self.links.append((link, value))

        rule(self.rule, 1)
        off = 0
        fields = iter(counts)
        for row in self.rows:
            if row[0] is None:
                off += 3
                for _ in range(next(fields)):
                    off += step
                    rule(row[3] + off)
            else:
                draw(row[0], row[1], row[2] + off, *row[3:])
        for i, (label, link, value, size) in enumerate(self.footer):
            y = self.bottom + 21 + i * 12
            if label:
                draw(label, LEFT, y, BOLD, 8.6, INK)
            draw(value, LEFT + 49, y, BODY, size, RUST, link)
        qr = qrcode.QRCode(box_size=8, border=4, error_correction=qrcode.constants.ERROR_CORRECT_M)
        qr.add_data(self.uri)
        qr.make(fit=True)
        img = qr.make_image(fill_color='black', back_color='white').convert('RGB')
        c.drawImage(ImageReader(img), RIGHT - 49, 26, 49, 49)
        c.linkURL(self.uri, (RIGHT - 49, 26, RIGHT, 75), thickness=0)
        self.links.append((self.uri, None))
        c.showPage()
        c.save()
        self.verify(path)

    def verify(self, path):
        """Check the generated page, its two independent link parses and its printed QR."""
        with fitz.open(path) as pdf:
            assert len(pdf) == 1 and pdf[0].rect == fitz.Rect(0, 0, W, H), path
            page = pdf[0]
            text = ' '.join(page.get_text().split())
            assert '�' not in text, path
            for block in self.blocks:
                assert ' '.join(block.split()) in text, (path, block)
            spans = [(fitz.Rect(s['bbox']), s['text']) for b in page.get_text('dict')['blocks']
                     if b['type'] == 0 for line in b['lines'] for s in line['spans']]
            for idx, (a, name) in enumerate(spans):
                assert LEFT - 1 <= a.x0 and a.x1 <= RIGHT + 1 and 22 <= a.y0 and a.y1 < H - 20, (path, name)
                for b, other in spans[idx + 1:]:
                    area = a & b
                    assert area.height < 1 or area.width < 1, (path, name, other)
            links = page.get_links()
            assert [a['uri'] for a in links] == [a for a, _ in self.links], path
            for annot, (_, label) in zip(links, self.links):
                if label:
                    hit = annot['from']
                    assert any(label in line and (hit & rect).width > .97 * hit.width
                               and (hit & rect).height > .8 * hit.height for rect, line in spans), (path, label)
            pix = page.get_pixmap(matrix=fitz.Matrix(3, 3), clip=links[-1]['from'])
            scans = zxingcpp.read_barcodes(Image.frombytes('RGB', (pix.width, pix.height), pix.samples))
            assert len(scans) == 1 and scans[0].text == self.uri, path
        other = PdfReader(str(path))
        assert len(other.pages) == 1, path
        actions = [a.get_object()['/A'] for a in other.pages[0]['/Annots']]
        assert all(a['/S'] == '/URI' for a in actions), path
        assert [a['/URI'] for a in actions] == [a for a, _ in self.links], path


def make_pdfs(site, records):
    fonts = Path(site) / 'bookwormcard/vendor/fonts'
    for name, file in [(BODY, 'DejaVuSans.ttf'), (BOLD, 'DejaVuSans-Bold.ttf')]:
        pdfmetrics.registerFont(TTFont(name, str(fonts / file)))
    for record in records:
        directory = Path(site) / 'modules' / str(record['n'])
        directory.mkdir(parents=True, exist_ok=True)
        for kind in ('lesson', 'worksheet'):
            for scale in (1, .98, .96, .94, .92, .90, .88, .86, .84):
                sheet = Handout(record, kind, scale)
                if sheet.spacing():
                    sheet.save(directory / (kind + '.pdf'))
                    break
            else:
                raise ValueError(f'Insufficient writing room in {kind} {record["n"]}')
