"""Build the three current print choices using the released options and correspondence art."""
from pathlib import Path
from io import BytesIO
import json
import subprocess
import sys
from xml.sax.saxutils import escape

import fitz
from PIL import Image, ImageDraw
from reportlab.lib.colors import HexColor, Color
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
PUBLIC = ROOT / "public"
PDF = PUBLIC / "bookwormcard/pdf/books"
ART = PUBLIC / "bbinvite/art"
FONTS = PUBLIC / "bookwormcard/vendor/fonts"
SOURCE = HERE / "Bookworm_Burrows_Easy_Kids_Character_Booklet.pdf"
BASE = "https://seminarschools.com"
WORKBOOK = BASE + "/bookwormcard/pdf/books/character-class-workbook.pdf"
TABLET = BASE + "/bookwormcard/tablet/"
RETURN = BASE + "/bookwormcard/return/"
TEAL = (0.06, 0.32, 0.36)
INK = (0.15, 0.12, 0.09)
GREY = (0.29, 0.25, 0.21)

def label(page, x, y, text, size=10.15, bold=False, color=GREY, room=None):
    font_path = FONTS / ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf")
    font = fitz.Font(fontfile=str(font_path))
    if room is not None:
        assert font.text_length(text, fontsize=size) <= room, text
    name = "PrintBold" if bold else "PrintText"
    page.insert_font(fontname=name, fontfile=font_path)
    page.insert_text((x, y), text, fontname=name, fontsize=size, color=color)

def redact(page, bounds):
    for rect in bounds:
        page.add_redact_annot(fitz.Rect(rect), fill=False)
    page.apply_redactions(images=0, graphics=0, text=0)

def foot(page, items):
    for link in page.get_links():
        if link["from"].y0 >= 740:
            page.delete_link(link)
    redact(page, [(30, 745, 559, 759)])
    for x, text, dest in items:
        label(page, x, 755, text, 8.5, True, INK)
        field = {"from":fitz.Rect(x, 744, x+len(text)*5.7, 759)}
        if isinstance(dest, int):
            field.update(kind=fitz.LINK_GOTO, page=dest, to=fitz.Point(0, 0))
        else:
            field.update(kind=fitz.LINK_URI, uri=dest)
        page.insert_link(field)

def revise_common(doc, quick):
    p = doc[0]
    redact(p, [(31, 82, 581, 118), (31, 495, 581, 508), (365, 566, 581, 609), (365, 665, 581, 678)])
    label(p, 32, 93, "Pick three people or characters you admire. Write one thing each did and why you admire it.", 10.45, color=INK, room=548)
    label(p, 32, 106, "Give each person a part, tool, skill or habit that shows your reason in your character.", 10.45, color=INK, room=548)
    label(p, 32, 116, "Already made a character? Use the boxes to show what shaped them.", 8.1, color=TEAL, room=548)
    label(p, 32, 506, "Label the parts or tell where they go. Show how all three belong to this one character.", room=548)
    label(p, 366, 580, "Who are they now?", 12.25, True, TEAL, 214)
    label(p, 366, 595, "Give a short introduction. Say what", room=214)
    label(p, 366, 607, "kind of being they are or what they do.", room=214)
    label(p, 366, 676, "What did you invent?", 11.15, True, TEAL, 214)
    foot(p, [(32, "What they can do · 2", 1),
             (225, "All classes and forms" if quick else "Classes · 3", WORKBOOK+"#page=3" if quick else 2),
             (375, "Full workbook" if quick else "Forms · 4", WORKBOOK if quick else 3),
             (477, "Painting source", BASE + "/bbinvite/guide/#source-A21")])
    p = doc[1]
    redact(p, [(31, 42, 312, 68), (31, 84, 581, 97),(41, 141, 572, 165),
                (31, 235, 581, 249), (31, 348, 298, 373), (314, 348, 581, 373),
                (31, 448, 298, 474), (314, 431, 581, 475), (31, 662, 581, 676)])
    label(p, 32, 62, "Make them ready to play", 24.6, True, INK, 548)
    label(p, 32, 94, "Show what your character can do and what they would care about in an adventure.", 10.65, color=INK, room=548)
    label(p, 42, 152, "For full writing credit on this ability, aim for a clear whole sentence. Start with what your", 10.15, room=528)
    label(p, 42, 164, "character does, explain how they do it, and show what happens.", 10.15, room=528)
    label(p, 32, 247, "Use the example to write one sentence. Put two of your chosen parts to work in the same action.", room=548)
    label(p, 32, 360, "Name what the ability needs or what can stop it,", room=265)
    label(p, 32, 372, "such as rain or a missing tool.", room=265)
    label(p, 315, 360, "Name one goal. Say why they want it and give", room=265)
    label(p, 315, 372, "one first step they could take.", room=265)
    label(p, 32, 460, "Name something they fear facing or losing.", room=265)
    label(p, 32, 472, "Show what they do when it comes close.", room=265)
    label(p, 315, 445, "What would they stand up for?", 12.9, True, TEAL, 265)
    label(p, 315, 460, "Name a person, place, belief or promise.", room=265)
    label(p, 315, 472, "Give a small thing they would do to protect it.", room=265)
    label(p, 32, 673, "Choose one item above. Tell how they got it or what would make them lend it.", room=548)
    foot(p, [(32, "Classes and traits" if quick else "Classes and traits · 3", WORKBOOK+"#page=3" if quick else 2),
             (215, "All forms" if quick else "All forms · 4", WORKBOOK+"#page=4" if quick else 3),
             (335, "Full Skill Tablet", TABLET), (462, "Give to a guide", RETURN)])

def revise_choices(doc):
    p = doc[4]
    redact(p, [(314, 446, 581, 458), (314, 548, 581, 590)])
    label(p, 315, 455, "Circle a place or reason for a past trip.", 9.35, room=265)
    label(p, 315, 561, "One moment from their trip", 12.15, True, TEAL, 265)
    label(p, 315, 576, "Write about one moment there. Who was with", room=265)
    label(p, 315, 588, "them, and what did they bring back or remember?", room=265)
    p = doc[5]
    # Rebuild the whole optional page from reviewed questions below.
    doc.delete_page(5)
    p = doc.new_page(pno=5, width=612, height=792)
    label(p, 32, 63, "Write more about your character", 23.7, True, INK, 548)
    p.draw_line((32, 74), (580, 74), color=(0.70,0.65,0.58), width=.65)
    label(p, 32, 94, "Pick a question that adds something new. Put its number above your answer on your own paper.", room=548)
    groups = [
        ("Skills in action", [
            "Which skill took practice? Show what a teacher asks them to do again and what would help them improve.",
            "How would they teach a beginner one thing they enjoy doing? Write the step they would show first.",
            "Which ordinary skill might look like magic? Show the sound or sight that could fool a watcher.",
            "What can a friend do that they cannot? Describe one job they could finish together.",
            "What fair test would show how far an ability goes? Say what result would make them change it.",
        ]),
        ("Looks and influences", [
            "Show them moving or calling out in a crowd. Say what feature helps them or when they need help.",
            "Which two borrowed parts could pull them in different directions? Show which part they use or leave out.",
            "Two heroes offer different advice. Whose advice would they try, and what might it cost to choose it?",
        ]),
        ("Things they keep", [
            "Who would recognize or claim something they carry? Use a repair or mark to show how they know it.",
            "Which object would they pack first, and what could replace it if it broke or went missing?",
            "What would they give someone? Say why, or show what they would say when asking for a loan back.",
        ]),
        ("Wishes and fears", [
            "Who could help with their goal? Give one thing they could do in return or a goal they could help with.",
            "Two wishes pull them apart. What would they give up to keep the wish that matters more?",
            "Give one moment when a hidden fear helps or holds them back. What could change their reaction?",
        ]),
        ("People and voice", [
            "Who notices a side of them others miss? Describe something they do together that shows it.",
            "Someone knocks during a crisis. Name whose help they would take and whose help they would refuse.",
            "After a disagreement, what do they owe the other person? Show one act that would put it right.",
            "Write a line of advice they remember, a lesson they heard from someone overlooked, or a message they would send.",
            "Write a greeting to a friend and a request to a stranger. What line or gesture gives away their mood?",
            "Tell a single event to two listeners. What might each one get wrong, and who could clear it up?",
        ]),
        ("Past and private life", [
            "What choice changed their plans? Say what they gained, lost or could not undo, and if they would choose it again.",
            "Someone remembers an event differently. What could settle the question? What might they keep private?",
            "What did they inherit? Say what they would pass on, leave behind or return for.",
            "Show a good ordinary day. Use a hobby, joke, chore or food they would offer a guest or eat at midnight.",
            "Put them alone or waiting. Show a tune, bedside object, fact or book that tells us something about them.",
            "Pick a habit they might keep or change. Show when it comforts them, annoys a friend or gets in the way.",
        ]),
        ("Beliefs and hard choices", [
            "Show a small act that proves what they would protect. What would they risk, or why would they protect nothing?",
            "Which belief would they share or keep private? Show what they do when nobody checks their rule.",
            "Two promises clash, or a friend asks them to hide a mistake. Show what they do and who it affects.",
            "Someone is hurt or treated unfairly. What would they give up to help, and how would they help?",
            "Tell someone who disagrees why they chose an action. Give the strongest objection and what might change their mind.",
            "Whose view did they miss in a decision? Explain what they would do if the same thing happened again.",
            "What would a new companion need to know that these questions missed? Write your own question and answer it.",
        ]),
    ]
    columns = [groups[:4], groups[4:]]
    n = 0
    font = fitz.Font(fontfile=str(FONTS / "DejaVuSans.ttf"))
    for col, column in enumerate(columns):
        x, y = (32 if col == 0 else 313), 123
        width = 247
        for title, questions in column:
            label(p, x, y, title, 11.4, True, TEAL, width)
            y += 14
            for question in questions:
                n += 1
                label(p, x, y, str(n), 8.45, True, TEAL, 16)
                line = ""
                for word in question.split():
                    candidate = (line + " " + word).strip()
                    if font.text_length(candidate, fontsize=8.5) > width:
                        label(p, x+17, y, line, 8.5, room=width)
                        y += 10.45
                        line = word
                    else:
                        line = candidate
                label(p, x+17, y, line, 8.5, room=width)
                y += 15.45
            y += 4
        assert y < 726, (col, y)
    assert n == 33
    p.draw_line((32, 739), (580, 739), color=(0.70,0.65,0.58), width=.65)
    foot(p, [(32, "Full Skill Tablet", TABLET), (222, "Blank print choices", BASE+"/bookwormcard/pdf/"),
             (405, "The First Letters", BASE+"/bbinvite/")])
    label(p, 570, 755, "6", 8.9, True, TEAL)

def build_short_editions():
    for quick, filename, title in [
        (True, "quick-character-sheet.pdf", "Quick Character Sheet"),
        (False, "character-class-workbook.pdf", "Character and Class Workbook"),
    ]:
        doc = fitz.open(SOURCE)
        if quick:
            doc.delete_pages(from_page=2, to_page=5)
        revise_common(doc, quick)
        if not quick:
            revise_choices(doc)
        doc.set_metadata({"title":title, "author":"Seminar Schools", "subject":"Bookworm Burrows character creation"})
        concise_labels = {"start_whole":"Who are they now?", "start_own_detail":"What did you invent?",
                          "card_value":"What would they stand up for?"}
        for page in doc:
            for widget in page.widgets() or []:
                if widget.field_name in concise_labels:
                    doc.xref_set_key(widget.xref, "TU", fitz.get_pdf_str(concise_labels[widget.field_name]))
        doc.subset_fonts()
        doc.save(PDF / filename, garbage=4, deflate=True)
        doc.close()

def letters():
    group = json.loads((PUBLIC / "bbinvite/letters.json").read_text())
    art_map = json.loads((PUBLIC / "bbinvite/art-map.json").read_text())
    result = canvas.Canvas(str(PDF / "first-letters-writing-edition.pdf"), pagesize=A4, pageCompression=1)
    result.setTitle("The First Letters · Writing Edition")
    result.setAuthor("Seminar Schools")
    W,H = A4
    pdfmetrics.registerFont(TTFont("LetterText", str(FONTS / "DejaVuSans.ttf")))
    pdfmetrics.registerFont(TTFont("LetterStrong", str(FONTS / "DejaVuSans-Bold.ttf")))
    pdfmetrics.registerFont(TTFont("LetterTitle", str(ART / "CormorantGaramond-Regular.ttf")))
    parchment = Image.open(ART / "parchment.png").convert("RGB").resize((900,1273), Image.Resampling.LANCZOS)
    toned = Image.blend(parchment, Image.new("RGB", parchment.size, "#ffffff"), 0.53)
    # Wash the center for dark writing and much lower ink coverage; retain the illuminated scroll edges.
    mask = Image.new("L", toned.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((67, 67, 833, 1206), radius=12, fill=216)
    toned = Image.composite(Image.new("RGB", toned.size, "white"), toned, mask)
    def print_image(image, size):
        image.thumbnail(size, Image.Resampling.LANCZOS)
        buffer = BytesIO()
        image.convert("RGB").save(buffer,format="JPEG",quality=85,optimize=True)
        buffer.seek(0)
        return ImageReader(buffer)
    background = print_image(toned, (900,1273))
    tail = ImageReader(ART / "rainbow-tail.png")
    ink, teal, brown = HexColor("#2b2117"), HexColor("#17484d"), HexColor("#755b3e")
    def caption(x, y, text, size=8.4, color=brown, font="LetterStrong"):
        result.setFillColor(color)
        result.setFont(font, size)
        result.drawString(x, y, text)
    def para(x, y, text, width, size=10.15, line=14.1, strong=False):
        style = ParagraphStyle("p",fontName="LetterStrong" if strong else "LetterText",
                               fontSize=size, leading=line,textColor=ink)
        p = Paragraph(escape(text),style)
        _, h = p.wrap(width, 350)
        p.drawOn(result,x,y-h)
        return y-h
    def ruled(name, x, y_top, w, count, spacing=15):
        result.setStrokeColor(HexColor("#b1a28f"))
        result.setLineWidth(.45)
        for i in range(count):
            y = y_top - (i+1)*spacing
            result.line(x, y, x+w, y)
        result.acroForm.textfield(name=name, tooltip=name.replace('-', ' '),
                                  x=x, y=y_top-count*spacing-1, width=w, height=count*spacing+0.5, borderWidth=0,
                                  borderColor=Color(1,1,1,0), fillColor=Color(1,1,1,0),
                                  textColor=ink, fontName="Helvetica", fontSize=9.4, forceBorder=False,
                                  fieldFlags="multiline" if count>1 else "", maxlen=10000)
    for idx, letter in enumerate(group):
        num = idx + 1
        scenes = art_map[idx]["art"]
        result.drawImage(background, 0,0,W,H)
        left, width = 62, W-124
        title = letter["title"]
        caption(left, 774, "THE FIRST LETTERS    /    " + str(num).zfill(2))
        caption(left, 730, title, 25 if len(title)>32 else 30, ink, "LetterTitle")
        intro_width = width-106 if num == 1 else width
        current_y = para(left, 706, letter["intro"], intro_width, 10.65, 14.8)
        if num == 1:
            result.drawImage(tail,W-164,669,104,37,mask="auto",preserveAspectRatio=True)
            y = para(left, current_y-17, letter["prompts"][0], width, 10.4, strong=True)
            ruled("character-name",left,y-2,width,1)
            y = para(left,y-35,letter["prompts"][1],width,10.4,strong=True)
            cell = (width-24)/3
            for j in range(3):
                x = left+j*(cell+12)
                caption(x,y-18,"Person or character "+str(j+1),8.1,teal)
                ruled(f"influence-{j+1}-name",x,y-22,cell,1,13)
                caption(x,y-52,"What they did and why",8.1,teal)
                ruled(f"influence-{j+1}-reason",x,y-56,cell,2,13)
                caption(x,y-97,"What my character takes",8.1,teal)
                ruled(f"influence-{j+1}-feature",x,y-101,cell,2,13)
            y = para(left,y-149,letter["prompts"][2],width,10.4,strong=True)
            result.setStrokeColor(HexColor("#ab9b85"))
            result.roundRect(left,y-125,width*.47,113,4,stroke=1,fill=0)
            caption(left+8,y-25,"DRAW OR LABEL YOUR CHARACTER",7.5,teal)
            ruled("combined-character",left+width*.50,y-15,width*.50,6,18)
            y = para(left,y-144,letter["prompts"][3],width,10.4,strong=True)
            ruled("first-action",left,y-3,width,3,17)
            assert y-54 > 135, y
        else:
            y = current_y-22
            for j, prompt in enumerate(letter["prompts"],1):
                caption(left,y-2,str(j),9,teal)
                bottom=para(left+18,y+3,prompt,width-18,10.9,14.4,True)
                ruled(f"{letter['id']}-reply-{j}",left,bottom-5,width,5,19)
                y=bottom-124
            assert y > 144, (num,y)
        caption(left, 124, "PICTURES FROM THIS LETTER", 8, brown)
        for i, piece in enumerate(scenes[:4]):
            code=piece["code"]
            candidates = sorted(ART.glob(f"{code}-*.jpg"))
            path = candidates[0] if candidates else ART / f"{code}.jpg"
            x=left+i*88
            result.drawImage(print_image(Image.open(path), (320,265)),x,57,79,59,preserveAspectRatio=True,anchor="sw")
            result.linkURL(BASE + "/bbinvite/guide/#source-"+code, (x,57,x+79,116),relative=0)
        x = W-127
        caption(x, 99, "The Rainbow", 10, teal, "LetterTitle")
        caption(x, 86, "Spirit", 12, teal, "LetterTitle")
        caption(left, 42, "Use just this letter or continue. Keep your own words for your guide.", 8, brown, "LetterText")
        caption(W-81, 42, str(num), 9)
        result.bookmarkPage(letter["id"])
        result.addOutlineEntry(f"{num}. {title}",letter["id"],level=0)
        result.showPage()
    result.save()

if __name__ == "__main__":
    build_short_editions()
    letters()
    subprocess.run([
        sys.executable, str(ROOT / "scripts/stamp-bookworm-matrix.py"),
        *[str(PDF / name) for name in (
            "quick-character-sheet.pdf", "character-class-workbook.pdf",
            "first-letters-writing-edition.pdf",
        )],
    ], check=True)
