from dataclasses import dataclass
from html import escape
from argparse import ArgumentParser
import json
from pathlib import Path
import re
from urllib.parse import parse_qs, urlencode, urlsplit, urlunsplit

from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import ImageReader
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parent
ENGLISH = "https://www.edu.gov.on.ca/eng/curriculum/secondary/english1112currb.pdf#page=106"
IB = "https://ibo.org/programmes/diploma-programme/curriculum/language-and-literature/language-a-language-and-literature/"
CIVICS = "https://www.dcp.edu.gov.on.ca/en/curriculum/canadian-and-world-studies/courses/chv2o/b/b1"
def qr_destination(lesson):
    return f"https://seminarschools.com/modules/{lesson.id}/"

@dataclass
class Lesson:
    id: int
    title: str
    work: str
    description: str
    watch: str
    reveal: str
    source_links: list
    curriculum: list
    start_seconds: int | None = None
    end_seconds: int | None = None
    reading: str = ""

LESSONS = [
    Lesson(
        2, "It’s Toasted", "Mad Men",
        "Follow how Don turns an ordinary production detail into a selling point.",
        "An advertising agency is trying to keep a cigarette company as a client. Watch from 1:06 to 2:04. Listen for the client’s objection and Don’s reply.",
        "Find the Lucky Strike slogan in the June 1917 newspaper ad linked below. The ad ran decades before the meeting depicted in the episode.",
        [("June 1917 Lucky Strike ad, page 6", "https://www.njhistorical.org/uploads/Red_Bank/Newspapers/Red_Bank_Register/1910s/1917/1917-06-06.pdf#page=6"),
         ("Stanford’s Lucky Strike ad archive", "https://tobacco.stanford.edu/cigarettes/fresh-pure-natural-toasted/its-toasted/")],
        [("Ontario ENG4U Media Studies", ENGLISH), ("IB DP Language A language and literature", IB)],
        66, 124,
    ),
    Lesson(
        3, "The finish line", "Children of Heaven",
        "Compare what the crowd sees at the finish line with what Ali sees.",
        "Ali is running a school race. Stop around 4:14 when the adults gather at the finish. Use the player below or the scene description. If you open YouTube, leave its description closed until after Question 3.",
        "Ali lost his sister’s school shoes and the two have been sharing a pair. Third prize is the pair of sneakers he wants to take home. Just after this excerpt, Ali asks if he came third and learns he finished first.",
        [("Miramax film synopsis", "https://www.miramax.com/movie/children-of-heaven/")],
        [("Ontario ENG4U Media Studies", ENGLISH), ("IB DP Language A language and literature", IB)],
        end_seconds=254,
    ),
    Lesson(
        4, "What gets written on the board", "Derry Girls",
        "Watch what the facilitator asks for and what the pupils put on the board.",
        "Two schools are sharing a workshop. Watch from 1:17 to 2:57. Listen for what the facilitator asks for and track what gets written down.",
        "In 1989 Northern Ireland set out a legal framework for integrated schools, where Protestant and Catholic pupils could learn together. The pupils in this scene meet for a short workshop. Integrated schooling changes who shares lessons over time.",
        [("Northern Ireland Department of Education, integrated education history",
          "https://www.education-ni.gov.uk/sites/default/files/2025-06/Vision%202030%20A%20Strategy%20for%20Integrated%20Education%202025%20to%202030.PDF#page=5")],
        [("Ontario ENG4U Media Studies", ENGLISH), ("Ontario Civics CHV2O B1", CIVICS), ("IB DP Language A language and literature", IB)],
        77, 177,
    ),
]

def markup(text):
    parsed = escape(text, quote=False)
    parsed = re.sub(r"\[([^\]]+)\]\((https?://[^\s)]+)\)",
                    lambda m: f'<a href="{escape(m[2], quote=True)}">{m[1]}</a>', parsed)
    parsed = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", parsed)
    return re.sub(r"\*([^*\n]+)\*", r"<i>\1</i>", parsed)

def link(url, label, attributes=""):
    return f'<a href="{escape(url)}"{attributes}>{escape(label)}</a>'

def extract_lesson(lesson, section):
    lesson.clip_label, lesson.clip_url = re.search(r"\*\*Watch\*\* \[([^\]]+)\]\((https://[^)]+)\)", section).groups()
    lesson.clip_id = lesson.clip_url.partition("v=")[2]
    lesson.cue = section.split("**Watch** ", 1)[1].split("\n", 1)[0]
    lesson.reading = section.split("**Read the scene.** ", 1)[1].split("\n", 1)[0]
    lesson.context = section.split("**After Question 3.** ", 1)[1].split("\n", 1)[0]
    lesson.questions = re.findall(r"^([1-5]\. .+)$", section, re.MULTILINE)
    lesson.assignment = section.split("**Write.** ", 1)[1].split("\n", 1)[0]
    lesson.guide = section.split("**Teacher note.** ", 1)[1].split("\n", 1)[0]
    guide_head, guide_tail = re.split(r"(?<=\.)\s+(?=(?:The )?\[(?:pilot script|Journeys|The British))", lesson.guide, maxsplit=1)
    lesson.guide = guide_head
    lesson.verification = guide_tail
    lesson.fit = section.split("**Course fit.** ", 1)[1].split("\n", 1)[0]
    lesson.alternatives = []
    lesson.comparisons = []
    assert len(lesson.questions) == 5 and [q[0] for q in lesson.questions] == list("12345")

def configure_clip(lesson):
    url = urlsplit(lesson.clip_url)
    query = parse_qs(url.query)
    lesson.clip_id = query['v'][0]
    assert re.fullmatch(r"[a-zA-Z0-9_-]{11}", lesson.clip_id)
    if lesson.start_seconds is not None:
        query['t'] = [f"{lesson.start_seconds}s"]
    lesson.timed_url = urlunsplit(url._replace(query=urlencode(query, doseq=True)))
    lesson.clip_attributes = ""
    for key, value in (("start", lesson.start_seconds), ("end", lesson.end_seconds)):
        if value is not None:
            lesson.clip_attributes += f' data-clip-{key}="{int(value)}"'

def lesson_from_record(record):
    lesson = Lesson(**{key: value for key, value in record.items() if key in Lesson.__dataclass_fields__})
    for key in ('clip_url', 'clip_label', 'questions', 'assignment', 'fit'):
        setattr(lesson, key, record[key])
    lesson.cue = f"{lesson.watch} [{lesson.clip_label}]({lesson.clip_url})."
    lesson.context = lesson.reveal
    lesson.guide = record['teacher_guide']
    lesson.verification = record['teacher_verification']
    lesson.alternatives = record.get('alternatives', [])
    lesson.comparisons = [(clip['clip_label'], clip['clip_url']) for clip in record.get('additional_clips', [])]
    assert len(lesson.questions) == 5 and [q[0] for q in lesson.questions] == list('12345')
    return lesson

def page(lesson, teacher, content):
    title = f"{lesson.work} | {lesson.title}" + (" | Teacher guide" if teacher else "")
    scripts = '' if teacher else """  <script src="../pilot-notes.js" defer></script>
  <script type="module" src="../assets/pilot-exports.js"></script>
"""
    track = '<a href="index.html">Student lesson</a>' if teacher else '<a href="#write">Final paragraph</a>'
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <meta name="description" content="{escape(lesson.description)}">
  <title>{escape(title)}</title>
  <link rel="stylesheet" href="../1/styles.css">
  <link rel="stylesheet" href="../pilot.css">
{scripts.rstrip()}
</head>
<body data-module-id="{lesson.id}" data-module-title="{escape(lesson.work)}">
  <a class="skip-link" href="#lesson">Skip to the lesson</a>
  <header class="site-header">
    <div class="frame header-inner">
      <a class="course-name" href="../">Teaching modules</a>
      {track}
    </div>
  </header>
  <main id="lesson" class="frame reading pilot-main" tabindex="-1">
{content}
  </main>
  <footer class="frame reading pilot-footer">
    <span>Seminar Schools</span>
    <a href="{qr_destination(lesson)}"><img src="../assets/qr/module-{lesson.id}.png" width="54" height="54" alt="Open this lesson"></a>
  </footer>
</body>
</html>
"""

def heading(lesson, teacher):
    label = "Teacher guide" if teacher else "Student lesson"
    return f"""    <div class="section-heading">
      <p class="pilot-work"><cite>{escape(lesson.work)}</cite> · {label}</p>
      <h1>{escape(lesson.title)}</h1>
      <p>{escape(lesson.description)}</p>
    </div>"""

def field(lesson, number):
    prompt = markup(lesson.questions[number - 1])
    return f"""      <label for="q{number}">{prompt}</label>
      <textarea id="q{number}" name="q{number}" rows="2" data-note></textarea>"""

def source_list(collection, attributes=""):
    return "".join(f"        <li>{link(url, label, attributes)}</li>\n" for label, url in collection).rstrip()

def scene_reading(lesson):
    if not lesson.reading:
        return ""
    return f"""
      <details class="disclosure">
        <summary>Read the scene</summary>
        <p>{markup(lesson.reading)}</p>
      </details>"""

def student_html(lesson):
    prompt_heading = "After watching or reading" if lesson.reading else "After watching"
    clip_link = link(lesson.timed_url, "Watch on YouTube", ' target="_blank" rel="noopener" data-source-link')
    alternatives = source_list(lesson.alternatives, ' data-source-link')
    if alternatives:
        alternatives = f"\n      <ul>\n{alternatives}\n      </ul>"
    reveal_sources = source_list([*lesson.comparisons, *lesson.source_links], ' data-source-link') if lesson.id != 3 else ""
    sources = f"\n      <ul>\n{reveal_sources}\n      </ul>" if reveal_sources else ""
    earlier = "\n".join(
        f'          <dt hidden>{markup(prompt)}</dt><dd data-note-for="q{index + 1}" hidden></dd>'
        for index, prompt in enumerate(lesson.questions)
    )
    return page(lesson, False, f"""{heading(lesson, False)}
    <section aria-labelledby="watch-heading">
      <h2 id="watch-heading">Watch</h2>
      <p class="pilot-intro">{escape(lesson.watch)}</p>
      <figure class="clip pilot-clip" data-pilot-video="{lesson.clip_id}"{lesson.clip_attributes}>
        <div class="clip-player" data-video-screen hidden>
          <button type="button" class="clip-play" data-video-play><span class="play-symbol" aria-hidden="true"></span>Play here</button>
        </div>
        <figcaption><cite>{escape(lesson.work)}</cite>{clip_link}</figcaption>
      </figure>{alternatives}{scene_reading(lesson)}
    </section>
    <section class="work-panel" id="look" aria-labelledby="look-heading">
      <h2 id="look-heading">{prompt_heading}</h2>
{field(lesson, 1)}
{field(lesson, 2)}
{field(lesson, 3)}
    </section>
    <details class="disclosure pilot-reveal">
      <summary>Open after Question 3</summary>
      <p>{markup(lesson.reveal)}</p>{sources}
      <div class="work-panel">
{field(lesson, 4)}
{field(lesson, 5)}
      </div>
    </details>
    <section class="work-panel" id="write" aria-labelledby="write-heading">
      <h2 id="write-heading">Final paragraph</h2>
      <details class="disclosure" data-pilot-note-preview hidden>
        <summary>Read your earlier notes</summary>
        <dl>
{earlier}
        </dl>
      </details>
      <label for="response" id="final-question">{escape(lesson.assignment)}</label>
      <textarea id="response" name="response" rows="8" data-note aria-describedby="sentence-count"></textarea>
      <p id="sentence-count" aria-live="polite">Minimum 6 complete sentences.</p>
    </section>
    <section id="notes" class="work-panel" aria-labelledby="notes-heading">
      <h2 id="notes-heading">Your notes</h2>
      <p id="save-indicator" class="pilot-intro" aria-live="polite">Notes stay in this browser. Download a copy to keep.</p>
      <div class="section-actions">
        <button type="button" class="button primary" data-export="pdf" disabled>Download notes PDF</button>
        <button type="button" class="button" data-export="word" disabled>Download notes Word</button>
        <button type="button" class="button" data-export="copy" disabled>Copy notes</button>
      </div>
      <p id="export-status" role="status" aria-live="polite"></p>
      <div id="copy-fallback" hidden>
        <label for="copy-text">Copy your notes</label>
        <textarea id="copy-text" rows="6" readonly></textarea>
      </div>
      <div class="section-actions">
        <a href="lesson.pdf" download>Complete lesson PDF</a>
        <a href="worksheet.pdf" download>Blank worksheet PDF</a>
      </div>
      <noscript><p>Use the lesson and worksheet PDFs to keep your notes.</p></noscript>
    </section>""")

def teacher_html(lesson):
    before = "".join(f"        <li>{markup(q[3:])}</li>\n" for q in lesson.questions[:3]).rstrip()
    after = "".join(f"        <li>{markup(q[3:])}</li>\n" for q in lesson.questions[3:]).rstrip()
    alternatives = source_list(lesson.alternatives)
    if alternatives:
        alternatives = f"\n      <ul>\n{alternatives}\n      </ul>"
    return page(lesson, True, f"""{heading(lesson, True)}
    <section class="work-panel" aria-labelledby="teach-heading">
      <h2 id="teach-heading">Teach the lesson</h2>
      <p>{markup(lesson.cue)}</p>{alternatives}{scene_reading(lesson)}
      <ol>
{before}
      </ol>
      <h3>After Question 3</h3>
      <p>{markup(lesson.context)}</p>
      {''.join(f'<p>{link(url, label)}</p>' for label, url in lesson.comparisons)}
      <ol start="4">
{after}
      </ol>
    </section>
    <section class="work-panel" aria-labelledby="paragraph-heading">
      <h2 id="paragraph-heading">Read the final paragraph</h2>
      <p>{escape(lesson.assignment)}</p>
      <p>{markup(lesson.guide)}</p>
      <p>{escape(lesson.fit)}</p>
      <ul>
{source_list(lesson.curriculum)}
      </ul>
    </section>
    <section class="work-panel" aria-labelledby="sources-heading">
      <h2 id="sources-heading">Sources and viewing cues</h2>
      <p>{markup(lesson.verification)}</p>
      <ul>
{source_list(lesson.source_links)}
      </ul>
      <div class="section-actions">
        <a href="teacher.pdf" download>Teacher guide PDF</a>
        <a href="lesson.pdf" download>Complete student lesson PDF</a>
        <a href="worksheet.pdf" download>Blank worksheet PDF</a>
      </div>
    </section>""")

class PrintLesson:
    margin = 44
    floor = 184
    width = 612
    height = 792
    ink = HexColor("#162a22")
    muted = HexColor("#3b5247")
    rule = HexColor("#b1c0b7")

    def __init__(self, lesson, path, kind, qr_image):
        self.lesson = lesson
        self.kind = kind
        self.footer_rule = 92 if lesson.reading else 177
        self.floor = self.footer_rule + 7
        self.qr = ImageReader(str(qr_image))
        self.canvas = Canvas(str(path), pagesize=(self.width, self.height), pageCompression=1)
        self.canvas.setTitle(f"{lesson.work} | {lesson.title} | {kind}")
        self.canvas.setAuthor("Seminar Schools")
        self.page = 0

    def start_page(self, subtitle=None):
        self.page += 1
        self.y = self.height - self.margin
        self.style(f"{escape(self.lesson.work)} · {self.kind}", "Helvetica-Bold", 10, 14, self.muted, before=0, after=9)
        heading = escape(subtitle or self.lesson.title)
        self.style(heading, "Times-Bold", 30, 32, self.ink, before=0, after=14)
        self.canvas.setStrokeColor(self.rule)
        self.canvas.line(self.margin, self.y, self.width - self.margin, self.y)
        self.y -= 10

    def end_page(self):
        self.canvas.setStrokeColor(self.rule)
        self.canvas.line(self.margin, self.footer_rule, self.width - self.margin, self.footer_rule)
        self.canvas.setFillColor(self.muted)
        self.canvas.setFont("Helvetica", 8.5)
        self.canvas.drawString(self.margin, 34, f"Seminar Schools  /  {self.lesson.work}  /  {self.page}")
        qr_size = 54
        x = self.width - self.margin - qr_size
        self.canvas.drawImage(self.qr, x, 26, qr_size, qr_size)
        self.canvas.linkURL(qr_destination(self.lesson), (x, 26, x + qr_size, 26 + qr_size), relative=0)
        self.canvas.showPage()

    def paragraph(self, text, font, size, leading, color, indent=0):
        pstyle = ParagraphStyle("content", fontName=font, fontSize=size, leading=leading, textColor=color, alignment=TA_LEFT)
        text = re.sub(r'<a href="([^"]+)">(.+?)</a>', r'<a href="\1" color="#183B34"><u>\2</u></a>', text)
        p = Paragraph(text, pstyle)
        available = self.width - 2 * self.margin - indent
        _, height = p.wrap(available, self.height)
        return p, height

    def style(self, text, font, size, leading, color, before, after, indent=0):
        p, height = self.paragraph(text, font, size, leading, color, indent)
        if self.y - before - height < self.floor:
            self.continue_page()
        self.y -= before
        if self.y - height < self.floor:
            raise ValueError(f"{self.lesson.work}: {self.kind} p{self.page} at {self.y} loses {height} for {text[:100]}")
        p.drawOn(self.canvas, self.margin + indent, self.y - height)
        self.y -= height + after

    def body(self, rich, before=0, after=7):
        self.style(rich, "Helvetica", 11, 15, self.ink, before, after)

    def mini(self, rich):
        self.style(rich, "Helvetica", 9, 12, self.muted, 0, 6)

    def source(self, label, url):
        self.mini(escape(label) + ' · ' + link(url, url))

    def heading(self, text):
        if self.y - self.floor < 73:
            self.continue_page()
        self.style(escape(text), "Helvetica-Bold", 13, 17, self.ink, 7, 4)

    def numbered(self, prompt, answer_lines=0):
        number, text = prompt.split(". ", 1)
        rich = f"<b>{number}.</b> {markup(text)}"
        _, height = self.paragraph(rich, "Helvetica", 11, 15, self.ink)
        if answer_lines and self.y - self.floor < height + 10 + answer_lines * 16:
            self.continue_page()
        self.style(rich, "Helvetica", 11, 15, self.ink, 2, 8)

    def lines(self, count):
        if self.y - self.floor < count * 16:
            self.continue_page()
        self.canvas.setStrokeColor(self.rule)
        for _ in range(count):
            self.y -= 16
            if self.y < self.floor:
                raise ValueError(f"{self.lesson.work}: {self.kind} p{self.page} answer lines overflow")
            self.canvas.line(self.margin, self.y, self.width - self.margin, self.y)
        self.y -= 9

    def continue_page(self):
        self.end_page()
        self.start_page('Continued')

    def first_part(self):
        lesson = self.lesson
        self.heading("Watch")
        primary = lesson.cue if self.kind == "Teacher guide" else lesson.watch
        self.body(markup(primary))
        self.mini(link(lesson.timed_url, lesson.timed_url))
        for label, url in lesson.alternatives:
            if lesson.id >= 22:
                self.source(label, url)
            else:
                self.mini(link(url, label))
        if lesson.reading:
            self.heading("Read the scene if the clip is unavailable")
            self.body(markup(lesson.reading))
        self.heading("After watching or reading" if lesson.reading else "After watching")
        for question in lesson.questions[:3]:
            self.numbered(question, 3 if self.kind == 'Worksheet' else 0)
            if self.kind == "Worksheet":
                self.lines(3)

    def second_part(self):
        lesson = self.lesson
        self.heading("After Question 3")
        context = lesson.context if self.kind == "Teacher guide" else lesson.reveal
        self.body(markup(context))
        for label, url in lesson.comparisons:
            self.mini(link(url, label))
            self.mini(link(url, url))
        if self.kind != "Teacher guide" and lesson.id != 3:
            for label, url in lesson.source_links:
                if lesson.id >= 22:
                    self.source(label, url)
                else:
                    self.mini(link(url, label))
        for question in lesson.questions[3:]:
            self.numbered(question, 2 if self.kind == 'Worksheet' else 0)
            if self.kind == "Worksheet":
                self.lines(2)
        rich = markup(lesson.assignment)
        _, height = self.paragraph(rich, "Helvetica", 11, 15, self.ink)
        has_writing_page = self.kind != 'Teacher guide' and self.y - self.floor < 35 + height + 7 * 16
        if has_writing_page:
            self.end_page()
            self.start_page('Final paragraph')
        else:
            self.heading("Final paragraph")
        self.body(rich)
        if self.kind != "Teacher guide":
            self.lines(16 if has_writing_page else 7)

    def teacher_guide(self):
        self.heading("Reading the work")
        self.body(markup(self.lesson.guide))
        self.body(escape(self.lesson.fit))
        if self.lesson.id >= 10:
            for label, url in self.lesson.curriculum:
                self.mini(escape(label) + ' · ' + link(url, url))

    def teacher_sources(self, add_heading=True):
        lesson = self.lesson
        if add_heading:
            self.heading("Sources and viewing cues")
        self.body(markup(lesson.verification))
        source_rows = lesson.source_links if lesson.id >= 10 else [*lesson.source_links, *lesson.curriculum]
        for label, url in source_rows:
            if lesson.id >= 10:
                self.source(label, url)
            else:
                self.mini(link(url, label))
            if 5 <= lesson.id < 10:
                self.mini(link(url, url))

    def generate(self):
        self.start_page()
        self.first_part()
        if self.kind == "Teacher guide":
            self.teacher_guide()
        self.end_page()
        self.start_page("Context and questions 4 and 5")
        self.second_part()
        if self.kind == "Teacher guide":
            separate_sources = self.lesson.id in (6, 7, 8, 9)
            if separate_sources:
                self.end_page()
                self.start_page('Sources and viewing cues')
            self.teacher_sources(add_heading=not separate_sources)
        self.end_page()
        self.canvas.save()

def main():
    arguments = ArgumentParser(description='Build the student pages, teacher pages and QR-branded PDFs from editable lesson sources.')
    arguments.add_argument('--sources', type=Path, default=ROOT.parent)
    arguments.add_argument('--output', type=Path, required=True)
    arguments.add_argument('--qr-dir', type=Path, help='Directory containing module-N.png codes with the matching lesson destinations')
    arguments.add_argument('--from-id', type=int, default=2, help='Preserve existing output below this module number')
    args = arguments.parse_args()
    sources = args.sources.resolve()
    qr_dir = args.qr_dir or sources / 'private-modules/assets/qr'
    raw_sections = re.split(r"^## (?!(?:Curriculum sources)).*$", (sources / 'Pilot_Lesson_Sources.md').read_text(), flags=re.M)[1:]
    assert len(raw_sections) == len(LESSONS)
    for lesson, section in zip(LESSONS, raw_sections):
        extract_lesson(lesson, section)
    collections = ('Five_Scene_Lessons.json', 'History_Media_Lessons.json', 'More_Scene_Lessons.json',
                   'Catalogue_Expansion_Lessons.json')
    records = [record for name in collections for record in json.loads((sources / name).read_text())]
    lessons = LESSONS + [lesson_from_record(record) for record in records]
    assert len({lesson.id for lesson in lessons}) == len(lessons)
    for lesson in lessons:
        if lesson.id < args.from_id:
            continue
        configure_clip(lesson)
        folder = args.output / str(lesson.id)
        folder.mkdir(parents=True, exist_ok=True)
        for name, html in [('index.html', student_html(lesson)), ('teacher.html', teacher_html(lesson))]:
            (folder / name).write_text('\n'.join(line.rstrip() for line in html.split('\n')))
        for name, kind in [("lesson.pdf", "Student lesson"), ("teacher.pdf", "Teacher guide"), ("worksheet.pdf", "Worksheet")]:
            PrintLesson(lesson, folder / name, kind, qr_dir / f'module-{lesson.id}.png').generate()

if __name__ == "__main__":
    main()
