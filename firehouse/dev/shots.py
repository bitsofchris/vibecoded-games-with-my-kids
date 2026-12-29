# Pictures of any moment:  python3 firehouse/dev/shots.py 360 640 "await go(8,'crew:2:2 brush engine',{saw:1});tk(20)" "tk(60*5)"
# Each step is JavaScript run in the page, then a picture in /tmp/tN.png. Helpers: go(call, station, gear), tk(ticks), unit_(id), tap(x,z), dr(points).
import sys,time,os
URL=os.environ.get('URL','http://localhost:8123/firehouse/')
from playwright.sync_api import sync_playwright
W,H=int(sys.argv[1]),int(sys.argv[2]);steps=sys.argv[3:]
HL='''window.PE=(t,x,y,id=7)=>document.getElementById('view').dispatchEvent(new PointerEvent(t,{pointerId:id,isPrimary:id==7,clientX:x,clientY:y,bubbles:true,cancelable:true,pointerType:'touch'}));
window.tk=n=>{for(let i=0;i<n;i++)game.tick(1/60);game.draw()};
window.P=(x,z)=>game.proj(x,game.E.groundAt(x,z),z);
window.unit_=(u,a)=>{document.querySelector(`[data-t=${u}]`).click();if(a){const b=document.querySelector(`[data-a=${a}]`);b&&b.click()}};
window.tap=(x,z)=>{const a=P(x,z);PE('pointerdown',...a);PE('pointerup',...a)};
window.dr=(p,spd=40)=>{PE('pointerdown',...P(...p[0]));for(let i=0;i+1<p.length;i++){const n=Math.ceil(Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1])/spd*60);for(let q=1;q<=n;q++){const f=q/n;PE('pointermove',...P(p[i][0]+(p[i+1][0]-p[i][0])*f,p[i][1]+(p[i+1][1]-p[i][1])*f));game.tick(1/60);game.draw()}}PE('pointerup',...P(...p[p.length-1]))};
window.go=async(n,units,kit)=>{if(units){const q=units.split(' ').map(q=>{const[t,l,n]=q.split(':');return{t,l:+(l||1),n:+(n||1)}}),c=q.filter(b=>b.t=='crew'||b.t=='jumpers');game.S.crews=c.flatMap(b=>Array(b.n).fill(b.t));game.S.skip=5;game.S.train=Math.max(1,...c.map(b=>b.l));game.S.bays=q.filter(b=>!c.includes(b))}if(kit)game.S.kit=kit;game.load(n);await new Promise(r=>setTimeout(r,60));while(game.mode()!='ready')await new Promise(r=>setTimeout(r,50))};
window.front=()=>{const n=game.E.flames(),f=new Float32Array(game.E.memory.buffer,game.E.flameData(),n*8);let b=[30,10];for(let i=0;i<n;i++)if(f[i*8+7]==0&&f[i*8+2]>b[1])b=[f[i*8],f[i*8+2]];return b};
window.st=()=>{const r=game.round;return r?JSON.stringify({m:game.mode(),t:+r.t.toFixed(1),state:r.state.join(''),lit:game.E.fireInfo(0),units:[...document.querySelectorAll('#tools button')].map(b=>b.innerText.trim().replace(/\\n+/g,':')).join(' | '),safe:r.safe.map(Number).join(''),bonus:r.bonus|0,pay:r.pay}):'station $'+game.S.money}'''
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':W,'height':H},device_scale_factor=float(os.environ.get('DPR','1.5')))
    pg.on('console',lambda m:print('LOG',m.type,m.text[:1500]) if 'ReadPixels' not in m.text and 'build/three' not in m.text else None);pg.on('pageerror',lambda e:print('ERR',e))
    pg.add_init_script('window.manual=1' if not os.environ.get('LIVE') else '');
    pg.goto(URL);pg.wait_for_function('window.game||/could|needs|did not/.test(document.getElementById("boot").textContent)',timeout=60000);pg.evaluate(HL)
    for i,s in enumerate(steps):
        t=time.time();pg.evaluate('async()=>{'+s+'}');pg.evaluate('game.draw();(()=>{const g=game.R.getContext();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4))})()');pg.screenshot(path=f'/tmp/t{i}.png');print(i,round(time.time()-t,1),pg.evaluate('st()'))
    b.close()
