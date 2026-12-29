#!/usr/bin/env python3
"""Write offline-files.json: which files each game needs to run with no internet.

    python3 tools/build-offline.py          # rewrite it (run after ANY change to a game)
    python3 tools/build-offline.py --check  # exit 1 if it is out of date

Titles and icons come from the cards in index.html. Google Fonts are found
automatically; pinned CDN libraries (and what they import) are listed in LIBS.
"""
import hashlib
import html
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'offline-files.json'
JSD = 'https://cdn.jsdelivr.net/npm/'
R128 = {'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js': 603_000}
# url -> size in bytes. Include everything a library imports in turn.
LIBS = {
    'easter-cat': R128,
    'cat-stacker': R128,
    'gryphon-flying': {
        JSD + 'three@0.185.1/build/three.webgpu.js': 2_172_000,
        JSD + 'three@0.185.1/build/three.tsl.js': 34_000,
        JSD + 'three@0.185.1/build/three.core.js': 1_443_000,
        JSD + 'three@0.185.1/examples/jsm/tsl/display/BloomNode.js': 17_000,
        JSD + 'three@0.185.1/examples/jsm/tsl/display/FXAANode.js': 11_000,
    },
    'boardwalk-paws': {
        JSD + 'three@0.186.1/build/three.module.js': 650_000,
        JSD + 'three@0.186.1/build/three.core.js': 1_450_000,
        JSD + 'three@0.186.1/examples/jsm/loaders/GLTFLoader.js': 112_000,
        JSD + 'three@0.186.1/examples/jsm/utils/BufferGeometryUtils.js': 37_000,
        JSD + 'three@0.186.1/examples/jsm/utils/SkeletonUtils.js': 14_000,
        JSD + '@dimforge/rapier3d-compat@0.21.0/dist/rapier.mjs': 2_900_000,
    },
}
SHELL = ['index.html', 'offline.js', 'site.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png']
SKIP = re.compile(r'\.(md|txt)$|/(LICENSE|upstream-docs/.*)$|^docs/|^tools/|^[^/]+/dev/')
CDN = re.compile(r'https://(?:cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com|esm\.sh)/[^\s"\'`)]+')
FONTS = re.compile(r'https://fonts\.googleapis\.com/css2?\?[^\s"\')]+')


def entry(files, libs, extra):
    rows, size, fonts, cdn = {}, sum(libs.values()), [], set()
    for f in sorted(files):
        data = (ROOT / f).read_bytes()
        size += len(data)
        path = re.sub(r'(^|/)index\.html$', r'\1', f)
        rows['./' + path] = hashlib.sha1(data).hexdigest()[:10]
        if f.endswith(('.html', '.js', '.css', '.mjs')):
            text = html.unescape(data.decode('utf-8', 'replace'))
            fonts += [u for u in FONTS.findall(text) if u not in fonts]
            cdn |= set(CDN.findall(text))
    missing = [u for u in cdn if not any(lib.startswith(u) for lib in libs)]
    if missing:
        sys.exit(f'{files[0].split("/")[0]}: add these to LIBS in tools/build-offline.py: {missing}')
    urls = [*libs, *fonts]
    version = hashlib.sha1(json.dumps([rows, urls]).encode()).hexdigest()[:10]
    return {**extra, 'version': version, 'bytes': size, 'files': rows, 'libs': urls}


def main():
    tracked = subprocess.run(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split('\0')
    tracked = [f for f in dict.fromkeys(tracked) if f and (ROOT / f).is_file()]
    page = (ROOT / 'index.html').read_text()
    grid = page[page.index('id="games-grid"'):]
    out = {'home': entry(SHELL, {'./offline-files.json': 33_000}, {})}
    for card in re.finditer(r'<a href="\./([\w-]+)/" class="game-card".*?thumb-placeholder">(.*?)<.*?card-title">(.*?)<', grid, re.S):
        slug, icon, title = card.groups()
        files = [f for f in tracked if f.startswith(slug + '/') and not SKIP.search(f)]
        if not files:
            sys.exit(f'{slug}: card on the home page but no files')
        out[slug] = entry(files, LIBS.get(slug, {}), {'title': html.unescape(title), 'icon': html.unescape(icon.strip())})
    text = json.dumps(out, ensure_ascii=False, indent=0) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text() != text:
            sys.exit('offline-files.json is out of date: run python3 tools/build-offline.py')
        print('offline-files.json is up to date')
        return
    OUT.write_text(text)
    for slug, g in out.items():
        print(f"{slug:16} {len(g['files']):4} files  {len(g['libs'])} libs  {g['bytes'] / 1e6:5.1f} MB  {g['version']}")


main()
