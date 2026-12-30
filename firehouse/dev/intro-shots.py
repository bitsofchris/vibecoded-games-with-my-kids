#!/usr/bin/env python3
"""Takes the pictures for the "Show me how" pages (INTRO in js/levels.js) from the real game.
   Serve the repo on port 8123, then: python3 firehouse/dev/intro-shots.py     (needs playwright and pillow)
   Each picture shows 300 x 192 pixels of a phone screen, with the target at 50% / 38%, where the hand points."""
import io, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
OUT = Path(__file__).resolve().parent.parent / 'intro'
OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    c = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2.4, has_touch=True, is_mobile=True)
    pg = c.new_page()
    J = pg.evaluate
    pg.add_init_script('window.manual=1')
    pg.goto(sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8123/firehouse/')
    pg.wait_for_function('window.game', timeout=60000)
    pg.add_style_tag(content='#hand,#pops,#hud,#bar{opacity:0!important}')
    cdp = c.new_cdp_session(pg)
    touch = lambda t, x=0, y=0: cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': x, 'y': y}] if t != 'touchEnd' else []})
    run = lambda s: J(f'(()=>{{for(let i=0;i<{int(s * 60)};i++)game.tick(1/60);game.draw()}})()')
    house = "(()=>{const b=game.L.b.find(b=>b.own)||game.L.b[0];return game.proj(b[1],game.E.groundAt(b[1],b[2])+1.5,b[2])})()"

    def start(n):
        J(f"game.S.aim='plain';game.S.held=9;game.S.spots=0;game.S.crews=['crew'];game.S.bays=[];game.load({n})")
        pg.wait_for_function("game.mode()=='ready'&&document.getElementById('boot').hidden")
        J('game.draw()')

    def shot(name, at):
        x, y = max(0, min(90, at[0] - 150)), at[1] - 73
        im = Image.open(io.BytesIO(pg.screenshot(clip={'x': x, 'y': y, 'width': 300, 'height': 192}))).convert('RGB').resize((720, 460))
        im.save(OUT / (name + '.jpg'), quality=82)
        print(name, 'target at', round((at[0] - x) / 3), '%', round((at[1] - y) / 1.92), '%', (OUT / (name + '.jpg')).stat().st_size // 1024, 'KB')

    start(0)
    h = J(house)
    shot('tap', h)
    touch('touchStart', *h); touch('touchEnd')
    J("for(let i=0;i<60*60&&!game.round.lit;i++)game.tick(1/60)")
    run(2.5)
    f = J("(()=>{const u=game.round.crews[0],t=game.round.targets.filter(t=>t.k==1).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];return game.proj(t.x,t.y,t.z)})()")
    touch('touchStart', *f); run(1.6); shot('spray', f); touch('touchEnd')

    start(2)
    pg.tap('[data-t=u0]', force=True)
    J("game.round.start();game.tick(1/60)")
    bars = lambda v: J(f"document.querySelector('#folk').style.setProperty('--bars','{v}');document.querySelectorAll('.hb').forEach(e=>e.style.opacity={v})")
    bars(0); run(1.5); shot('people', J(house))
    h = J(house); touch('touchStart', *h); touch('touchEnd'); run(9)
    spot = 'game.round.hearts.find(h=>h)'
    q = J(f'(()=>{{const h={spot};return game.proj(h.x,h.y,h.z)}})()')
    touch('touchStart', *q); run(1.75); shot('glow', q); touch('touchEnd'); bars(1)
    # the last picture: a stronger hose, stopped when the orange bar is half empty
    start(2)
    J("game.round.start();game.round.me.mul=3;game.tick(1/60)")
    J("document.querySelector('[data-t=u0]').click()")
    h = J(house); touch('touchStart', *h); touch('touchEnd'); run(4)
    for _ in range(40):
        if J('game.round.vital(game.L.b.findIndex(b=>b.own))[0]<.55'):
            break
        J('game.round.u0.water=game.round.u0.cap')
        q = J(f'(()=>{{const h={spot};return game.proj(h.x,h.y,h.z)}})()')
        touch('touchStart', *q); run(.7); touch('touchEnd'); run(.05)
    run(.8)
    r = J("(()=>{const r=document.querySelector('.hb:not([hidden])').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    shot('bars', r)
