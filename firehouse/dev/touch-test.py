# A whole session played with real touches on a 360x640 phone screen.
#   python3 -m http.server 8123   (in the repo root), then   python3 firehouse/dev/touch-test.py
# Every line prints what it checked; the last line must be: errors []
# The parts (1 to 7) stand on their own, so they can run side by side:
#   for k in 1 2 3 4 5 6 7; do python3 firehouse/dev/touch-test.py $k & done; wait
import time,json,os,sys
PARTS=sys.argv[1:] or list('12345678')
on=lambda k:k in PARTS
URL=os.environ.get('URL','http://localhost:8123/firehouse/')
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=b.new_context(viewport={'width':360,'height':640},device_scale_factor=1,has_touch=True,is_mobile=True);pg=c.new_page();E=[]
    pg.on('pageerror',lambda e:E.append(str(e)));pg.on('console',lambda m:E.append(m.text[:300]) if m.type=='error' and 'ERR_' not in m.text else None);pg.on('requestfailed',lambda r:None if 'fonts.g' in r.url else E.append('fail '+r.url[:90]))
    pg.add_init_script("window.manual=1")
    pg.goto(URL);pg.wait_for_function('window.game',timeout=60000);time.sleep(1.5)
    print('fonts',pg.evaluate("[...document.fonts].map(f=>f.family+' '+f.weight+' '+f.status).filter((v,i,a)=>a.indexOf(v)==i).join('; ')"));pg.screenshot(path='/tmp/t0.png')
    cdp=c.new_cdp_session(pg)
    def T(t,x=0,y=0):cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y}] if t!='touchEnd' else []})
    W=lambda x,z:pg.evaluate(f'game.proj({x},game.E.groundAt({x},{z}),{z})')
    J=lambda e:pg.evaluate(e)
    tap=lambda x,z:(T('touchStart',*W(x,z)),T('touchEnd'))
    st=lambda:J("[game.mode(),game.round&&game.round.t.toFixed(1),'$'+game.S.money,'crews '+game.S.crews.map(b=>b?b[0]:'-').join(''),'lv'+game.S.train,game.S.bays.map(b=>b?b.t+b.l:'-').join('/'),[...document.querySelectorAll('#tools button')].map(b=>b.innerText.replace(/\\n+/g,':')).join(' | '),game.round&&game.round.pay].join('  ')")
    ready=lambda:pg.wait_for_function("game.mode()=='ready'")
    def play(n=40):
        for i in range(n):
            J('game.step(60*5)')
            if J('game.mode()')=='done':break
        time.sleep(2.2)
    J("window.$q=s=>document.querySelector(s)")
    pg.add_init_script('window.$q=s=>document.querySelector(s)')  # again after a reload
    vis=lambda q:J(f"!!$q('{q}')&&$q('{q}').offsetParent!==null")
    def leave(who=()):
        # the dispatch page: tap these units, let the game fill the other places, and drive off
        for k in who:pg.tap(f'[data-send={k}]')
        for k in range(2):
            if vis('[data-go]'):pg.tap('[data-go]')
        while vis('[data-next]'):pg.tap('[data-next]')
        ready()
    def go(id,who=()):
        J('game.station()');pg.tap('#calls');pg.locator(f'[data-c="{id}"]').scroll_into_view_if_needed();pg.tap(f'[data-c="{id}"]');leave(who);J('game.step(20)')
    if on('1'):
        print('new game',st());pg.tap('#calls');pg.tap('[data-c="1"]',force=True);print('locked call stays shut',J("$q('#sheet').hidden"));pg.tap('[data-close]')
        pg.tap('#answer');leave();J('game.step(40)');b=J('game.L.b[0]');tap(b[1],b[2]);J('game.step(60*8)');pg.tap('#early');play();pg.screenshot(path='/tmp/t1.png');print('first call',st(),J("$q('#ct').textContent"),J("JSON.stringify(game.S.stars)"))
        pg.tap('#next');print('next call opens',J("$q('#sheet h2').textContent"));pg.tap('#sheet [data-close]')
        # the shop: three cards that fit on the screen, each buys the next thing on its list
        J('game.S.money=9000;game.station()');print('cards',J("document.querySelectorAll('.track button').length"),'fits without scrolling on a 844 high phone',J("$q('#gear').scrollHeight<=438"))
        for k in range(4):pg.locator('.crews button').scroll_into_view_if_needed();pg.tap('.crews button')
        pg.locator('.trucks button').scroll_into_view_if_needed();pg.tap('.trucks button');pg.locator('.hose button').scroll_into_view_if_needed();pg.tap('.hose button');print('bought',st(),J('JSON.stringify([game.S.me,game.S.kit])'))
        J('game.S.money=10;game.station()');m=st();pg.tap('.hose button',force=True);print('no money, no sale',m==st())
        J("game.S.skip=1;game.S.money=99999;game.station()")
        for k in range(12):
            if J("!!$q('.trucks .can')"):pg.locator('.trucks button').scroll_into_view_if_needed();pg.tap('.trucks button')
        print('what comes later waits',J("$q('.trucks button').innerText.replace(/\\n+/g,' ')"),J('game.S.bays.map(b=>b.t+b.l).join()'))
        # ranks, and the choice of three calls
        pg.locator('#gear [data-ranks]').scroll_into_view_if_needed();pg.tap('#gear [data-ranks]');print('ranks',J("document.querySelectorAll('.ranks li').length"));pg.tap('#sheet [data-close]')
        J("game.S.stars={0:7,1:7,2:7};game.S.crews=['crew','crew'];game.S.xp=100;game.S.jobs={1:15,2:9};game.station()");pg.tap('#answer');print('offers',J("[...document.querySelectorAll('[data-offer]')].map(e=>e.innerText.replace(/\\n+/g,' ')).join(' | ')"));pg.tap('[data-offer="1"]');print('page says',J("$q('.brief .top').innerText.replace(/\\n+/g,' ')"));leave();b=J('game.L.b[0]');tap(b[1],b[2]);J('game.step(60*9)');play(70);pg.screenshot(path='/tmp/t11.png');time.sleep(1.5)
        print('extra call done',J('game.round.won'),J('game.S.xp'),J("$q('#rank').innerText.replace(/\\n+/g,' ')"),'story stars untouched',J('JSON.stringify(game.S.stars)'));pg.locator('#next').scroll_into_view_if_needed();pg.tap('#next');print('then',J("$q('#sheet h2').textContent"));pg.screenshot(path='/tmp/t12.png')
    if on('2') or on('3'):
        J("game.S.crews=['crew','crew','jumpers'];game.S.skip=5;game.S.train=2;game.S.bays=[{t:'brush',l:2},{t:'engine',l:2},{t:'heli',l:2},{t:'plane',l:1},{t:'heli',l:1},{t:'tender',l:1}];game.S.kit={foam:1}")
    if on('2'):
        # the tanker plane and the second helicopter, by finger, on a real call
        go(20,['b0','b1','b2','b3','b4']);print('buttons',J("[...document.querySelectorAll('#tools button')].map(b=>{const r=b.getBoundingClientRect();return[r.width|0,r.height|0,r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight]}).slice(0,1)"),J("document.querySelectorAll('#tools button').length"));b=J('game.L.b[0]');tap(b[1],b[2]);J('game.step(60*4)');pg.tap('#early');J('game.step(60*12)');pl=J("game.round.units.find(u=>u.kind=='plane').id");pg.tap(f'[data-t={pl}]');A=J('game.L.area');z=(A[1]+A[3])/2-8;a,b=W(A[0]+8,z),W(A[2]-8,z);T('touchStart',*a)
        for k in range(1,9):T('touchMove',a[0]+(b[0]-a[0])*k/8,a[1]+(b[1]-a[1])*k/8);J('game.step(2)')
        T('touchEnd');print('plane on its way',J(f'!!game.round.{pl}.run'));n0=J('game.E.dropCount()');J('game.step(60*2)');J('game.step(50)');print('red line drops',J('game.E.dropCount()'));pg.screenshot(path='/tmp/t2.png')
        hs=J("game.round.units.filter(u=>u.kind=='heli').map(u=>u.id)");pg.tap(f'[data-t={hs[1]}]');b=J('game.L.b[1]');tap(b[1],b[2]);print('second copter has the order',J(f'JSON.stringify(game.round.{hs[1]}.post)'),J(f'JSON.stringify(game.round.{hs[0]}.post)'));play(60);print('done',st());pg.screenshot(path='/tmp/t3.png')
    if on('3'):
        # the forecast: three possible sides, and nobody can dig inside them
        go(8);print('forecast',J("game.L.opts.map(o=>Math.round(o.p*100)+'%').join()"),'badges',J("[...document.querySelectorAll('#folk .odd')].filter(e=>!e.hidden).length"),J("$q('#phase').innerText"));pg.tap('[data-t=u0]');p=J('game.L.opts[0].front[0]');A=J('game.L.area');x0=max(A[0]+2,p[0]-9);a,b=W(x0,p[1]),W(min(A[2]-2,p[0]+9),p[1]);T('touchStart',*a)
        for k in range(1,13):T('touchMove',a[0]+(b[0]-a[0])*k/12,a[1]);J('game.step(2)')
        T('touchEnd');J('game.step(4)');print('row fits',J("[...document.querySelectorAll('#strip button,#strip b')].filter(e=>e.offsetParent).every(e=>e.getBoundingClientRect().right<=innerWidth-4)"));print('drawn through the danger zone: points left inside',J("game.round.u0.jobs[0]?game.round.u0.jobs[0].p.filter(q=>game.round.tooHot(q[0],q[1])).length+' of '+game.round.u0.jobs[0].p.length:'no line'"));pg.screenshot(path='/tmp/t8.png')
        picks=set()
        for k in range(12):J('game.load(8)');time.sleep(.25);pg.wait_for_function("game.mode()=='ready'&&document.getElementById('boot').hidden");picks.add(J('game.L.pick'))
        print('sides seen over 12 visits',picks);J('game.station()')
    if on('4') or on('5') or on('6') or on('8'):J("game.S.skip=5;game.S.train=2;game.S.kit={foam:1};game.S.stars[0]=7;game.S.crews=['crew','crew'];game.S.bays=[{t:'brush',l:1},{t:'engine',l:1},{t:'heli',l:1}]")
    if on('4'):
        # orders by finger while everybody is busy
        go(20);b=J('game.L.b[2]');tap(b[1],b[2]);J('game.step(60*3)');print('panel',J("(()=>{const b=document.querySelector('#bar').getBoundingClientRect(),o=[...document.querySelectorAll('#strip button,#strip b,#tell')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect());return [b.height|0,o.every(r=>r.left>=0&&r.right<=innerWidth&&r.top>=b.top)]})()"));pg.screenshot(path='/tmp/t6.png');pg.tap('#early');J('game.step(60*9)')
        ok=[]
        for k in range(14):
            id=['u0','u1','u2','u3'][k%4]
            if J(f"game.mode()")!='play' or J(f"game.round.{id}.st")!='ok':continue
            pg.tap(f'[data-t={id}]',force=True)
            t=J(f"(()=>{{const u=game.round.{id},T=game.round.targets.filter(t=>t.k==1&&Math.hypot(t.x-u.x,t.z-u.z)<26&&(u.type!='engine'||game.round.roadGap(t.x,t.z)<18));const t=T[T.length*{(k*7%10)/10}|0];return t&&[t.x,t.y,t.z]}})()")
            if not t:continue
            x,y=pg.evaluate(f'game.proj({t[0]},{t[1]}+.5,{t[2]})');T('touchStart',x,y);T('touchEnd');c=J(f'JSON.stringify(game.round.{id}.cmd)');n=0
            while n<420 and not J(f"(()=>{{const u=game.round.{id},a=u.aim||u.jobs&&u.jobs[0]&&u.jobs[0].aim;return !!((u.spray||u.wet)&&a&&Math.hypot(a[0]-{t[0]},a[2]-{t[2]})<6)}})()"):J('for(let i=0;i<3;i++)game.tick(1/60)');n+=3
            ok.append((id,round(n/60,2),c is not None and c!='null'));J('game.step(40)')
        print('tapped a flame, seconds until water lands there',ok);pg.screenshot(path='/tmp/t7.png')
        pg.tap('[data-t=u0]',force=True);J("game.round.u0.heat=0");A=J('game.L.area')
        x,z=J("(()=>{let b=null,bs=-1;const A=game.L.area,u=game.round.u0;for(let z=A[1]+6;z<A[3]-4;z+=2)for(let x=A[0]+4;x<A[2]-4;x+=2){if(game.L.b.some(b=>Math.hypot(b[1]-x,b[2]-z)<9))continue;let d=99;for(const t of game.round.targets)d=Math.min(d,Math.hypot(t.x-x,t.z-z));const o=Math.hypot(u.x-x,u.z-z);if(o<8||o>34)continue;if(d>bs)bs=d,b=[x,z]}return b})()")
        if J("game.mode()")=='play':
            tap(x,z);J('game.step(2)');print('moved by finger mid-fight',J('JSON.stringify(game.round.u0.cmd)'),J("game.round.u0.jobs[0]&&game.round.u0.jobs[0].act"));J('game.step(60*4)');print('distance left',J(f'Math.hypot(game.round.u0.x-{x},game.round.u0.z-{z}).toFixed(1)'),J("document.querySelector('#tell').textContent"))
        pg.tap('#back')
    if on('5'):
        # people in a city fire are fetched by a runner, while the crew does something else
        go(13);f=J("(()=>{const f=game.round.folk.find(f=>game.L.b[f.home].own),b=game.L.b[f.home];return[f.sx,f.sy,f.n]})()");b=J('game.L.b[0]');tap(b[1],b[2]);n=0
        while n<60*40 and J("game.round.folk.filter(f=>f.st=='out').length")==0:J('game.step(30)');n+=30
        print('flats:',f[2],'people out after',n/60,'s');pg.screenshot(path='/tmp/t4.png');play(60);print('done',J("$q('#ct').textContent"),[x.strip() for x in J("[...document.querySelectorAll('#bill li')].map(l=>l.innerText.replace(/\\n/g,' '))")]);pg.screenshot(path='/tmp/t5.png');print('buttons on screen',J("(()=>{const r=$q('#next').getBoundingClientRect();return r.bottom<=innerHeight})()"))
        # a lost hiker picked up by a brush truck
        go(15);f=J('[game.L.folk[1].x,game.L.folk[1].z]');br=J("game.round.units.find(u=>u.type=='brush').id");pg.tap(f'[data-t={br}]');tap(*f);J('game.step(60*7)');print('hiker by truck',J('game.round.folk[1].st'));pg.tap('#back')
    if on('6'):
        # replay pays half
        m=J('game.S.money');s0=J('game.S.stars[0]');go(0);b=J('game.L.b[0]');tap(b[1],b[2]);J('game.step(60*8)');play();print('replay pay',J('game.S.money')-m,'of',J('game.round.pay'),'stars',s0,J('game.S.stars[0]'));J('game.station()')
        # night shift
        pg.tap('#calls');pg.locator('[data-night]').scroll_into_view_if_needed();pg.tap('[data-night]');print('shift',J("$q('#sheet .say').textContent"));leave();b=J('game.L.b[0]');pg.tap('[data-t=u0]');tap(b[1],b[2]);J('game.step(60*9)');play(70);print('shift result',J('game.mode()'),J("$q('#ct').textContent"),J("$q('#news').textContent"),J('JSON.stringify(game.S.shift)'));J('game.station()')
        print('page never wider than the phone',J('document.documentElement.scrollWidth'))
        J("game.S.money=555;game.S.stars={0:7,1:7,2:3,23:1};game.station()");go(24);J('game.round.goEarly?0:0');b=J('game.L.b[0]');tap(b[1],b[2]);J('game.round.goEarly();game.step(60*20)');print('busiest call: ms per step',J('(()=>{const a=performance.now();for(let i=0;i<300;i++)game.tick(1/60);return ((performance.now()-a)/300).toFixed(2)})()'),'flames',J('game.E.flames()'));pg.tap('#back')
        for name,key,save in (('nine-crew version','firehouse.v3',{"money":300,"crews":["crew"]*5+["jumpers",None],"train":2,"bays":[{"t":"brush","l":3},{"t":"plane","l":1},None],"kit":{"saw":1,"torch":1},"next":13,"best":{"3":2}}),('bays version','firehouse.v2',{"money":300,"bays":[{"t":"crew","l":2},{"t":"brush","l":1},{"t":"jumpers","l":1},{"t":"crew","l":3},None],"kit":{"saw":1},"next":9,"best":{}}),('oldest','firehouse.v1',{"money":512,"gear":{"crew":2,"truck":2,"tank":1,"dozer":1,"heli":1,"plane":1},"next":6,"best":{}})):
            J("localStorage.clear();localStorage.setItem('"+key+"',"+json.dumps(json.dumps(save))+")");pg.reload();pg.wait_for_function('window.game',timeout=60000);print('save from',name,st(),'chapters open',J('game.S.skip'))
    if on('7'):
        # dispatch: a limit, a swap when it is full, the same choice offered again; then my own hose and the water blast
        J("game.S.crews=['crew','crew','jumpers'];game.S.skip=5;game.S.bays=[{t:'brush',l:2},{t:'engine',l:2},{t:'heli',l:2},{t:'tender',l:1}];game.S.me={power:2,blast:2};game.S.aim='plain';game.station()")
        pick_=lambda:J("[...document.querySelectorAll('#send [aria-pressed=true]')].map(e=>e.dataset.send).sort().join()")
        pg.tap('#calls');pg.locator('[data-c="7"]').scroll_into_view_if_needed();pg.tap('[data-c="7"]');print('places',J("document.querySelectorAll('.slots i').length"),'chosen at first',repr(pick_()))
        for k in ('b1','b3','c1'):pg.tap(f'[data-send={k}]')
        print('third one pushes out the first',pick_());pg.screenshot(path='/tmp/t9.png');pg.tap('[data-go]');ready();print('went',J("game.round.units.map(u=>u.id).join()"));J('game.station()')
        pg.tap('#calls');pg.locator('[data-c="7"]').scroll_into_view_if_needed();pg.tap('[data-c="7"]');print('offered again',pick_());pg.tap('#sheet [data-close]')
        go(7);b=J('game.L.b[0]');tap(b[1],b[2]);J('game.step(60*3)');pg.tap('#early');J('game.step(60*7)')
        F=J("(()=>{const t=game.round.targets.filter(t=>t.k==1).sort((a,b)=>a.hd-b.hd)[0];return[...game.proj(t.x,t.y,t.z),t.x,t.z]})()");near=f"game.round.targets.filter(t=>t.k==1&&Math.hypot(t.x-{F[2]},t.z-{F[3]})<4).length";n0=J(near)
        T('touchStart',F[0],F[1]);J('game.step(60)');print('holding:',J("game.round.units.filter(u=>u.finger).map(u=>u.name+' '+game.status(u)).join()"))
        # the zoom bubble, then the other way to aim: the water lands above the finger
        land="Math.round(game.proj(...sight.position.toArray())[1])";y0=J(land);J("game.S.aim='zoom'");J('game.step(20)');print('zoom bubble open',J('BUB.on==1'),'inside the screen',J('BUB.x-BUB.r>=0&&BUB.x+BUB.r<=innerWidth&&BUB.y-BUB.r>=0'),'rim shows wet',J('BUB.wet>0'));J("delete game.S.aim");J('game.step(20)');print('aim above: bubble gone',J('BUB.on==0'),'circle moved up by',y0-J(land));J("game.S.aim='plain'");J('game.step(20)')
        pg.dispatch_event('#blast','pointerdown');print('blast fired',J('game.round.me.wait>0'));J('game.step(60*3)');T('touchEnd');J('game.step(10)');print('flames there before and after',n0,J(near),'nobody left holding',J("game.round.units.every(u=>!u.finger)"));pg.dispatch_event('#blast','pointerdown');print('no second blast yet',J('!game.round.me.shot'))
        # with a helicopter chosen, holding hands the job to the nearest hose
        J("game.S.crews=['crew'];game.S.bays=[{t:'heli',l:1}]");go(5);J('game.step(5)');b=J('game.L.b[0]');tap(b[1],b[2]);J('game.step(60*2)');pg.tap('#early');J('game.step(60*4)');pg.tap('[data-k=heli]')
        F=J("(()=>{const t=game.round.targets.filter(t=>t.k==1)[0];return game.proj(t.x,t.y,t.z)})()");T('touchStart',*F);J('game.step(40)');print('helicopter chosen, hose answers:',J("game.round.units.filter(u=>u.finger).map(u=>u.type).join()"));T('touchEnd');J('game.station()')
        # the settings page, then a fire inside a house: the ring on the wall, and the glowing spot
        J('delete game.S.aim;game.station()');pg.tap('#opts');a=J("document.querySelector('.aims [aria-pressed=true]').dataset.aim");pg.tap('[data-aim=plain]');print('aim at first',a,'after a tap',J('game.S.aim'),'saved',J("JSON.parse(localStorage['firehouse.v4']).aim"));pg.tap('#sheet [data-close]')
        J("game.S.crews=['crew'];game.S.bays=[];game.S.me={power:1}");go(2);J('game.step(5)');b=J('game.L.b.find(b=>b.own)');tap(b[1],b[2]);J('for(let i=0;i<60*9;i++)game.tick(1/60)')
        own='game.L.b.findIndex(b=>b.own)';hz=f'game.round.bigJet(game.round.u0,{own})';w=J(f'(()=>{{const b=game.L.b[{own}],w=toWorld(b,0,b[4]/2);return game.proj(w[0],game.E.groundAt(b[1],b[2])+1.4,w[1])}})()');heat=f'game.E.dbg(6,game.L.b[{own}][6])'
        T('touchStart',*w);J('game.step(50)');print('spraying the wall: ring is on a building',J('landing().i>=0&&sight.visible'));T('touchEnd');J('game.step(5)');q=J(f'(()=>{{const h={hz};window.jet=h;return game.proj(h.x,h.y+round.jetLen(h)*.2,h.z)}})()');a=J(heat);f0=J('jet.f');T('touchStart',*q);J('game.step(70)');print('spraying the flames: water goes in',J('game.round.into>=0'),'they shrink',J('jet.f')<f0,'the fire inside goes down',a>J(heat));T('touchEnd');J('game.station()')
        # the first lesson: a line drawn across the grass and right over the road. Only the grass is dug
        J("game.S.bays=[];game.load(0)");ready();J('game.step(5)');L=J("(()=>{const l=firstLine(),r=game.L.rx(l[0][1]);return [game.proj(l[0][0],game.E.groundAt(...l[0]),l[0][1]),game.proj(r+7,game.E.groundAt(r+7,l[0][1]),l[0][1]),r,l[0][1],l[0][0]]})()");T('touchStart',*L[0])
        for k in range(1,21):T('touchMove',L[0][0]+(L[1][0]-L[0][0])*k/20,L[0][1]+(L[1][1]-L[0][1])*k/20);J('game.step(2)')
        T('touchEnd');J('for(let i=0;i<60*17&&!round.lit&&round.u0.jobs.length;i++)game.tick(1/60)');dug=J('round.u0.dug');print('line over the road: dug',round(dug,1),'of',round(L[2]+7-L[4],1),'m; road untouched',J(f"[-1,-.5,0,.5,1].every(d=>game.E.groundAt({L[2]}+d,{L[3]})>game.E.groundAt({L[2]}+d,{L[3]}+3)-.6)&&!round.L.wild"),'other side dug',J(f'game.E.cellFuel({L[2]}+4,{L[3]})==0'));pg.screenshot(path='/tmp/t10.png');J('game.station()')
    if on('8'):
        # the harbor: take the fireboat, put out the boat with it, and see that it stays on the water, that crews stay off it, and that a streak grows
        J("game.S.crews=['crew'];game.S.bays=[];game.S.me={power:1};game.S.won={harbour:2}");go(4);J('game.step(5)');pg.tap('[data-t=u1]');b=J('game.L.b.find(b=>b.own)');tap(b[1],b[2]);J('game.step(30)');print('unit',J('game.round[game.unit].type'),'tools',J('game.round.units.length'))
        J("window.wrong=[0,0,0];window.watch=()=>{const r=game.round,L=game.L,f=r.units.find(u=>u.boat),c=r.u0;if(!L.water(f.x,f.z,.4))wrong[0]++;if(L.water(c.x,c.z))wrong[1]++;if(f.water<f.cap*.9)wrong[2]++}")
        for k in range(60):
            q=J("(()=>{const r=game.round;let b=null;r.jets.forEach(j=>j&&j.forEach(o=>{if(o.f>0&&(!b||o.f>b.f))b=o}));if(!b&&r.targets.length)b=r.targets.find(t=>t.k);return b&&game.proj(b.x,b.y+(b.f||0)*2,b.z)})()")
            if J("game.mode()")=='done':break
            if q:T('touchStart',q[0],min(q[1]+J("typeof LIFT=='number'&&aiming()=='above'?LIFT:0"),600))
            J('for(let i=0;i<90&&game.mode()!="done";i++){game.tick(1/60);watch()}')
            if q:T('touchEnd')
            J('for(let i=0;i<12&&game.mode()!="done";i++){game.tick(1/60);watch()}')
        print('harbor: seconds',round(J('game.round.ft')),'boats',J("game.round.state.join('')"),'fireboat off the water, crew in the water, boat dry:',J('wrong'),'best streak',J('game.round.run_.best'))
        pg.wait_for_selector('#card:not([hidden])');time.sleep(2);print('badge',J("(document.querySelector('#rank .badge')||{}).textContent"),'bill',J("document.getElementById('bill').textContent")[:90])
        # every place loads and dresses itself; loading many in a row leaves nothing behind
        for n in (0,7,10,13,14,21,23,24):J(f'game.load({n})');ready();J('game.step(20)');print(n,J("[game.L.name,game.L.place,game.R.info.memory.geometries,game.R.info.programs.length].join(' ')"))
        J('game.station()');pg.tap('#gear [data-ranks]');print('badges',J("[...document.querySelectorAll('.badges li')].map(e=>e.className+' '+e.textContent).join(' | ')"))
    if on('9'):
        # a gas leak: tap the red wheel, somebody walks there and shuts it; then the flames can go out
        J("game.S.crews=['crew','crew'];game.S.bays=[{t:'engine',l:1}];game.S.me={power:1};game.S.stars=Object.fromEntries([...Array(25)].map((_,i)=>[i,7]))");go(10);J('game.step(5)');q=J("[game.round.valves[0].sx,game.round.valves[0].sy]");T('touchStart',*q);T('touchEnd');J('game.step(2)');print('wheel: somebody was called',J('game.round.valves[0].called'))
        for k in range(20):
            J('game.step(30)')
            if J("game.round.valves[0].st")!='in':break
        print('gas off after',J('+game.round.ft.toFixed(1)'),J('game.round.valves[0].st'))
        # the board has four offers on one screen; today's call lends a team, pays once, and remembers the best time
        J('game.station()');pg.tap('#answer');print('offers',J("document.querySelectorAll('[data-offer]').length"),'fit',J("$q('.board').scrollHeight<=$q('.board').clientHeight+1&&$q('.board').getBoundingClientRect().bottom<=innerHeight"))
        J("game.S.held=0");m=J('game.S.money');pg.tap('[data-offer].l4');print("today's call",J("$q('#sheet').innerText.replace(/\\n+/g,' | ')")[:330]);pg.tap('#sheet [data-go]');ready()
        print('team',J("game.round.units.map(u=>u.type).join()"),'own units kept',J('game.S.crews.length+game.S.bays.length'));J('game.round.finish([]);game.round.won=true;finish()');time.sleep(2.2);print('won',J('JSON.stringify([game.S.daily,game.S.dailies])'),J("$q('#card').innerText.replace(/\\n+/g,' | ')")[:260])
        # the gold helmet: the harder version of a call with three stars
        J('game.station()');pg.tap('#calls');pg.locator('[data-c="1"]').scroll_into_view_if_needed();pg.tap('[data-c="1"]');pg.tap('[data-gold]');leave();J('game.step(5)');J('game.round.finish([]);game.round.won=true;finish()');time.sleep(2.2);print('gold',J('JSON.stringify(game.S.gold)'),J("$q('#card').innerText.replace(/\\n+/g,' | ')")[:260]);pg.screenshot(path='/tmp/t9.png')
        J('game.station()');pg.tap('#opts');print('diary',J("$q('.grown').textContent"))
    print('errors',E)
