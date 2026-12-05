"""Open the extracted module collection on this computer."""

import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit


PACKAGE = Path(__file__).resolve().parent
MODULES = PACKAGE / 'UPDATE_SOURCES/MODULE_TIMELINE_R30/private-modules'
ASSETS = PACKAGE / 'public'
ROUTES = json.loads((MODULES / 'timeline/route-map.json').read_text(encoding='utf-8'))


class ModulePreview(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.js': 'text/javascript'}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PACKAGE), **kwargs)

    def list_directory(self, path):
        self.send_error(404, 'Page not found')
        return None

    def send_head(self):
        url = urlsplit(self.path)
        request = unquote(url.path)
        if request == '/':
            return self.redirect('/modules/')
        if request in ('/modules', '/moduletimeline'):
            return self.redirect(request + '/' + (f'?{url.query}' if url.query else ''))
        if request.startswith('/modules/'):
            route = request.removeprefix('/modules/')
            pieces = route.strip('/').split('/')
            if len(pieces) == 1 and pieces[0] in {alias.split('/')[0] for alias in ROUTES}:
                return self.redirect('/moduletimeline/?view=links&subject=' + quote(pieces[0]))
            alias = ROUTES.get('/'.join(pieces[:2]))
            if alias and len(pieces) <= 3:
                suffix = pieces[2] if len(pieces) == 3 else ''
                target = str(alias).strip('/') + '/' + suffix
                return self.redirect('/modules/' + target + (f'?{url.query}' if url.query else ''))
            local = MODULES / route
            permitted = MODULES
        elif request.startswith('/moduletimeline/'):
            local = MODULES / 'timeline' / request.removeprefix('/moduletimeline/')
            permitted = MODULES / 'timeline'
        elif request.startswith(('/css/', '/js/', '/fonts/', '/assets/', '/img/')):
            local = ASSETS / request.lstrip('/')
            permitted = ASSETS
        elif request.startswith(('/projects/', '/campaigns/', '/teacherresources/', '/polymyth/', '/games/', '/grammarlogic/', '/aitr/', '/dominusmundi/', '/Archipelagos/')):
            tail = quote(request, safe='/') + (f'?{url.query}' if url.query else '')
            return self.redirect('https://seminarschools.com' + tail)
        else:
            self.send_error(404, 'Page not found')
            return None

        if not local.resolve().is_relative_to(permitted.resolve()):
            self.send_error(404, 'Page not found')
            return None
        if local.is_dir():
            if not request.endswith('/'):
                return self.redirect(quote(request, safe='/') + '/' + (f'?{url.query}' if url.query else ''))
            local /= 'index.html'
        if not local.is_file():
            self.send_error(404, 'Page not found')
            return None
        self.path = '/' + quote(local.relative_to(PACKAGE).as_posix(), safe='/')
        return super().send_head()

    def redirect(self, target):
        self.send_response(303)
        self.send_header('Location', target)
        self.send_header('Content-Length', '0')
        self.end_headers()
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8765)
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', args.port), ModulePreview) as server:
        print(f'Open http://127.0.0.1:{server.server_port}/modules/ in your browser.', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
