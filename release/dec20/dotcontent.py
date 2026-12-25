"""Narrow, repeatable public-page edits from the 20 December Mega CL.

Call apply() on a single rendered root, e.g. apply(Path("public")).
Absence or an unrecognised upstream layout leaves the page unchanged.
"""
import hashlib
import json
from pathlib import Path
import re


_ACTORS = ('Tobey Maguire', 'Andrew Garfield', 'Tom Holland')
_FIRST = ('Lucky Strike took its business elsewhere. Don later said the agency would '
          'turn down future tobacco work. Have students write a headline for each '
          'decision. Then ask what a reader could infer about who ended the original '
          'deal if they saw only Don’s headline.')
_GALLERY = 'modules/aparthistory/gallery/'
_BOOKS = 'teacherresources/ela/ela-pd-british/'
_NOVEL = 'frankenstein-1831-standard-text-bf0e7104/'
_TITLES = 'Frankenstein (1831 standard text)'
_GUIDE = 'teacherresources/quests/l-71/index.html'
_PERSONALITY = 'polymythpersonalitytest/'
_GROUP = 'A human referee resolves the group’s orders. Agree on roles and the time between turns.'
_SOLO = ('The AI plays the other groups and makes rulings within the limits you agreed. '
         'Any ruling outside those limits waits for agreement.')
_TRIAL = {
    'en': ('Request a free trial class', 'Request a free 80-minute trial class',
           'Tell me what the student would like to work on. I’ll get in touch to arrange a time.',
           'I received your trial request.', 'I’ll reply by email to arrange the free 80-minute trial class.',
           'The trial is free. You can decide whether to enrol afterwards.', 'Type of request'),
    'fr': ('Demander un cours d’essai gratuit', 'Demander un cours d’essai gratuit de 80 minutes',
           'Indiquez ce que l’élève aimerait travailler. Je vous contacterai pour convenir d’une heure.',
           'J’ai reçu votre demande de cours d’essai.', 'Je vous écrirai pour fixer la date du cours d’essai gratuit de 80 minutes.',
           'Le cours d’essai est gratuit. Vous pourrez décider ensuite de vous inscrire.', 'Type de demande'),
    'zh-Hans': ('申请免费试课', '申请 80 分钟免费试课', '请告诉我学生想学习什么。我会联系您安排时间。',
                '已收到您的试课申请。', '我会通过电子邮件与您约定 80 分钟免费试课的时间。',
                '试课免费，您可以在试课后决定是否报名。', '申请类型'),
    'zh-Hant': ('申請免費試課', '申請 80 分鐘免費試課', '請告訴我學生想學習什麼。我會聯絡您安排時間。',
                '已收到您的試課申請。', '我會透過電子郵件與您約定 80 分鐘免費試課的時間。',
                '試課免費，您可以在試課後決定是否報名。', '申請類型'),
    'fa': ('درخواست کلاس آزمایشی رایگان', 'درخواست کلاس آزمایشی رایگان ۸۰ دقیقه‌ای',
           'لطفاً بگویید دانش‌آموز می‌خواهد روی چه موضوعی کار کند. برای تعیین زمان با شما تماس می‌گیرم.',
           'درخواست کلاس آزمایشی شما را دریافت کردم.', 'برای تعیین زمان کلاس آزمایشی رایگان ۸۰ دقیقه‌ای به شما ایمیل می‌زنم.',
           'کلاس آزمایشی رایگان است. پس از آن می‌توانید دربارهٔ ثبت‌نام تصمیم بگیرید.', 'نوع درخواست'),
}
_TUTORING = (
    ('One additional trial class is free before enrolment.', 'One additional 80-minute trial class is free before enrolment.'),
    ('plus one free trial class before enrolment.', 'plus one free 80-minute trial class before enrolment.'),
    ('Request a free trial class', 'Request a free 80-minute trial class'),
    ('Un cours d’essai supplémentaire est offert avant l’inscription.', 'Un cours d’essai gratuit de 80 minutes est offert avant l’inscription.'),
    ('报名前另有一堂免费试课。', '报名前另有一堂 80 分钟的免费试课。'),
    ('報名前另有一堂免費試課。', '報名前另有一堂 80 分鐘的免費試課。'),
    ('یک جلسهٔ آزمایشی جداگانه پیش از ثبت‌نام رایگان است.', 'یک جلسهٔ آزمایشی جداگانهٔ ۸۰ دقیقه‌ای پیش از ثبت‌نام رایگان است.'),
)


def _replace(s, pairs):
    for old, new in pairs:
        s = s.replace(old, new)
    return s


def _guide(s):
    # Preserve the later v187 guide, the guild case and the student version.
    if 'Lucky Strike took its business elsewhere' in s and 'same action' not in s:
        return s
    return re.sub(r'(<p class="guide">)[^<]*\bsame action\b[^<]*?(?=</p>)',
                  lambda m: m[1] + _FIRST, s, count=1)


def _novel(s, mode):
    # Replace the exact URL, never the matching prefix in #844 or any 1818 card.
    old = 'https://www.gutenberg.org/ebooks/84"'
    new = 'https://www.gutenberg.org/ebooks/42324"'
    if mode == 'finder':
        return re.sub(r'<a\b[^>]*\bdata-resource-id="TR-0184"[^>]*>',
                      lambda m: m[0].replace(old, new), s)
    if mode == 'collection':
        return re.sub(r'<article\b[^>]*>.*?</article>', lambda m:
                      m[0].replace(old, new) if _NOVEL in m[0] and _TITLES in m[0] else m[0], s, flags=re.S)
    return s.replace(old, new) if _TITLES in s and _NOVEL in s else s


def _intake(s, lang):
    old, label, *rest = _TRIAL[lang]
    direction = 'rtl' if lang == 'fa' else 'ltr'
    s = s.replace('>' + old + '</option>', '>' + label + '</option>')
    # Scope wording to the trial branch. Preserve offer, form and payment logic.
    match = re.search(r'var trialCopy\s*=\s*\{[^{}]*\};', s)
    if not match or 'trial: "Request a free trial class"' not in match[0]:
        return s
    sub = match[0]
    for key, value in zip(('trial','intro','sent','next','no_payment','route'), [label, *rest]):
        p = re.compile(r'(?m)^(\s*'+key+r':\s*)"[^"\n]*"')
        if not p.search(sub):
            return s
        sub = p.sub(lambda m: m[1]+json.dumps(value, ensure_ascii=False), sub, count=1)
    s = s[:match.start()] + sub + s[match.end():]
    for elem in ('trialHeading', 'trialIntro'):
        s = s.replace(elem+'.lang = "en";', elem+'.lang = "'+lang+'";')
        s = s.replace(elem+'.dir = "ltr";', elem+'.dir = "'+direction+'";')
    s = s.replace("var receiptLang = isTrialRoute() ? 'en'", "var receiptLang = isTrialRoute() ? '"+lang+"'")
    s = s.replace("var receiptDir = isTrialRoute() ? 'ltr'", "var receiptDir = isTrialRoute() ? '"+direction+"'")
    return s.replace("trialCopy.trial]);\n      box.lastElementChild.lang = 'en';\n      box.lastElementChild.dir = 'ltr';",
                     "trialCopy.trial]);\n      box.lastElementChild.lang = '"+lang+"';\n      box.lastElementChild.dir = '"+direction+"';")


def _film(s):
    # The 5.6 atlas already uses the character's name. Only change old static headings.
    for actor in _ACTORS:
        s = re.sub(r'(<h([1-6])\b[^>]*>\s*)'+re.escape(actor)+r'(?=\s*</h\2>)',
                   lambda m: m[1] + 'Peter Parker · played by ' + actor, s)
    return s


def _gallery(s):
    # Add only whole printed years on CE labels. Retain existing chronological
    # matches, indexed ranges and the historic record 726 exception.
    anchor = 'return year > 0 && (expansion?.sortYears[work.id] === target ||'
    if 'const printedCE =' in s or s.count(anchor) != 1:
        return s
    return s.replace(anchor, r"""const printedCE = target > 0 && !/\bB\.?\s*C\.?E?\b/i.test(work.date) &&
          (work.date.replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\b\d{3,5}\b/g) || []).includes(String(year));
        return year > 0 && (printedCE || expansion?.sortYears[work.id] === target ||""")


def _game(s):
    return _replace(s, (
        ('Agree the setting, roles, decision interval, and referee.', _GROUP),
        ('Choose your remit and agree how the trial will be guided.', _SOLO),
    ))


def _setup(s):
    return _replace(s, (
        ('Choose how you will play, then agree on the setting, referee, and AI role before making decisions. The current rules and pregame prompts are available for a human referee trial.',
         'Agree on the setting and roles before you start. A human referee runs group play. In solo play, the AI plays the other groups and makes rulings within the agreed limits. This page helps you prepare without starting or changing a campaign.'),
        ('Set up a group trial with a human referee, prepare a solo trial with an AI referee, or pick up a saved campaign. This page gives you the steps and rules. It does not run the campaign.',
         'In group play, a human referee resolves the players’ orders. In solo play, the AI plays the other groups and makes rulings within the limits you agreed. You can prepare a trial or learn how to resume a saved campaign here. Choosing a setup or trying a rehearsal leaves your campaigns unchanged.'),
    ))


def _map(s):
    old = '<a href="/games/#dominus-mundi">Game materials</a></nav>'
    sep = ' <span aria-hidden="true">·</span> '
    if '#solo-setup' in s or '#group-setup' in s:
        return s
    return s.replace(old, old[:-6] + sep +
                     '<a href="/dominusmundi/#group-setup">Group setup with a human referee</a>' + sep +
                     '<a href="/dominusmundi/#solo-setup">Solo setup with agreed AI rulings</a></nav>', 1)


def apply(root):
    """Update only selected public files directly below root and return path status."""
    root = Path(root)
    result = {'changed': [], 'unchanged': [], 'missing': []}

    def edit(rel, transform):
        path = root / rel
        if not path.is_file() or not path.resolve().is_relative_to(root.resolve()):
            result['missing'].append(rel)
            return None
        before = path.read_bytes()
        after = transform(before.decode('utf-8')).encode('utf-8')
        if after != before:
            path.write_bytes(after)
            result['changed'].append(rel)
        else:
            result['unchanged'].append(rel)
        return after

    edit(_GUIDE, _guide)
    for path, mode in (('teacherresources/', 'finder'), (_BOOKS, 'collection'), (_BOOKS+_NOVEL, 'detail')):
        edit(path+'index.html', lambda s: _novel(s, mode))
    from film_evidence import film_landing, film_pilot, film_index
    edit(_PERSONALITY+'index.html', lambda s: film_landing(_film(s)))
    js = edit(_PERSONALITY+'pilot/pilot.js', film_pilot)
    assert js is not None, 'Missing reviewed personality pilot'
    assert edit(_PERSONALITY+'pilot/index.html', film_index) is not None, 'Missing pilot entry page' 
    for lang in _TRIAL:
        prefix = 'leizu/' + (lang.lower()+'/' if lang != 'en' else '')
        edit(prefix+'intake/index.html', lambda s: _intake(s, lang))
        edit(prefix+'toronto-tutoring/index.html', lambda s: _replace(s, _TUTORING))
    js = edit(_GALLERY+'gallery.js', _gallery)
    if js and b'const printedCE =' in js:
        signature = hashlib.sha256(js).hexdigest()[:12]
        edit(_GALLERY+'index.html', lambda s: re.sub(r'(?<=src="gallery\.js\?v=)[0-9a-f]{12}(?=")', signature, s)
             .replace('A year with BCE or CE matches timeline years and indexed ranges where available.',
                      'Search with BCE or CE for timeline years and indexed ranges. A search such as 1541 CE also finds that year printed on the Sistine Chapel label.'))
    edit('dominusmundi/index.html', _setup)
    edit('dominusmundi/mindmap/index.html', _map)
    edit('games/index.html', _game)
    edit('games/catalog.json', _game)
    return result
