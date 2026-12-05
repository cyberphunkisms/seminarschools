from base64 import b64decode
from io import BytesIO
import os
from pathlib import Path
from argparse import ArgumentParser
import re
from subprocess import run
from tempfile import TemporaryDirectory

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE
from docx.shared import Inches, Pt, RGBColor
from lxml import html
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PDF_OPTIONS = 'pdf:writer_pdf_Export:{"UseTaggedPDF":{"type":"boolean","value":"true"}}'


def style(document):
    section = document.sections[0]
    section.page_width, section.page_height = Inches(8.5), Inches(11)
    section.left_margin = section.right_margin = Inches(.65)
    section.top_margin, section.bottom_margin = Inches(.58), Inches(1.05)
    section.footer_distance = Inches(.25)
    base = document.styles['Normal']
    base.font.name, base.font.size = 'Liberation Sans', Pt(11)
    base.font.color.rgb = RGBColor.from_string('182C25')
    base.paragraph_format.space_after = Pt(7)
    base.paragraph_format.line_spacing = 1.14
    for level, size in [(1, 32), (2, 23), (3, 13)]:
        heading = document.styles[f'Heading {level}']
        heading.font.name = 'Liberation Serif' if level < 3 else 'Liberation Sans'
        heading.font.size = Pt(size)
        heading.font.color.rgb = RGBColor.from_string('182C25')
        heading.paragraph_format.space_before = Pt(6)
        heading.paragraph_format.space_after = Pt(6)
    return section


def hyperlink(paragraph, text, url):
    link = OxmlElement('w:hyperlink')
    link.set(qn('r:id'), paragraph.part.relate_to(url, RELATIONSHIP_TYPE.HYPERLINK, is_external=True))
    run_xml = OxmlElement('w:r')
    properties = OxmlElement('w:rPr')
    color = OxmlElement('w:color')
    color.set(qn('w:val'), '11483B')
    underline = OxmlElement('w:u')
    underline.set(qn('w:val'), 'single')
    properties.extend([color, underline])
    text_xml = OxmlElement('w:t')
    text_xml.text = text
    text_xml.set(qn('xml:space'), 'preserve')
    run_xml.extend([properties, text_xml])
    link.append(run_xml)
    paragraph._p.append(link)


def inline(paragraph, node, bold=False):
    if node.text:
        paragraph.add_run(node.text).bold = bold
    for child in node:
        if child.tag == 'a':
            hyperlink(paragraph, child.text_content(), child.get('href'))
        else:
            inline(paragraph, child, bold or child.tag == 'strong')
        if child.tail:
            paragraph.add_run(child.tail).bold = bold


def add_picture(paragraph, raw, alt, width):
    with Image.open(BytesIO(raw)) as image:
        stream = BytesIO()
        image.save(stream, format="PNG")
        stream.seek(0)
    shape = paragraph.add_run().add_picture(stream, width=Inches(width))
    shape._inline.docPr.set('descr', alt)
    shape._inline.docPr.set('title', alt)


def writing_rule(document):
    p = document.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = Pt(17.5)
    p.add_run('\u00a0')
    border = OxmlElement('w:pBdr')
    for position in ('bottom', 'between'):
        edge = OxmlElement(f'w:{position}')
        for key, value in [('val', 'single'), ('sz', '4'), ('space', '0'), ('color', '8C9E95')]:
            edge.set(qn(f'w:{key}'), value)
        border.append(edge)
    p._p.get_or_add_pPr().append(border)


def body(document, node):
    if 'answer' in node.classes:
        for _ in node:
            writing_rule(document)
        return
    if node.tag in {'h1', 'h2', 'h3'}:
        document.add_heading(node.text_content(), int(node.tag[1]))
    elif node.tag in {'p', 'li', 'figcaption'}:
        p = document.add_paragraph(style='List Bullet' if node.tag == 'li' else 'Normal')
        inline(p, node)
        if node.tag == 'figcaption':
            for run_part in p.runs:
                run_part.italic = True
                run_part.font.size = Pt(9.5)
    elif node.tag == 'img':
        raw = b64decode(node.get('src').split(',', 1)[1])
        with Image.open(BytesIO(raw)) as image:
            width = min(5.9, 3.95 * image.width / image.height)
        p = document.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        add_picture(p, raw, node.get('alt', ''), width)
    else:
        for child in node:
            body(document, child)


def make_docx(source, temporary):
    tree = html.parse(source)
    document = Document()
    document.core_properties.title = tree.xpath('string(//title)')
    document.core_properties.author = 'Seminar Schools'
    section = style(document)
    pages = tree.xpath('//main/section')
    first_footer = pages[0].find('footer')
    footer = section.footer.paragraphs[0]
    footer.paragraph_format.space_after = Pt(0)
    footer.paragraph_format.tab_stops.add_tab_stop(Inches(6.4))
    a, qr = first_footer.find('a'), first_footer.find('img')
    hyperlink(footer, a.text_content(), a.get('href'))
    footer.add_run('\t')
    add_picture(footer, b64decode(qr.get('src').split(',', 1)[1]), qr.get('alt'), .69)
    for index, page in enumerate(pages):
        if index:
            document.add_page_break()
        p = document.add_paragraph(page.find('header').text_content())
        p.runs[0].font.size = Pt(9.5)
        p.runs[0].font.color.rgb = RGBColor.from_string('395A4D')
        for node in page.find('div'):
            body(document, node)
    docx = temporary / f'{source.stem}.docx'
    document.save(docx)
    return docx


if __name__ == '__main__':
    arguments = ArgumentParser(description='Render the selected aligned module print masters.')
    arguments.add_argument('--modules', nargs='+', type=int)
    options = arguments.parse_args()
    with TemporaryDirectory(prefix='seminar-aligned-print-') as temporary:
        folder = Path(temporary)
        inputs = sorted((ROOT / 'ALIGNED_PILOTS/print').glob('*.html'))
        if options.modules:
            inputs = [source for source in inputs if int(source.stem.split('-', 1)[0]) in options.modules]
        if not inputs:
            raise ValueError('No selected print source files.')
        docs = [make_docx(source, folder) for source in inputs]
        run([os.environ.get('SEMINAR_SOFFICE', 'soffice'), '-env:UserInstallation=' + (folder / 'profile').as_uri(),
             '--headless', '--convert-to', PDF_OPTIONS, '--outdir', str(folder), *map(str, docs)], check=True)
        for doc in docs:
            module, kind = re.fullmatch(r'(\d+)-(lesson|worksheet|teacher)', doc.stem).groups()
            (ROOT / f'private-modules/{module}/{kind}.pdf').write_bytes(doc.with_suffix('.pdf').read_bytes())
