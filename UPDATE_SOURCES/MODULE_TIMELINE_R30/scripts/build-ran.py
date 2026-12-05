import argparse
import re
from pathlib import Path
from xml.sax.saxutils import escape

from lxml import html
from PIL import Image
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "build/ran"
FONT_PATH = Path("/usr/share/fonts/truetype/liberation")
DESTINATION = "https://seminarschools.com/modules/1/"
SCENE = "https://www.youtube.com/watch?v=Vwk0u5Y3b68"
ESSAY = "https://www.youtube.com/watch?v=doaQC-S8de8"
CURRICULUM = "https://www.edu.gov.on.ca/eng/curriculum/secondary/english1112currb.pdf"
CRITERION = "https://www.criterion.com/films/754-ran"
TCM = "https://www.tcm.com/articles/290069/ran"
WIDTH, HEIGHT = 612, 792
MARGIN = 48
BODY_WIDTH = WIDTH - 2 * MARGIN
INK = colors.HexColor("#19231f")
MUTED = colors.HexColor("#424b45")
ACCENT = colors.HexColor("#234639")
RULE = colors.HexColor("#a9b4ab")
PALE = colors.HexColor("#ecf0eb")

for family, filename in {
    "LS": "LiberationSans-Regular.ttf",
    "LSB": "LiberationSans-Bold.ttf",
    "LSI": "LiberationSans-Italic.ttf",
    "LSBI": "LiberationSans-BoldItalic.ttf",
    "Serif": "LiberationSerif-Regular.ttf",
    "SerifI": "LiberationSerif-Italic.ttf",
}.items():
    pdfmetrics.registerFont(TTFont(family, FONT_PATH / filename))
pdfmetrics.registerFontFamily("LS", normal="LS", bold="LSB", italic="LSI", boldItalic="LSBI")

qr_art = ImageReader(str(ROOT / "private-modules/assets/qr/module-1.png"))

def clean(value):
    return " ".join(value.split())

def node_text(tree, expression):
    element = tree.xpath(expression)[0]
    return clean(element.text_content())

def link(url, label):
    return f'<link href="{escape(url)}" color="#234639"><u>{escape(label)}</u></link>'

def timed(seconds, label):
    return link(f"{ESSAY}&t={seconds}s", label)

def keyed(label, body):
    return f"<b>{escape(label)}.</b> {body}"

def source_labels(tree):
    by_field = {el.attrib['for']: clean(el.text_content()) for el in tree.xpath("//label[@for]")}
    final = node_text(tree, "//*[@id='final-question']")
    return by_field, final

class LessonPDF:
    def __init__(self, filename, edition):
        self.c = Canvas(str(OUT / filename), pagesize=(WIDTH, HEIGHT), pageCompression=1)
        self.c.setTitle(f"Ran | {edition}")
        self.c.setAuthor("Seminar Schools")
        self.c.setSubject("ENG4U | Film analysis")
        self.page = 0
        self.edition = edition
        self.label = "Student handout"
        self.y = 0

    def header(self, title, strap=None, label=None, extra=None):
        if self.page:
            self.c.showPage()
        self.page += 1
        if label:
            self.label = label
        self.c.setFillColor(ACCENT)
        self.c.setFont("LSB", 9)
        self.c.drawString(MARGIN, 753, f"RAN  /  ENG4U  /  {self.label.upper()}")
        if extra:
            self.c.drawRightString(WIDTH - MARGIN, 753, extra)
        self.c.setStrokeColor(RULE)
        self.c.setLineWidth(.65)
        self.c.line(MARGIN, 742, WIDTH - MARGIN, 742)
        self.c.line(MARGIN, 45, WIDTH - MARGIN, 45)
        self.c.setFillColor(MUTED)
        self.c.setFont("LS", 9)
        self.c.drawString(MARGIN, 29, "Seminar Schools")
        self.c.drawRightString(WIDTH - MARGIN, 29, str(self.page))
        self.c.setFillColor(INK)
        self.c.setFont("Serif", 39 if len(title) < 28 else 34)
        self.c.drawString(MARGIN, 690, title)
        self.y = 669
        if strap:
            self.text(strap, size=12, leading=16, colour=MUTED, after=14)

    def text(self, body, size=11, leading=15, after=8, colour=INK, width=BODY_WIDTH, x=MARGIN, y=None):
        y = self.y if y is None else y
        st = ParagraphStyle(name="p", fontName="LS", fontSize=size, leading=leading, textColor=colour, alignment=TA_LEFT)
        p = Paragraph(body, st)
        _, h = p.wrap(width, 750)
        new_y = y - h - after
        if new_y < 49:
            raise ValueError(f"Page {self.page} overflow: {body[:70]} ({new_y:.1f})")
        p.drawOn(self.c, x, y - h)
        self.y = new_y
        return new_y

    def heading(self, text, pad=6):
        self.y -= pad
        self.text(f"<b>{escape(text)}</b>", size=13, leading=17, after=6, colour=ACCENT)

    def question(self, number, label, body, after=8, size=11):
        self.text(f"<b>{number} {escape(label)}.</b> {body}", size=size, leading=15 if size >= 11 else 13, after=after)

    def source_question(self, number, label, original, **kw):
        body = re.sub(r"^\d+[a-z]?\.\s*", "", original)
        self.question(number, label, escape(body), **kw)

    def qr(self, bottom=61):
        size = 54
        x = WIDTH - MARGIN - size
        self.c.drawImage(qr_art, x, bottom, width=size, height=size)
        self.c.linkURL(DESTINATION, (x, bottom, x + size, bottom + size), relative=0, thickness=0)
        self.c.setFont("LS", 9)
        self.c.setFillColor(ACCENT)
        self.c.drawRightString(WIDTH - MARGIN, bottom - 11, "seminarschools.com/modules/1/")

    def rest_lines(self, count, spacing=22):
        self.c.setLineWidth(.48)
        self.c.setStrokeColor(RULE)
        for _ in range(count):
            self.y -= spacing
            if self.y < 62:
                raise ValueError(f"Writing lines overflow in page {self.page}")
            self.c.line(MARGIN, self.y, WIDTH - MARGIN, self.y)
        self.y -= 8

    def still(self, path, height=204):
        img = Image.open(path)
        image = ImageReader(img)
        w = height * img.width / img.height
        x = MARGIN
        self.c.drawImage(image, x, self.y - height, width=w, height=height, mask='auto')
        self.y -= height + 6

    def compose_terms(self):
        rows = (
            ("Balance", "how visual weight is spread across the frame"),
            ("Leading lines", "lines or edges that guide your eye"),
            ("Golden ratio", "a proportion near 1.618 to 1 that some use to relate sizes or positions"),
            ("Colour", "how hues distinguish details or connect them"),
            ("Shapes", "outlines and patterns you can pick out"),
            ("Light", "where brightness and shadow draw attention"),
        )
        for label, body in rows:
            self.text(keyed(label, f"{escape(body)}."), size=10.3, leading=12.8, after=2)

    def write(self):
        self.c.save()

def render_student(pdf, image, student_tree):
    prompt, final = source_labels(student_tree)
    pdf.header("The three arrows", "Watch the scene before taking notes.")
    pdf.text(f"{link(SCENE, 'Open the scene')} | Watch to 1:04. Cue the video first because the title reveals what happens.")
    pdf.text("A father in white is handing power to his sons. Use the colours of the princes’ robes to tell them apart.")
    pdf.heading("Pause when the blue prince takes the bundle")
    pdf.text("Pause around 0:58, before he breaks the bundle. You can discuss the questions or jot a note. Resume and stop at 1:04.")
    pdf.text(f"<b>1. </b>{escape(re.sub(r'^1[.] ', '', prompt['claim']))}")
    pdf.source_question("2.", "Prediction", prompt["prediction"])
    pdf.rest_lines(4)
    pdf.text("Turn the page after you finish the scene.", size=10.5, leading=14, colour=MUTED)
    pdf.qr()

    pdf.header("What your eye follows")
    pdf.source_question("3.", "Counterexample", prompt["break"], after=6)
    pdf.text("<b>4a. Foreshadowing (LD).</b> Foreshadowing is an early detail that hints at what comes later. What in the setup, if anything, hints that the blue prince will challenge his father?", after=6)
    pdf.source_question("4b.", "Foreshadowing (LD)", prompt["foreshadowing"], after=7)
    pdf.heading("From a sentence to a shot")
    pdf.text("A writer can place a word at the end of a sentence to make it stand out. A filmmaker can draw attention to a detail by deciding where it sits, what surrounds it and how it moves. Both choices guide what you notice first and what you connect next.", size=10.5, leading=14, after=6)
    pdf.text(f"Watch {timed(0, '0:00 to 0:28 of Composing Movement')}. Pause on the still at 0:28. These terms give you ways to describe what directs your attention.", size=10.5, leading=14, after=6)
    pdf.compose_terms()
    pdf.y -= 6
    pdf.still(image, height=183)
    pdf.text(f"<i>Ran</i> at {timed(28, '0:28 in Composing Movement')}. Akira Kurosawa, 1985.", size=9, leading=12, after=4, colour=MUTED)
    pdf.text(f"<b>5. </b>{escape(re.sub(r'^5[.] ', '', prompt['frame']))}", after=4)
    pdf.text(f"<b>6. Movement.</b> Replay {timed(25, '0:25 to 0:31')}. {escape(re.sub(r'^6[.] ', '', prompt['motion']))}", after=4)

    pdf.header("What movement adds", "Use the short excerpts in the video essay to answer the questions.")
    pdf.question("7.", "Movement", f"Watch the examples from {timed(76, '1:16 to 4:10')}. For each kind of movement, name one example and explain what it helps you notice.")
    examples = [
        ("Setting", 76, "What does moving weather add while people stay still?"),
        ("Group", 113, "What do you learn when people gather or spread out?"),
        ("Individual", 146, "What can you infer from how someone moves?"),
        ("Camera", 181, "What does the camera reveal as it moves?"),
        ("Cut", 215, "A cut switches between shots. What action can you follow from one shot to the next?"),
    ]
    for title, seconds, question in examples:
        pdf.text(f"{timed(seconds, f'{seconds // 60}:{seconds % 60:02d}')} <b>{title}.</b> {question}", size=10.5, leading=13.5, after=5)
    pdf.heading("Test an inference")
    pdf.text(f"<b>8. Inference.</b> Inference means working something out from clues. Watch {timed(254, '4:14 to 4:30 in Seven Samurai')}. What do you think happened? Which detail led you there?")
    pdf.text(f"<b>9. Reconsidering a judgment.</b> Start Zhou’s comparison at {timed(271, '4:31')}. After hearing him, would you change your first reading? Which detail would you use to support it now?")
    pdf.text(f"<b>10. Camera movement.</b> Replay {timed(287, 'The Avengers from 4:47')}. Choose one camera move. What would change if the camera stayed still?")
    pdf.text(f"<b>11. Cutting on action.</b> Replay {timed(328, 'Seven Samurai from 5:28')}. Follow the flag across the cut. Where does it lead your eye?")
    pdf.text(f"<b>12. Applying the idea.</b> Watch {timed(435, '7:15 to 7:25')} with the sound off. What moves and what stays still? Explain what one of those choices tells you. You can pick another shot {timed(372, 'from 6:12 onward')} or use this description from 1:16: people stay still while rain moves behind them.")

    pdf.header("How the arrow changes", "Write after you have watched both clips and replayed the shot.")
    pdf.text("<b>Motif (LD)</b> is a detail that recurs. <b>Symbolism (LD)</b> is when a detail stands for an idea. Follow the same detail across all three moments and ask what it stands for in each one.")
    pdf.question("13.", "Symbolism (LD)", escape(re.sub(r"^13\. Symbolism \(LD\)\.\s*", "", final)), after=10)
    pdf.text("Write at least <b>six complete sentences</b>. Use one precise detail from each moment, and explain how the way the final shot is filmed affects what the arrow means.")
    for label, detail in [
        ("Meaning", "I explained how the arrow’s meaning changes."),
        ("Evidence", "I used a specific detail from each of the three moments."),
        ("Reasoning", "I explained how a filmmaking choice shapes the meaning of the final shot."),
        ("Revision", "Replay one moment and improve a sentence by adding a precise detail or explaining a connection. Keep the original sentence, the revised sentence and what the replay helped you notice."),
    ]:
        pdf.text(keyed(label, detail), size=10.8, leading=14.5, after=5)
    pdf.heading("Sources", 16)
    for label, url in [
        ("Ran arrow scene | Akira Kurosawa, 1985", SCENE),
        ("Akira Kurosawa: Composing Movement | Every Frame a Painting", ESSAY),
        ("Ran | The Criterion Collection", CRITERION),
        ("Notes on Ran and the three arrows | Turner Classic Movies", TCM),
    ]:
        pdf.text(f"{link(url, label)}<br/>{escape(url)}", size=9.2, leading=12, after=7)

def render_teacher(pdf, tree):
    pdf.header("Teacher guide", "Two classes of 45 and 50 minutes, or a short tutoring session.", label="Teacher copy")
    pdf.text("<b>For tutoring.</b> Use the arrow scene, the still and the replay. Invite an oral explanation or have the student write question 13. For a class that already knows the scene, begin with the 0:28 still or the film comparison.")
    pdf.text("<b>Before class.</b> Cue the first clip before projecting to hide the YouTube title. Pause around 0:58 as the blue prince takes the bundle. Discuss the prediction, then resume and stop at 1:04. The upload adds a meme at about 1:05. If using the print packet, hand out page 1 first and wait to show page 2. Keep the guide for the teacher.")
    titles = (
        ("Class 1 | The arrow and its meaning", "lesson-one-title", 1),
        ("Class 2 | Film movement and inference", "lesson-two-title", 6),
    )
    for label, section, first in titles:
        pdf.heading(label)
        items = tree.xpath(f"//section[@aria-labelledby='{section}']/ol/li")
        for i, item in enumerate(items, start=first):
            time, body = re.split(r"(?<= min\.)\s", clean(item.text_content()), maxsplit=1)
            pdf.text(f"<b>{i}. {escape(time)}</b> {escape(body)}", size=10.3, leading=13.2, after=4)

    pdf.header("What to listen for", "Use these notes after students have offered their own readings.")
    pdf.text("<b>How the symbol evolves.</b> In the demonstration, the bundle stands for an ideal of strength through unity. The public break turns it into evidence that enforced unity can fail. In the later shot, the arrow becomes something threatening. Its path makes it look as if it crosses the father’s head, so his lesson can seem to come back to haunt him.")
    pdf.text("<b>Foreshadowing within the scene (LD).</b> Separate the clue before the bend from what the break may foreshadow beyond the clip. Ask for a particular gesture, line or placement, and accept a different reading if students can defend it.")
    pdf.text("<b>Situational irony (LD)</b> is a reversal where what happens undercuts what was expected. Here the father teaches strength through the arrows, then an arrow seems to turn against him. The alignment invites a reading. Treat the apparent path through his head as a visual reading of the shot.")
    pdf.text("<b>Testing the analogy (LD).</b> The same test conditions matter when comparing one arrow and a bundle. One broken bundle can refute a claim that it is unbreakable. It takes a fair comparison to show whether it is less or more difficult to break than one arrow.")
    pdf.text("<b>Testing Zhou’s interpretation.</b> At 4:31 Zhou points to wind and stationary people. At 4:47 he contrasts a gliding camera with speech that does much of the explaining. Replay the flag around 5:28 and ask whether each movement adds information, directs attention or changes the mood. A student can disagree with Zhou by pointing to what a specific movement adds.")
    pdf.heading("Assess the paragraph")
    pdf.text("<b>Claim.</b> Explains the change in the arrow’s meaning. <b>Evidence.</b> Uses a distinct detail from each moment. <b>Analysis.</b> Explains a specific filmmaking choice in the final shot. Collect the original and revised sentence if you are assessing revision.")
    pdf.text(f"ENG4U D1.2 and D2.2 (media meaning and conventions), C1.3 (selecting evidence) and C2.6 (revision). {link(CURRICULUM, 'Ontario English curriculum')}", size=10.2, leading=14, after=10)
    pdf.text("Online notes can be downloaded as PDF or Word or copied into another document. A separate blank worksheet is available for handwriting.", width=335, size=10.3, leading=14, after=6)
    pdf.qr()

    sections = tree.xpath("//section[@aria-labelledby='prompt-bank-title']/details")
    assert len(sections) == 4
    for offset in (0, 2):
        pdf.header("Discussion questions", "Choose the questions that support the reading students are working on.")
        for detail in sections[offset: offset + 2]:
            title = clean(detail.xpath("./summary")[0].text_content())
            title = re.sub(r"\s*\(\d+ to \d+\)$", "", title)
            pdf.heading(title, pad=4)
            ol = detail.xpath("./ol")[0]
            start = int(ol.get("start", "1"))
            for i, item in enumerate(ol.xpath("./li"), start=start):
                label = clean(item.xpath("./strong")[0].text_content())
                body = clean(item.text_content())[len(label):].strip()
                pdf.text(f"<b>{i}. {escape(label)}</b> {escape(body)}", size=10.25, leading=13.3, after=4)

def render_worksheet(pdf, image, student_tree):
    prompt, final = source_labels(student_tree)
    pdf.header("The three arrows", "Use this worksheet after viewing each assigned excerpt.", label="Worksheet")
    pdf.text("Name _____________________________________     Date __________________")
    pdf.heading("Watch the scene")
    pdf.text(f"{link(SCENE, 'Ran: the three arrows')} | Pause around 0:58 when the blue prince takes the bundle. Resume for the break and stop at 1:04.")
    pdf.text(f"<b>1. </b>{escape(re.sub(r'^1[.] ', '', prompt['claim']))}")
    pdf.rest_lines(2, 16)
    pdf.source_question("2.", "Prediction", prompt["prediction"])
    pdf.rest_lines(2, 16)
    pdf.heading("After the scene")
    pdf.source_question("3.", "Counterexample", prompt["break"])
    pdf.rest_lines(2, 16)
    pdf.text(escape(prompt["scene-hint"]))
    pdf.rest_lines(2, 16)
    pdf.source_question("4b.", "Foreshadowing (LD)", prompt["foreshadowing"])
    pdf.rest_lines(2, 16)

    pdf.header("From still to motion")
    pdf.text(f"Stop the essay at {timed(28, '0:28')} and replay {timed(25, '0:25 to 0:31')}.")
    pdf.still(image, height=135)
    pdf.text(f"<i>Ran</i> at {timed(28, '0:28 in Composing Movement')}.", size=9, leading=11, after=6)
    pdf.text(escape(prompt["frame"]))
    pdf.rest_lines(3, 21)
    pdf.source_question("6.", "Movement", prompt["motion"])
    pdf.rest_lines(3, 21)
    pdf.question("7.", "Five kinds of movement", f"What does each example from {timed(76, '1:16 to 4:10')} help you notice?")
    for label in ["Setting", "Group", "Individual", "Camera", "Across a cut"]:
        pdf.text(label, size=10, leading=13, after=0)
        pdf.rest_lines(1, 15)

    pdf.header("Compare the clips")
    for number, principle, response in [
        (8, "Inference", f"At {timed(254, '4:14 in Seven Samurai')}, what do you think happened and which detail led you there?"),
        (9, "Reconsidering a judgment", f"After hearing Zhou at {timed(271, '4:31')}, what changed in your reading and why?"),
        (10, "Camera movement", f"In {timed(287, 'The Avengers at 4:47')}, what would change if the camera stayed still?"),
        (11, "Cutting on action", f"At {timed(328, '5:28')}, where does the flag lead your eye across the cut?"),
        (12, "Applying the idea", f"At {timed(435, '7:15 to 7:25')}, what moves or stays still, and what does that tell you?"),
    ]:
        pdf.question(f"{number}.", principle, response)
        pdf.rest_lines(3, 21)
    if pdf.y + 8 < 207:
        raise ValueError(f"Worksheet QR overlaps writing space at {pdf.y:.1f}")
    pdf.qr()

    pdf.header("How the arrow changes")
    pdf.question("13.", "Symbolism (LD)", escape(re.sub(r"^13\. Symbolism \(LD\)\.\s*", "", final)))
    pdf.text("Write at least six complete sentences. Use a detail from each moment and explain how a filmmaking choice in the final shot affects the meaning.")
    pdf.rest_lines(14, 22)
    pdf.text(keyed("Revision", escape(prompt["paragraph-revision"])))
    pdf.rest_lines(3, 20)

def main():
    global OUT
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=ROOT / "private-modules/1")
    parser.add_argument("--output", type=Path, default=OUT)
    parser.add_argument("--use-existing-worksheet", action="store_true")
    options = parser.parse_args()
    OUT = options.output
    assert len({WIDTH, HEIGHT}) == 2
    source = options.source
    student = html.parse(str(source / "index.html"))
    teacher = html.parse(str(source / "teacher.html"))
    image = source / "images/ran-at-028.png"
    OUT.mkdir(parents=True, exist_ok=True)
    student_pdf = LessonPDF("ran-lesson.pdf", "Student handout")
    render_student(student_pdf, image, student)
    student_pdf.write()
    teacher_pdf = LessonPDF("ran-teacher.pdf", "Complete module")
    render_student(teacher_pdf, image, student)
    render_teacher(teacher_pdf, teacher)
    teacher_pdf.write()
    if not options.use_existing_worksheet:
        worksheet = LessonPDF("ran-worksheet.pdf", "Worksheet")
        render_worksheet(worksheet, image, student)
        worksheet.write()

if __name__ == "__main__":
    main()
