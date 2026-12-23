#!/usr/bin/env python3
"""Packs source.html and everything it uses into prototyping-2-voice-v1.html, one file to share.
Run after editing source.html, app.js, stories.js, style.css or the audio:  python3 build.py"""
import base64, re
from pathlib import Path

here = Path(__file__).resolve().parent
TYPES = {'.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav'}
read = lambda p: (here / p).read_text(encoding='utf-8')

def script(code):
    return '<script>\n' + code.replace('</script', '<\\/script') + '\n</script>'

html = read('source.html')
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + read('style.css') + '</style>')

stories = read('stories.js')
clips = sorted(set(re.findall(r"'(audio/[^']+)'", stories)))
packed = {c: [TYPES[Path(c).suffix], base64.b64encode((here / c).read_bytes()).decode()] for c in clips}
unpack = '''
/* The recordings travel inside this file; turn them back into playable audio. */
(() => {
  const packed = %s;
  const url = (path) => {
    if (!packed[path]) return path;
    const [type, data] = packed[path];
    return URL.createObjectURL(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type }));
  };
  DEMO.original = url(DEMO.original);
  DEMO.voices.forEach((v) => { if (v.clip) v.clip = url(v.clip); });
})();''' % ('{' + ', '.join(f"'{k}': ['{t}', '{d}']" for k, (t, d) in packed.items()) + '}')

for src, code in {'assets/holo-mic-orb.js': read('assets/holo-mic-orb.js'), 'stories.js': stories + unpack, 'app.js': read('app.js')}.items():
    tag = f'<script src="{src}"></script>'
    assert tag in html, f'{src} is not in source.html'
    html = html.replace(tag, script(code))

left = re.findall(r'(?:src|href)="(?!https://fonts)([^"$]+)"', re.sub(r'<script>.*?</script>', '', html, flags=re.S))
assert not left, f'still points at other files: {left}'
out = here / 'prototyping-2-voice-v1.html'
out.write_text(html, encoding='utf-8')
print(f'{out.name}: {out.stat().st_size / 1e6:.1f} MB, {len(clips)} recordings inside')
