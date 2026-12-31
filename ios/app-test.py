"""Plays the app's copy of the game in a browser, with a stand-in for the Swift side. usage: python3 ios/app-test.py
Checks: nothing is loaded from the internet, the save reaches the app, and it comes back after iOS clears the web view's storage."""
import functools, http.server, json, os, subprocess, tempfile, threading
from playwright.sync_api import sync_playwright

here = os.path.dirname(os.path.abspath(__file__))
tmp = tempfile.TemporaryDirectory()
subprocess.run([here + '/copy-game.sh', tmp.name], check=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=tmp.name + '/game'))
threading.Thread(target=srv.serve_forever, daemon=True).start()
home = f'http://127.0.0.1:{srv.server_port}/index.html'
SWIFT = "self.webkit={messageHandlers:{save:{postMessage:t=>{self.LAST=t}}}};"
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    errors, outside = [], []

    def launch(size, saved=None):
        c = b.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=True)
        g = c.new_page()
        g.on('pageerror', lambda e: errors.append(str(e)))
        g.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        g.on('request', lambda r: r.url.startswith(home[:-10]) or r.url[:5] in ('data:', 'blob:') or outside.append(r.url))
        g.add_init_script(SWIFT + (f'self.SAVED={saved};' if saved else ''))
        g.goto(home)
        g.wait_for_function('window.game')
        return g

    g = launch((820, 1180))
    print('arcade button hidden', g.evaluate("getComputedStyle(document.getElementById('arcade')).display"))
    print('fonts', g.evaluate("document.fonts.load('20px Bungee').then(()=>document.fonts.load('900 20px Nunito')).then(()=>[...document.fonts].map(f=>f.family+' '+f.status).join())"))
    g.evaluate("game.S.money=777;game.S.stars={0:7,1:3};game.station();save()")
    saved = g.evaluate('self.LAST')
    print('the app got', json.loads(saved)['money'], json.loads(saved)['stars'])
    g.close()
    for size in ((820, 1180), (1180, 820), (390, 844)):  # a new page has empty storage, as after a clean-up by iOS
        g = launch(size, saved)
        g.evaluate('game.load(1);begin();for(let i=0;i<600;i++)game.tick(1/60);game.draw()')
        print(size, 'came back with', g.evaluate('[game.S.money,JSON.stringify(game.S.stars),game.mode()]'))
        g.screenshot(path=f'/tmp/app-{size[0]}.png', timeout=60000)
        g.close()
    print('loaded from outside', outside, 'errors', errors)
