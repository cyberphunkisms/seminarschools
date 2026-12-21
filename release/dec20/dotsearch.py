"""Run on the generated public tree, after the teaching and Multiverse publishers."""
from hashlib import sha256
from pathlib import Path
import re


def change_once(text, before, after, label):
    if text.count(after) == 1 and before not in text.replace(after, ''):
        return text
    if text.count(before) != 1 or after in text:
        raise ValueError('Recheck the generated ' + label)
    return text.replace(before, after, 1)


def hub(text):
    # The production page and the integrated edition have different base URLs.
    # Native fragments move focus without requiring the catalogue script.
    section = re.search(r'<section\b[^>]*\bid=["\']find["\'][^>]*>', text)
    if not section or not re.search(r'\bid=["\']module-query["\']', text):
        raise ValueError('Missing lesson search section')
    target = '/modules/#find' if re.search(r'<base\b', text, re.I) else '#find'
    start = section[0]
    if 'tabindex=' not in start:
        start = start[:-1] + ' tabindex="-1">'
        text = text[:section.start()] + start + text[section.end():]
    if 'data-catalogue-fallback' not in text:
        subjects = '/modules/#subjects' if target.startswith('/') else '#subjects'
        fallback = ('<noscript><p data-catalogue-fallback>To find a lesson without JavaScript, '
                    f'<a href="{subjects}">browse by subject</a> or use your browser’s Find command '
                    'to look for a title on this page.</p></noscript>')
        text = text.replace(start, start + fallback, 1)
    if 'Skip to lesson search' not in text and 'Skip to subjects' in text:
        text = text.replace('Skip to subjects</a>', 'Skip to lesson search</a>', 1)
    for label in ('Skip to lesson search', 'Find a lesson or worksheet'):
        pattern = r'(<a\b[^>]*\bhref=["\'])[^"\']*(["\'][^>]*>\s*' + re.escape(label) + r'\s*</a>)'
        text, count = re.subn(pattern, lambda m: m[1] + target + m[2], text)
        if count != 1:
            raise ValueError('Recheck catalogue link ' + label)
    for destination in ('/modules/multiverse/#home', '/teacherresources/quests/#print'):
        if destination not in text:
            raise ValueError('Missing independent destination ' + destination)
    if '367 lesson cards.' not in text:
        raise ValueError('The Multiverse inventory changed. Reconcile its card count first.')
    if '/modules/multiverse/#L-HUGHES' not in text:
        text = text.replace('367 lesson cards.', '367 lesson cards. The cards cover all 366 catalogue lessons '
                            'plus one unnumbered story, <a href="/modules/multiverse/#L-HUGHES">'
                            '<cite>Thank You, Ma’am</cite></a> by Langston Hughes.', 1)
    return text


def asset_version(html, name, source):
    version = sha256(source.encode('utf-8')).hexdigest()[:12]
    pattern = r'(<script\b[^>]*\bsrc=["\']/modules/assets/' + re.escape(name) + r')(?:\?v=[\w.-]+)?(["\'])'
    html, count = re.subn(pattern, lambda m: m[1] + '?v=' + version + m[2], html)
    if count != 1:
        raise ValueError('Expected exactly one shared script reference to ' + name)
    return html


def apply(root):
    root = Path(root).resolve(strict=True)
    modules = 'modules/index.html'
    search = 'search/index.html'
    shared = 'modules/assets/lesson-search.js'
    listing = 'modules/assets/site-search.js'
    original = {}
    for key in (modules, search, shared, listing):
        path = root / key
        if path.is_symlink() or not path.resolve().is_relative_to(root):
            raise ValueError('Unexpected path ' + key)
        original[key] = path.read_bytes().decode('utf-8')
    out = dict(original)
    # A bare padded number is always a geography lookup, even beyond its
    # inventory. An explicit Lesson/Module prefix still requests a numbered item.
    out[shared] = change_once(out[shared],
        r"(!prefix && +n<=78 && (geo||/^0\d/.test(n)))",
        r"(!prefix && (/^0\d/.test(n)||(geo && +n<=78)))", 'shared number rule')
    out[listing] = change_once(out[listing],
        "more.addEventListener('click',next);", """more.addEventListener('click',event=>{
      const firstNew=list.children.length;
      next();
      if(event.detail===0 || more.hidden){
        list.children[firstNew]?.querySelector('h2 a')?.focus();
      }
    });""", 'search pagination')
    out[modules] = hub(out[modules])
    for key in (modules, search):
        out[key] = asset_version(out[key], 'lesson-search.js', out[shared])
    out[search] = asset_version(out[search], 'site-search.js', out[listing])
    for key, text in out.items():
        if text != original[key]:
            (root / key).write_bytes(text.encode('utf-8'))
    return {key: sha256(text.encode('utf-8')).hexdigest() for key, text in out.items()}
