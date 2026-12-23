"""Package the built single-entry Vite app and local engine for private file:// use."""
import base64
import html
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
engine = root / 'public/engine'


def encoded(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')


def script(code):
    return '<script>' + code.replace('</script', '<\\/script') + '</script>'


page = (dist / 'index.html').read_text()
js, = (dist / 'assets').glob('*.js')
css, = (dist / 'assets').glob('*.css')
page = re.sub(r'<script type="module"[^>]*></script>', '', page)
page = re.sub(r'<link rel="stylesheet"[^>]*>', lambda _: '<style>' + css.read_text() + '</style>', page)
files = sorted(engine.glob('*LICENSE.txt')) + [
    root / 'node_modules' / name / 'LICENSE' for name in ('react', 'react-dom', 'scheduler')
]
licenses = '\n'.join(str(f.name) + '\n' + f.read_text() for f in files)
page = page.replace('</body>', (
    '<details style="margin:2em"><summary>Software notices</summary>'
    '<pre style="white-space:pre-wrap">' + html.escape(licenses) + '</pre></details>'
    + script((engine / 'wasm_exec.js').read_text())
    + script('window.embeddedPlayer="' + encoded(engine / 'player.gz') + '"')
    + script(js.read_text()) + '</body>'
))
page = page.replace('./crest.svg', 'data:image/svg+xml;base64,' + encoded(dist / 'crest.svg'))
Path(sys.argv[1]).write_text(page)
