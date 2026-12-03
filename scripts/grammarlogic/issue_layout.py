"""Typography, writing space, and print footer shared by the public issue pages."""
from functools import lru_cache
from pathlib import Path
import html
import re

from PIL import Image
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph

QR_SIZE = 42.24
NAVY = colors.HexColor('#1F3556')
INK = colors.HexColor('#192736')
GREY = colors.HexColor('#51606B')
RULE = colors.HexColor('#A8B1B9')
PALE = colors.HexColor('#EDF1F4')
LEFT, RIGHT, TOP, BOTTOM = 42, 570, 747, 67
URL = 'https://seminarschools.com/grammarlogic/'

def fonts():
    font_dir = Path(__file__).resolve().parent / 'fonts'
    for suffix, face in [('Regular', 'C'), ('Bold', 'CB'), ('Italic', 'CI'), ('BoldItalic', 'CBI')]:
        pdfmetrics.registerFont(TTFont(face, str(font_dir / f'Carlito-{suffix}.ttf')))
    pdfmetrics.registerFontFamily('C', normal='C', bold='CB', italic='CI', boldItalic='CBI')


def rich(value):
    value = html.escape(str(value))
    value = re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',value)
    value = re.sub(r'\*([^*]+?)\*',r'<i>\1</i>',value)
    value = re.sub(r'(?<!_)__(?!_)(?=\S)(.+?)(?<=\S)(?<!_)__(?!_)',r'<u>\1</u>',value)
    return value

def textop(value, width, size=11.1, lead=13.1, face='C', color=INK):
    obj = Paragraph(value, ParagraphStyle('p',fontName=face,fontSize=size,leading=lead,textColor=color,
                                          spaceBefore=0,spaceAfter=0,splitLongWords=0))
    height = obj.wrap(width,1000)[1]
    return (obj,height)

def min_lines(a, part):
    if 'lines' in a:
        return max(0,min(12,int(a['lines'])))
    action=a['action'].casefold()
    if 'identify' in action or 'choose' in action or 'recogn' in action:
        return 1 if len(a['items'])<2 else 0
    if 'write' in action or 'compos' in action or 'independent' in action or 'transfer' in action:
        prompt=' '.join(a['items'])+' '+a['directions']
        counts={'one':1,'two':2,'three':3,'four':4,'five':5,'six':6}
        found=re.findall(r'\b(one|two|three|four|five|six|[1-6])(?:\s+[\w-]+){0,2}\s+sentences?\b',prompt,re.I)
        return max(3, max([int(v) if v.isdigit() else counts[v.lower()] for v in found]+[0])+1)
    if ('supply' in action or 'complete' in action) and all('___' in v for v in a['items']):
        return 0
    return max(2,len(a['items']))

@lru_cache(maxsize=1)
def authentic_modules(qr_path):
    image = Image.open(qr_path).convert('1')
    small = image.resize((37, 37), Image.Resampling.NEAREST)
    if small.resize(image.size, Image.Resampling.NEAREST).tobytes() != image.tobytes():
        raise ValueError('The registered project QR changed its module geometry')
    runs = []
    for row in range(small.height):
        start = 0
        while start < small.width:
            if small.getpixel((start, row)):
                start += 1
                continue
            end = start + 1
            while end < small.width and not small.getpixel((end, row)):
                end += 1
            runs.append((start, small.height-1-row, end-start))
            start = end
    return runs


def footer(c, number, context):
    index, stage, qr_path = context
    x, y = 42.24, 13.92
    # Paint the verified black runs directly. The original four-module quiet zone
    # stays inside QR_SIZE, and printers do not need to resample a bitmap.
    cell = QR_SIZE / 37
    path = c.beginPath()
    for left, bottom, width in authentic_modules(qr_path):
        path.rect(x + left * cell, y + bottom * cell, width * cell, cell)
    c.setFillColorRGB(0, 0, 0)
    c.drawPath(path, stroke=0, fill=1)
    c.linkURL(URL, (x, y, LEFT + 189, y + QR_SIZE), relative=0)
    label_x = x + QR_SIZE + 8
    c.setFillColor(NAVY)
    c.setFont('CB', 8.8)
    c.drawString(label_x, 39, 'The Grammar Logic')
    c.setFillColor(GREY)
    c.setFont('C', 8.3)
    c.drawString(label_x, 26, 'seminarschools.com/grammarlogic')
    c.drawRightString(RIGHT, 39, f'Stage {index}  ·  {stage}')
    c.drawRightString(RIGHT, 26, str(number))
    c.setStrokeColor(RULE)
    c.setLineWidth(.45)
    c.line(LEFT, 60, RIGHT, 60)


