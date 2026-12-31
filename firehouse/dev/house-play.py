# Plays a burning-house call through the real page with a finger, the way different people do. The player only knows what is
# on the screen, reacts late, and shakes. Needs a server on 8123 (python3 -m http.server 8123 in the repo root).
#   python3 dev/house-play.py [call=2] [width=390] [rounds=2] [styles=all] [me={}] [bays=[]] [crew level=1]
# add the word shots for pictures in /tmp/house-*.png, log for numbers, unit=truck to spray with the first truck
# saved = the burning house still stands at the end, out = seconds after the call started when its fire was out
import sys,json
from playwright.sync_api import sync_playwright
a=sys.argv[1:]+['']*9
call,w,n=int(a[0] or 2),int(a[1] or 390),int(a[2] or 2)
styles=(a[3] if a[3] not in('','all') else 'reader,middle,sweeper,onflame,short,eager,idle').split(',')
me,bays,lvl=a[4] or '{}',a[5] or '[]',a[6] or '1'
PLAY='''async (o) => {
  const g=game,cv=document.getElementById('view'),rnd=Math.random,ga=()=>Math.sqrt(-2*Math.log(1-rnd()))*Math.cos(6.283*rnd());
  const r=g.round,L=g.L,own=L.b.findIndex(b=>b.own),b=L.b[own],E=g.E,gy=E.groundAt(b[1],b[2]);
  let down=null,sx=0,sy=0;
  const lift=S_=>document.documentElement;
  const up=()=>{if(down){dispatchEvent(new PointerEvent('pointerup',{pointerId:7,isPrimary:true,pointerType:'touch',clientX:down[0],clientY:down[1],bubbles:true}));down=null}};
  const at=(x,y)=>{const t=down?'pointermove':'pointerdown';down=[x,y];cv.dispatchEvent(new PointerEvent(t,{pointerId:7,isPrimary:true,pointerType:'touch',clientX:x,clientY:y,button:t=='pointerdown'?0:-1,bubbles:true,cancelable:true}))};
  const tap=(x,y)=>{at(x,y);for(let i=0;i<5;i++)g.tick(1/60);up()};
  // the flames that show, biggest first: what a person sees on the building
  const see=()=>(r.jets[own]||[]).filter(j=>j.f>.12).map(j=>{const q=g.proj(j.x,j.y+r.jetLen(j)*.25,j.z);return {j,x:q[0],y:q[1],s:r.jetLen(j)}}).concat(((r.jets[own]||{}).loose||[]).map(q=>{const c=g.proj(q[0],q[1]+.7,q[2]);return {j:q[0].toFixed(1)+q[2].toFixed(1),x:c[0],y:c[1],s:q[3]*.8}})).sort((a,b)=>b.s-a.s);
  const mid=()=>g.proj(b[1],gy+2.5,b[2]);
  const badge=()=>{const f=r.folk.find(f=>f.st=='in'&&f.home==own&&f.sx!==undefined);return f?[f.sx,f.sy]:mid()}; // people waiting have a badge: that is what one taps
  const LIFT=62; // a player who has learned that the circle sits above the finger
  g.tick(1/60);document.querySelector('[data-t=u0]')?.click();const mineU=()=>document.querySelector(`[data-t=${o.unit=='truck'?r.trucks[0].id:o.unit}]`)?.click();
  if(o.style=='idle'||o.style=='eager'){const q=g.proj(r.u0.x+1,gy,r.u0.z+2);tap(q[0],q[1])} // the call starts with the first tap
  else{for(let i=0;i<20;i++)g.tick(1/60);const m=badge();tap(m[0],m[1])}
  let t=0,want=null,look=0,tgt=null,res=0,out=0,spray=0,dry=0,offT=0,phase=0,log=[],people=0,hold=0,picked=0,who={};
  const u=r.u0;
  while(t<o.max&&g.mode()!='done'){
    const inside=r.folk.some(f=>f.st=='in'&&f.home==own),busy=r.crews.some(c=>c.rescue);
    if(!inside&&!people)people=t;
    if(!out&&t>1&&E.houseLit(b[6])!=2&&r.state[own]!=3)out=t;
    if(r.state[own]==3)break;
    if(E.houseLit(b[6])==0)break;
    if(inside&&!busy&&o.style!='idle'&&(o.style=='eager'?t>14:t>3)&&t>res){up();const m=badge();tap(m[0]+ga()*4,m[1]+ga()*4);res=t+4}
    const may=o.style!='idle'&&(!inside||o.style=='eager'&&t>1)&&!busy;
    if(may&&!picked){picked=1;if(o.unit!='u0')mineU()}
    if(may&&(look-=1/60)<=0){
      look=.35+.25*rnd(); // looks again two or three times a second
      const F=see();
      if(o.style=='reader'||o.style=='onflame'||o.style=='eager'||o.style=='short'){
        const cur=tgt&&F.find(f=>f.j==tgt);
        if(!cur||(F[0]&&F[0].s>cur.s*2.2)){tgt=F[0]&&F[0].j}
        const f=F.find(f=>f.j==tgt),m=mid();
        want=f?[f.x,f.y]:m;
      }else want=mid();
      want=[want[0]+ga()*o.err,want[1]+ga()*o.err];
    }
    if(may&&want){
      phase+=1/60;
      let q=[...want];
      if(o.style=='sweeper'){const m=mid();q=[m[0]+Math.sin(phase*1.7)*34,m[1]+Math.sin(phase*.6)*24]}
      if(o.style!='onflame')q[1]+=LIFT;
      if(!down){sx=q[0];sy=q[1]}
      sx+=(q[0]-sx)*.12;sy+=(q[1]-sy)*.12;
      hold+=1/60;
      if(o.style=='short'&&hold%1.9>1.4)up();
      else at(sx,sy);
    } else if(down)up();
    g.tick(1/60);t+=1/60;
    if(down&&may){const h=r.ground.find(q=>q.finger)||u;who[h.kind]=(who[h.kind]||0)+1/60;if(h.filling||h.fillGo||h.water<=0)dry+=1/60;else spray+=1/60}
    if(o.log&&Math.floor(t)!=Math.floor(t-1/60)&&Math.floor(t)%4==0)log.push([Math.round(t),E.dbg(6,b[6]).toFixed(2),E.damage(b[6]).toFixed(2),u.finger?(u.cover?'hit':'miss'):'-',(r.jets[own]||[]).map(j=>j.f.toFixed(1)).join('/')+' rest '+((r.jets[own]||{}).loose||[]).length+' bar '+(r.vital(own)[0]).toFixed(2),u.x.toFixed(0)+','+u.z.toFixed(0),u.water.toFixed(0),u.heat.toFixed(1)].join(' '));
    if(o.shots&&o.shots.length&&t>=o.shots[0]){o.shots.shift();g.draw();window.pause=t.toFixed(0);await new Promise(k=>window.go=k)}
  }
  up();
  return {who:Object.entries(who).map(([k,v])=>k+' '+v.toFixed(0)+' s').join(', '),style:o.style,saved:r.state[own]!=3,out:+out.toFixed(1),end:+t.toFixed(1),damage:+E.damage(b[6]).toFixed(2),people:+people.toFixed(1),spraying:+spray.toFixed(1),dry:+dry.toFixed(1),others:r.state.filter((s,i)=>s==3&&i!=own).length,log};
}'''
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_context(viewport={'width':w,'height':844 if w<500 else 1180},has_touch=True,is_mobile=True,device_scale_factor=2 if 'shots' in a else 1).new_page();E=[]
    pg.on('pageerror',lambda e:E.append(str(e)));pg.on('console',lambda m:E.append(m.text[:300]) if m.type=='error' else None)
    pg.add_init_script('window.manual=1');pg.goto('http://localhost:8123/firehouse/');pg.wait_for_function('window.game',timeout=60000)
    for s in styles:
        R=[]
        for k in range(n):
            pg.evaluate(f"game.S.crews=[{{t:'crew',l:{lvl}}}];game.S.crews=['crew'];game.S.train={lvl};game.S.bays={bays};game.S.me={me};game.S.held=9;game.S.jets=9;game.load({call})")
            pg.wait_for_function("game.mode()=='ready'&&document.getElementById('boot').hidden")
            pg.evaluate('(o)=>{window.pause=window.done=null;('+PLAY+')(o).then(r=>window.done=r,e=>window.done={log:[String(e.stack)]});return 0}',{'style':s,'err':7 if s!='eager' else 10,'max':100,'log':'log' in a,'shots':[3,6,9,12,15,18,21] if 'shots' in a else [],'unit':next((x[5:] for x in a if x.startswith('unit=')),'u0')})
            while True:
                pg.wait_for_function('window.pause||window.done',timeout=100000)
                if pg.evaluate('!!window.done'):break
                pg.screenshot(path=f"/tmp/house-{pg.evaluate('window.pause')}.png");pg.evaluate('()=>{window.pause=null;window.go()}')
            r=pg.evaluate('window.done');L=r.pop('log')
            R.append(r)
            for l in L:print('     ',l)
        print(f"{s:8} saved {sum(r['saved'] for r in R)}/{n}  out {[r['out'] for r in R]}  damage {[r['damage'] for r in R]}  people out {[r['people'] for r in R]}  spraying {[r['spraying'] for r in R]}  dry {[r['dry'] for r in R]} others lost {sum(r['others'] for r in R)}  hose {[r['who'] for r in R]}",flush=True)
    print('errors',E)
