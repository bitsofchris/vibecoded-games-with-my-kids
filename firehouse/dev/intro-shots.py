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

    def start(n, bays='[]'):
        J(f"game.S.aim='plain';game.S.held=9;game.S.jets=9;game.S.crews=['crew'];game.S.bays={bays};game.load({n})")
        pg.wait_for_function("game.mode()=='ready'&&document.getElementById('boot').hidden")
        J('game.draw()')

    def shot(name, at, w=300):
        h = w * .64
        x, y = max(0, min(390 - w, at[0] - w / 2)), at[1] - h * .38
        im = Image.open(io.BytesIO(pg.screenshot(clip={'x': x, 'y': y, 'width': w, 'height': h}))).convert('RGB').resize((720, 460))
        im.save(OUT / (name + '.jpg'), quality=82)
        print(name, 'target at', round((at[0] - x) / w * 100), '%', round((at[1] - y) / h * 100), '%', (OUT / (name + '.jpg')).stat().st_size // 1024, 'KB')
        return x, y

    # the first call: the fire coming with the wind, before there is a line; then the fire stuck at a line that was dug
    line = "(()=>{const l=firstLine();return [l[0],l[l.length-1]].map(p=>game.proj(p[0],game.E.groundAt(...p),p[1]))})()"
    start(0)
    a, b2 = J(line)
    h = J(house); touch('touchStart', h[0], h[1] + 90); touch('touchEnd')  # sends the crew out of the picture
    J("game.round.u0.jobs=[];for(let i=0;i<60*60&&!game.round.lit;i++)game.tick(1/60);game.round.u0.x=44;game.round.u0.z=68")
    run(3.5)
    x, y = shot('dig', [195, a[1] - 38], 390)
    print('  line: [%d, %d, %d]' % ((a[0] - x) / 3.9, (b2[0] - x) / 3.9, (a[1] - y) / 2.496))
    start(0)
    touch('touchStart', *a)
    for k in range(1, 21):
        touch('touchMove', a[0] + (b2[0] - a[0]) * k / 20, a[1] + (b2[1] - a[1]) * k / 20); run(.03)
    touch('touchEnd')
    J("for(let i=0;i<60*60&&!game.round.lit;i++)game.tick(1/60)")
    run(9)
    f = J("(()=>{const l=firstLine(),t=game.round.targets.filter(t=>t.k==1).sort((a,b)=>b.z-a.z||a.x-b.x)[0];return game.proj(t.x,t.y,t.z)})()")
    touch('touchStart', *f); run(1.2); shot('spray', f); touch('touchEnd')

    start(2)
    pg.tap('[data-t=u0]', force=True)
    bars = lambda v: J(f"document.querySelector('#folk').style.setProperty('--bars','{v}');document.querySelectorAll('.hb').forEach(e=>e.style.opacity={v})")
    bars(0)
    h = J(house); touch('touchStart', *h); touch('touchEnd')
    # the runner on the way in
    J("(()=>{const b=game.L.b.find(b=>b.own);for(let i=0;i<1800;i++){game.tick(1/60);const r=game.round.u0.runner;if(r&&!r.back&&Math.hypot(r.x-b[1],r.z-b[2]-b[4]/2)<3.6)break}game.draw()})()")
    shot('people', J(house)); run(8)
    own = 'game.L.b.findIndex(b=>b.own)'
    spot = f'game.round.bigJet(game.round.u0,{own})'
    q = J(f'(()=>{{const h={spot};return game.proj(h.x,h.y+round.jetLen(h)*.2,h.z)}})()')
    touch('touchStart', *q); run(.8); shot('jets', q); touch('touchEnd')
    # a truck shooting the flames that come out of the roof
    start(2, "[{t:'engine',l:1}]")
    J("game.round.start();game.tick(1/60)")
    J("document.querySelector('[data-t=u0]').click()")
    h = J(house); touch('touchStart', *h); touch('touchEnd')
    J("document.querySelector('[data-k=truck],[data-t^=b]')?.click()")
    run(5)
    q = J(f"(()=>{{const u=game.round.trucks[0],h=round.jets[{own}].find(j=>!j.win);h.f=1;game.pick&&game.pick(u.id);return game.proj(h.x,h.y+round.jetLen(h)*.25,h.z)}})()")
    touch('touchStart', *q); run(.9); print(J("game.round.ground.filter(u=>u.finger).map(u=>u.type).join()")); shot('roof', q); touch('touchEnd'); bars(1)
    # blue flames, and the wheel that shuts off the gas
    start(10)
    pg.add_style_tag(content='#folk .p:not(.wheel),#folk .hb{display:none!important}')
    J("begin()")
    run(5); J("game.round.folk.forEach(f=>f.st='out')"); run(.3)
    w = J("(()=>{const v=game.round.valves[0];return [v.sx,v.sy]})()")
    shot('gas', w, 300)
    pg.evaluate("document.querySelectorAll('style').forEach(e=>/not\\(.wheel/.test(e.textContent)&&e.remove())")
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
