"""Make a self-contained HTML review copy of the timeline and TED-Ed queue."""

import argparse
import json
from pathlib import Path


def inlined(path, css, scripts):
    text = path.read_text()
    for name in css:
        tag = f'<link rel="stylesheet" href="{name}">'
        assert text.count(tag) == 1
        text = text.replace(tag, '<style>' + (path.parent / name).read_text() + '</style>')
    for name in scripts:
        candidates = [f'<script src="{name}" defer></script>', f'<script defer src="{name}"></script>']
        tag = next(value for value in candidates if value in text)
        text = text.replace(tag, '')
        script = (path.parent / name).read_text()
        assert '</script' not in script.lower()
        text = text.replace('</body>', '<script>\n' + script + '\n</script>\n</body>')
    return text


def preview(root, destination):
    timeline = root / 'private-modules' / 'timeline'
    body = inlined(timeline / 'index.html', ['timeline.css'], ['atlas-data.js', 'timeline.js'])
    playlist = inlined(timeline / 'ted-ed' / 'index.html', ['ted.css'], ['inventory.js', 'ted.js'])
    playlist = playlist.replace('</head>', '<style>.site-header, .source-note p { display: none }</style></head>')
    encoded = json.dumps(playlist, ensure_ascii=False).replace('<', r'\u003c')
    extra_css = '''<style>
    #playlist-preview { width: min(95vw, 79rem); max-width: none; }
    #playlist-preview form { padding: .55rem .75rem; text-align: right; }
    #playlist-preview iframe { width: 100%; height: 72vh; border: 0; display: block; }
    </style>'''
    body = body.replace('<body>', '<body data-preview>').replace('</head>', extra_css + '</head>')
    body = body.replace('href="/moduletimeline"', 'href="?"').replace('href="/modules/"', 'href="https://seminarschools.com/modules/"')
    extra = '''<dialog id="playlist-preview" aria-label="TED-Ed playlist preview">
    <form method="dialog"><button>Back to timeline</button></form>
    <iframe title="TED-Ed playlist" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"></iframe>
    </dialog>
    <script id="playlist-document" type="application/json">''' + encoded + '''</script>
    <script>
    const playlistDialog = document.getElementById('playlist-preview');
    for (const id of ['nav-ted','footer-ted']) {
      document.getElementById(id).addEventListener('click', event => {
        event.preventDefault();
        const frame = playlistDialog.querySelector('iframe');
        if (!frame.srcdoc) frame.srcdoc = JSON.parse(document.getElementById('playlist-document').textContent);
        playlistDialog.showModal();
      });
    }
    </script>'''
    destination.write_text(body.replace('</body>', extra + '\n</body>'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    preview(args.root, args.output)
