// The sandbox: camera, tools, moulds, shells, waves, undo and saving.
'use strict';
const $=i=>document.getElementById(i),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),TAU=Math.PI*2;
const LS={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}};
let opt={sound:true,stay:false,slot:0,flag:0,tips:0,seen:{}};try{opt={...opt,...JSON.parse(LS.get('sandbox.opt')||'{}')}}catch(e){}sound=opt.sound;
const saveOpt=()=>LS.set('sandbox.opt',JSON.stringify(opt));
document.addEventListener('visibilitychange',()=>{if(document.hidden)store();if(Snd.ctx)document.hidden?Snd.ctx.suspend():sound&&Snd.ctx.resume()});addEventListener('pagehide',()=>store());

// ---------- camera: moves over the beach, turns all the way round, tilts from low to straight down ----------
const HOME={x:CX,z:64,yaw:0,pitch:.74,d:104};let cam0={...HOME},goal={...HOME},cw=0,ch=0;
let shift=50,footH=190;function frame(dt=1/60){
  const w=innerWidth,h=innerHeight;if(w!=cw||h!=ch){cw=w;ch=h;R.setPixelRatio(Math.min(devicePixelRatio||1,2)*qual);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
  goal.x=clamp(goal.x,-2,WX+2);goal.z=clamp(goal.z,4,104);goal.d=clamp(goal.d,26,200);goal.pitch=clamp(goal.pitch,.20,1.50);
  const k=1-Math.pow(.5,dt/.055);for(const q in cam0)cam0[q]+=(goal[q]-cam0[q])*k;const y=(cam0.y??2);cam0.y=y+(Math.max(0,edgeY(cam0.x,cam0.z))*.8-y||0)*k*.5;goal.y=cam0.y;
  // the trays cover the bottom of the screen, so aim a little lower than the middle
  const q=Math.cos(cam0.pitch),d=cam0.d*(w>h?.72:1);cam.position.set(cam0.x+Math.sin(cam0.yaw)*q*d,cam0.y+Math.sin(cam0.pitch)*d,cam0.z+Math.cos(cam0.yaw)*q*d);let g=edgeY(cam.position.x,cam.position.z)+3;{const x=cam.position.x,z=cam.position.z;if(x>0&&z>0&&x<WX&&z<WZ)g=Math.max(g,E.topAt(x,z)+2.5)}   // never inside a tower
  if(cam.position.y<g)cam.position.y=g;
  cam.lookAt(cam0.x,cam0.y,cam0.z);if(!document.body.classList.contains('photo')){shift+=(clamp((footH-88)/2,h*.05,h*.22)-shift)*k;cam.setViewOffset(w,h,0,shift,w,h)}else cam.clearViewOffset();cam.updateMatrixWorld();
  spray.material.uniforms.uS.value=R.getPixelRatio()*h/(2*Math.tan(cam.fov*Math.PI/360));sky.position.copy(cam.position);
  // the shadow map follows the view, in whole steps so edges do not shimmer
  const r=clamp(cam0.d*.42,22,48),st=r/64,sx=Math.round(cam0.x/st)*st,sz=Math.round(cam0.z/st)*st;const sc=sun.shadow.camera;if(Math.abs(sc.right-r)>2){sc.left=sc.bottom=-r;sc.right=sc.top=r;sc.updateProjectionMatrix()}sun.target.position.set(sx,2,sz);sun.position.set(sx,2,sz).addScaledVector(SUN,90)}
const proj=(x,y,z)=>{V2.set(x,y,z).project(cam);return[(V2.x+1)/2*cw,(1-V2.y)/2*ch,V2.z]};
const ray=new T3.Raycaster(),mouse=new T3.Vector2();const aim=(x,y)=>{ray.setFromCamera(mouse.set(x/cw*2-1,1-y/ch*2),cam);return ray.ray};
// where a screen point meets the sand, the sea or a castle
// old: heights from when the finger went down, so a growing mound does not push the stroke sideways
const oldY=(a,x,z)=>{const i=Math.max(0,Math.min(NX-2,x*3-.5)),k=Math.max(0,Math.min(NZ-2,z*3-.5)),p=i|0,q=k|0,u=i-p,v=k-q,o=q*NX+p;return(a[o]*(1-u)+a[o+1]*u)*(1-v)+(a[o+NX]*(1-u)+a[o+NX+1]*u)*v};
function pick(x,y,castle,old){const{origin:o,direction:d}=aim(x,y);let hit=null;if(d.y<-.004){let t=Math.max(0,(16-o.y)/d.y);for(let i=0;i<900&&t<520;i++){const px=o.x+d.x*t,py=o.y+d.y*t,pz=o.z+d.z*t,in_=px>.2&&pz>.2&&px<WX-.2&&pz<WZ-.2;let g=in_?old?oldY(old,px,pz):E.groundAt(px,pz):edgeY(px,pz);if(pz<34)g=Math.max(g,E.info(8));if(py<=g){hit={x:px,y:g,z:pz,t,inside:in_,p:0,n:[0,1,0]};break}t+=Math.max(.15,(py-g)*.35)}}
  if(castle)for(const[a,b]of[[0,0],[.0012,.0017]]){const p=E.ray(o.x,o.y,o.z,(d.x+a)*520,(d.y+b)*520,d.z*520);if(p){const q=F32(E.rayAt(),7),t=q[6]*520;if(!hit||t<hit.t)hit={x:q[0],y:q[1],z:q[2],t,inside:true,p,n:[q[3],q[4],q[5]]};break}}return hit}
function pan(ax,ay,bx,by){const Y=cam0.y,g=(x,y)=>{const{origin:o,direction:d}=aim(x,y);if(d.y>-.05)return null;const t=(Y-o.y)/d.y;return[o.x+d.x*t,o.z+d.z*t]};const a=g(ax,ay),b=g(bx,by);if(!a||!b){const s=goal.d*.0016;const c=Math.cos(goal.yaw),n=Math.sin(goal.yaw),dx=(ax-bx)*s,dz=(ay-by)*s;goal.x+=c*dx+n*dz;goal.z+=-n*dx+c*dz;return}const m=goal.d*.2;goal.x+=clamp(a[0]-b[0],-m,m);goal.z+=clamp(a[1]-b[1],-m,m);cam0.x=goal.x;cam0.z=goal.z}

// ---------- what is on the beach ----------
let D=[],deco=[],buried=[],uid=1,time=0,sea=0,bits=[],tab='sand',waves=[],queue=[],nextAt=0,stormN=0,past=[],future=[],dirty=false,scrape=0,bedAt=0,settling=false,tw=0,before=null,palOpen=false;
const tool={sand:'dig',castle:0,deco:'flag',water:'pour',look:'move'},size={sand:1,castle:1,deco:1},colour={sand:0,castle:0,deco:0};let power=3,turn=0;
const bs=i=>F32(E.buildingState(),(i+1)*10).subarray(i*10,i*10+10);
const say=(t,s=3.2)=>{$('say').textContent=t;$('say').hidden=!t;say.until=time+s};
function flash(id,c){const e=typeof id=='string'?$(id):id;if(!e)return;e.classList.remove(c);void e.offsetWidth;e.classList.add(c)}
function ui(){$('undo').disabled=!past.length;$('redo').disabled=!future.length}
function newBeach(seed){
  E.begin(1,0);E.setSink(opt.stay?0:1);clearCastles();for(const d of deco)decoHide(d);D=[];deco=[];uid=1;bits=[];sea=0;stopWaves();before=null;$('back').hidden=true;
  E.prop(0,12,52,.7);E.prop(1,51,60,.3);E.prop(2,55,45,-.6);buildToys();buried=[];const r=rng(seed);for(let i=0;i<95;i++)bury(r);for(let i=0;i<9;i++)wash(5+r()*54,40+r()*46,r);grass.place()}
function stopWaves(){waves=[];queue=[];stormN=loop_=0;settling=false;for(const v of mats.waves.uWv.value)v.set(0,0,1,0)}
// start again with a clean beach. One undo brings the old one back.
function fresh(){push();const p=past,b=before;newBeach(Math.random()*1e6|0);past=p;before=b;bedAt=0;dirty=true;sync(true);ui();tray();say('A fresh beach. Undo brings the old one back',4)}
function bury(r=Math.random){const w=FINDS.map(k=>DECO[k].find),t=w.reduce((a,b)=>a+b);let q=r()*t,i=0;while((q-=w[i])>0)i++;const k=FINDS[i];buried.push({k,x:4+r()*(WX-8),z:34+r()*58,d:.35+(DECO[k].deep||0)+r()*1.8})}
function wash(x,z,r=Math.random){const w=['scallop','clam','spiral','star','pebble','green','weed','stick','feather'];addDeco({k:w[r()*w.length|0],s:1,c:0,x,z,yaw:r()*TAU,wild:1})}

// ---------- decorations. They sit on the sand or on a castle chunk, fall when it falls, and light ones float away ----------
function addDeco(d){d.on=d.on??null;deco.push(d);decoShow(d);d.pos.set(d.x||0,d.y||0,d.z||0);placeDeco(d);return d}
function dropDeco(d){decoHide(d);deco.splice(deco.indexOf(d),1)}
const pieceOf=d=>{if(!d.on)return-1;const b=D.find(b=>b.u==d.on[0]);return b&&b.p0>=0?b.p0+d.on[1]:-1};
function placeDeco(d){const p=pieceOf(d);if(p>=0){const o=p*4,a=pieceA,q=MAXP*4+o;if(a[o+1]>-50&&a[MAXP*8+o+2]<.5){Q1.set(a[q],a[q+1],a[q+2],a[q+3]);d.pos.set(...d.lp).applyQuaternion(Q1);d.pos.x+=a[o];d.pos.y+=a[o+1];d.pos.z+=a[o+2];d.quat.copy(Q1).multiply(Q2.set(...d.lq));d.y=d.pos.y;decoMove(d);return}
    letGo(d)}
  const x=clamp(d.x,.5,WX-.5),z=clamp(d.z,.5,WZ-.5),g=E.groundAt(x,z);let y=g;const e=.5,nx=E.groundAt(x-e,z)-E.groundAt(x+e,z),nz=E.groundAt(x,z-e)-E.groundAt(x,z+e),K=DECO[d.k];
  if(K.float)y=g+Math.max(0,E.depthAt(x,z)-.15);if(d.vy!==undefined&&d.y>y+.02){d.vy-=1.6;d.y+=d.vy/60;d.x+=d.vx||0;d.z+=d.vz||0;if(d.y<=y){d.y=y;d.vy=undefined;if(!d.wild)Snd.pat()}}else{d.y=y;d.vy=undefined}
  if(d.tip)d.tip=Math.min(1.45,d.tip+.09*d.tip+.01);const up=K.stand;V1.set(up?nx*.15:nx,1,up?nz*.15:nz).normalize();d.quat.setFromUnitVectors(V2.set(0,1,0),V1).multiply(Q2.setFromAxisAngle(V2,d.yaw));if(d.tip)d.quat.multiply(Q2.setFromAxisAngle(V2.set(1,0,0),d.tip));d.pos.set(d.x,d.y+(d.tip&&d.vy===undefined?.12:0),d.z);decoMove(d)}
// what it stood on is gone: it drops, and tall things fall over
function letGo(d){d.on=null;d.x=d.pos.x;d.z=d.pos.z;d.y=d.pos.y;d.vy=0;const a=Math.random()*TAU;d.vx=Math.cos(a)*.03;d.vz=Math.sin(a)*.03;d.yaw=a;if(DECO[d.k].stand)d.tip=.05}
function moveDeco(dt){const near=waves.length||settling||bedAt<2||time<3;for(let i=deco.length-1;i>=0;i--){const d=deco[i];
    if(d.on&&(N+i)%20==0){const b=D.find(b=>b.u==d.on[0]);if(!b||!E.sandAt(b.i,d.pos.x-b.x,d.pos.y-b.y-.12,d.pos.z-b.z))letGo(d)}
    if(!d.on){const h=near?E.depthAt(d.x,d.z):0;if(h>.12){const a=E.speedAt(0,d.x,d.z),b=E.speedAt(1,d.x,d.z),v=Math.hypot(a,b),K=DECO[d.k],f=K.float?.8:v>8?.30:0;if(f){const x=clamp(d.x+a*dt*f,1,WX-1),z=clamp(d.z+b*dt*f,1,WZ-1);if(!E.solidAt(x,z)){d.x=x;d.z=z}d.yaw+=dt*v*.12*f;if(K.stand&&!d.tip&&v>9)d.tip=.05}if(d.z<8&&d.wild){dropDeco(d);continue}}}
    if(d.vy!==undefined||(d.tip&&d.tip<1.45)||(near&&(d.on?settling:true)&&(settling||(N+i)%4==0)))placeDeco(d)}}
const roomOf=d=>(DECO[d.k].r??.62)*SIZE[d.s];
// things on the sand do not end up inside each other or inside a wall
function makeRoom(d){for(let n=0;n<8;n++){let hit=false;for(const o of deco){if(o===d||o.on||o.wild)continue;const r=(roomOf(d)+roomOf(o))*.95,dx=d.x-o.x,dz=d.z-o.z,l=Math.hypot(dx,dz);if(l<r){const a=l>.02?Math.atan2(dz,dx):Math.random()*TAU;d.x=o.x+Math.cos(a)*r*1.02;d.z=o.z+Math.sin(a)*r*1.02;hit=true}}const s=E.solidAt(d.x,d.z);if(s){const b=D.find(b=>b.i==s-1);if(b){const a=Math.atan2(d.z-b.z,d.x-b.x);d.x+=Math.cos(a)*.5;d.z+=Math.sin(a)*.5;hit=true}}if(!hit)break}d.x=clamp(d.x,1,WX-1);d.z=clamp(d.z,1,WZ-1)}
function take(d){fly(d.pos);const k=d.k;dropDeco(d);if(DECO[k].find)found(k);dirty=true}
function found(k){Snd.ding(true);const n=!opt.seen[k];opt.seen[k]=1;saveOpt();const a=DECO[k].name;say(n?`New find: ${a}!`:`You found: ${a}`,2.4);step_('find')}
function fly(p){for(let i=0;i<14;i++){const a=Math.random()*TAU;bits.push({x:p.x,y:p.y+.4,z:p.z,vx:Math.cos(a)*5,vy:6+Math.random()*9,vz:Math.sin(a)*5,t:.6+Math.random()*.4,s:.22,c:[1,.86,.35],g:26})}}
// dug low enough over something buried? then it is yours
function dug(x,z,r){for(let i=buried.length-1;i>=0;i--){const b=buried[i],dx=b.x-x,dz=b.z-z;if(dx*dx+dz*dz<(r+.6)**2&&E.groundAt(b.x,b.z)<E.baseAt(b.x,b.z)-b.d){buried.splice(i,1);V1.set(b.x,E.groundAt(b.x,b.z),b.z);fly(V1.clone());found(b.k)}}
  for(const d of[...deco])if(d.wild&&!d.on&&(d.x-x)**2+(d.z-z)**2<(r*.8+.5)**2)take(d)}

// ---------- terrain tools ----------
const BR=[1.3,2.5,4.6],STEPS=[5,10,15,20,30,40,50];let level=0,lastP=null;   // STEPS: how deep or high one stroke goes, in cm
function sandAt(a,b){const r=BR[size.sand],t=tool.sand,n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/(r*.28)));let v=0;for(let k=1;k<=n;k++){const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n;v+=t=='paint'?E.paintAt(x,z,r):t=='flat'?E.levelAt(x,z,r,level,1):t=='smooth'?E.smoothAt(x,z,r):E.handAt(x,z,t=='dig'?0:1,r,STEPS[power]/10,1);if(t=='dig'||t=='flat')dug(x,z,r)}
  if(v>.02){scrape=Math.min(12,scrape+v*.4);if(t!='dig')Snd.pat();bedAt=0;dirty=true;if(t!='paint')grains(b,t=='raise'?1.2:.3,Math.min(10,2+v),r,t=='raise'?colour.sand:0);ui();if(t=='dig')step_('dig');if(t=='raise')step_('raise')}}
const GRAIN=[.62,.40,.19];const grainC=c=>c?[PALC[c].r*.8,PALC[c].g*.8,PALC[c].b*.8]:GRAIN;function grains(p,up,n,r,c=0){for(let i=0;i<n&&bits.length<700;i++){const a=Math.random()*TAU,q=Math.random()*r*.9;bits.push({x:p.x+Math.cos(a)*q,y:E.groundAt(clamp(p.x,1,WX-1),clamp(p.z,1,WZ-1))+up,z:p.z+Math.sin(a)*q,vx:Math.cos(a)*5,vy:3+Math.random()*8,vz:Math.sin(a)*5,t:.35+Math.random()*.25,s:.12+Math.random()*.16,c:grainC(c),g:60})}}

// ---------- moulds ----------
const MOULD=[['Tower','<path d="M8 27L10 11H8V5h4v3h2.500V5h3v3H20V5h4v6h-2l2 16z"/>'],['Square','<path d="M6 27V11H5V5h5v3h3.500V5h5v3H22V5h5v6h-1v16z"/>'],['Cone','<path d="M16 3l10 24H6z"/>'],['Wall','<path d="M2 27V11h5v4h4v-4h5v4h4v-4h5v4h5v12z"/>'],['Gate','<path d="M4 27V7h5v4h4V7h6v4h4V7h5v20h-7v-6a5 5 0 0 0-10 0v6z"/>'],['Keep','<path d="M9 29L10 9H8V2h4v3h2.500V2h3v3H20V2h4v7h-2l1 20z"/>']];
const childrenOf=u=>D.filter(d=>d.on==u);
// add to the engine and draw it
function raiseB(d,keep){const on=d.on?D.find(b=>b.u==d.on):null;E.setColour(d.c||0);if(d.t==3||d.t==4){oldWall(d);E.wallSpec(d.th,d.h||0,d.kA||0,d.kB||0,d.slope||0,d.eA||0,d.eB||0,d.style||0)}const n0=E.pieceCount(),i=E.build(d.t,d.s,d.x,d.z,d.rot,d.len||0,on?on.i:-1,keep?1:0,d.y||0,d.seed,1);if(i<0)return false;d.i=i;d.p0=n0;d.p1=E.pieceCount();d.y=bs(i)[2];E.setColour(colour.sand);if(d.vox){const n=E.voxMake(i);if(n==d.vox.length){U8(E.voxPtr(i),n).set(d.vox);E.voxSet(i)}d.vox=null}return true}
const bare=d=>D.some(c=>c.on==d.u&&E.mouldR(c.t,c.s)>E.mouldR(d.t,d.s)*.62);
function drawB(d){addCastle(d.i,d.p0,d.p1,bare(d),d.c||0)}
function redrawAll(){clearCastles();for(const d of D)if(d.i>=0)drawB(d);syncPieces()}
// Where would it go? It is nudged out of its neighbours, snaps on to wall ends, and stacks where you tap on a tower.
function planB(h){let t=tool.castle,s=size.castle,on=null,x=h.x,z=h.z,rot=-cam0.yaw+turn;const flatTop=b=>[0,1,5].includes(b.t),R=(t,s)=>E.mouldR(t,s)*(t==4?1.5:1),c=colour.castle;
  if(h.p){const b=D.find(b=>b.i==E.buildingOf(h.p-1));if(b&&b.t!=3&&b.t!=4)on=b}
  if(!on)for(const b of D)if(flatTop(b)&&!b.on&&Math.hypot(b.x-x,b.z-z)<E.mouldR(b.t,b.s)*.8)on=b;
  if(on&&t!=3&&t!=4){while(!flatTop(on)&&on.on)on=D.find(b=>b.u==on.on);
    if(flatTop(on)){let top=E.mouldR(on.t,on.s)*.82,kid=null;const fits=(q,k)=>E.mouldR(t,k)<=top*(t==2?1.22:1.02);
      kid=childrenOf(on.u).find(k=>Math.hypot(k.x-x,k.z-z)<E.mouldR(k.t,k.s)*.9);if(kid&&flatTop(kid)){on=kid;top=E.mouldR(on.t,on.s)*.82}
      while(s>0&&!fits(0,s))s--;let n=1,q=on;while(q.on){q=D.find(b=>b.u==q.on);n++}if(n>5)return{no:'That is high enough'};
      const r=E.mouldR(t,s),room=Math.max(0,top-r*.92);let dx=x-on.x,dz=z-on.z,l=Math.hypot(dx,dz);if(l<Math.max(.55,room*.45)||h.n[1]<.6&&room<1)dx=dz=0;else if(l>room){dx*=room/l;dz*=room/l}x=on.x+dx;z=on.z+dz;rot=on.rot+turn;
      for(let i=0;i<6;i++){let hit=0;for(const k of childrenOf(on.u)){const w=(E.mouldR(k.t,k.s)+r)*.94,ax=x-k.x,az=z-k.z,d=Math.hypot(ax,az);if(d<w){const a=d>.05?Math.atan2(az,ax):Math.atan2(on.z-k.z||.1,on.x-k.x||.1);x=k.x+Math.cos(a)*w;z=k.z+Math.sin(a)*w;hit=1}}if(!hit)break;if(Math.hypot(x-on.x,z-on.z)>room+.5)return{no:'No room left up there',x,z,t,s,rot,on:on.u,y:E.topOf(on.i)}}
      return{t,s,x,z,rot,c,on:on.u,y:E.topOf(on.i)}}}
  // on the sand: it centres on wall ends, corners and wall lines, and sits flush against what is next to it
  const me={t,s,x,z,rot,kA:0,kB:0,th:t==4?E.mouldR(4,s):0},r=E.mouldR(t,s);let snap=null,line=null;
  if(t==4){let m=1e9,q=null;for(const b of D)if(isWall(b)&&!b.on){const cs=Math.cos(b.rot),sn=Math.sin(b.rot),a=(x-b.x)*cs+(z-b.z)*sn,w=Math.abs(-(x-b.x)*sn+(z-b.z)*cs),o=Math.max(0,Math.abs(a)-b.len/2),l=Math.hypot(o,w);if(l<m&&w<2.4&&o<2.4)m=l,q={b,a,o}}
    if(q){const b=q.b,cs=Math.cos(b.rot),sn=Math.sin(b.rot),e=q.a>0?1:0,flip=Math.cos(rot-b.rot)<0;let a=clamp(q.a,-b.len/2,b.len/2);if(q.o>.3&&freeEnd(b,e))a=(e?1:-1)*(b.len/2+gateHalf(s)-.05);me.x=b.x+a*cs;me.z=b.z+a*sn;me.rot=b.rot+(flip?Math.PI:0);me.th=Math.max(1.3,b.th*1.12);snap=b;line=b}
    else{let m=2.6,q=null;for(const b of D)if(!b.on&&!isWall(b)&&b.t!=4){const l=Math.hypot(b.x-x,b.z-z)-E.mouldR(b.t,b.s)-gateHalf(s);if(l<m)m=l,q=b}
      if(q){let a=Math.atan2(z-q.z,x-q.x);if(q.t==1)a=q.rot+Math.round((a-q.rot)/(Math.PI/2))*Math.PI/2;else a=rot+turn*0+Math.round((a-rot)/(Math.PI/4))*Math.PI/4;const l=E.mouldR(q.t,q.s)+gateHalf(s)-.1;me.x=q.x+Math.cos(a)*l;me.z=q.z+Math.sin(a)*l;me.rot=a;snap=q}}}
  else{let m=1e9;const put=(w,X,Z,b,on)=>{if(w<m){m=w;me.x=X;me.z=Z;snap=b;line=on?b:null}};for(const b of D)if(isWall(b)&&!b.on){for(const e of[0,1]){const p=endPt(b,e),l=dist(x,z,p[0],p[1]);if(l<Math.max(1.5,r*.8))put(l*.55,p[0],p[1],b)}const cs=Math.cos(b.rot),sn=Math.sin(b.rot),a=(x-b.x)*cs+(z-b.z)*sn,w=Math.abs(-(x-b.x)*sn+(z-b.z)*cs);if(Math.abs(a)<b.len/2&&w<b.th/2+r*.75)put(w*.5+.5,b.x+a*cs,b.z+a*sn,b,1)}
    if(snap&&t==1&&!turn)me.rot=snap.rot;
    if(!snap&&t==1&&!turn){let m=r+3;for(const b of D)if(!b.on&&(b.t==1||b.t==4)){const l=dist(x,z,b.x,b.z)-(b.t==4?gateHalf(b.s):E.mouldR(1,b.s));if(l<m)m=l,me.rot=b.rot}}}
  const settle=()=>{for(let i=0;i<20;i++){let hit=0;for(const b of D){if(b.on||isWall(b))continue;const q=apart(me,b);if(q.d<-.02||(!snap&&q.d>.02&&q.d<1.1&&i<2)){me.x-=q.x*q.d;me.z-=q.z*q.d;hit=1;if(b.t==1&&(t==1||t==4)){ // line up the middles of square things when they are close
          const cs=Math.cos(b.rot),sn=Math.sin(b.rot),a=(me.x-b.x)*cs+(me.z-b.z)*sn,w=-(me.x-b.x)*sn+(me.z-b.z)*cs,k=E.mouldR(1,b.s)*.4;if(Math.abs(a)<k){me.x-=a*cs;me.z-=a*sn}else if(Math.abs(w)<k){me.x+=w*sn;me.z-=w*cs}}}}
    if(line&&hit){const cs=Math.cos(line.rot),sn=Math.sin(line.rot),w=-(me.x-line.x)*sn+(me.z-line.z)*cs;me.x+=w*sn;me.z-=w*cs}if(!hit)break}},tight=()=>D.some(b=>!b.on&&!isWall(b)&&apart(me,b).d<-.2);settle();if(tight()){snap=line=null;me.x=x;me.z=z;settle()}const full=tight();
  ({x,z,rot}=me);const th=me.th||undefined;
  if(!h.inside||z<24||x<3.5||z>95||x>WX-3.5)return{no:'Build further up the beach',x,z,t,s,rot,th};if(full)return{no:'No room there',x,z,t,s,rot,th};
  return{t,s,x,z,rot,c,th,on:null,y:null,snap:snap?snap.u:0}}
// how far apart two outlines are (below zero: how deep they overlap) and which way is out
function apart(A,B){const P=outline(A),Q=outline(B),ax=[];const cx=A.x-B.x,cz=A.z-B.z,l=Math.hypot(cx,cz);ax.push(l>.01?[cx/l,cz/l]:[1,0]);for(const[p,b]of[[P,A],[Q,B]])if(p.length==4)for(const e of[0,1])ax.push([Math.cos(b.rot+e*Math.PI/2),Math.sin(b.rot+e*Math.PI/2)]);
  for(const p of P.length>4&&Q.length==4?Q:Q.length>4&&P.length==4?P:[]){const o=P.length>4?A:B,dx=p[0]-o.x,dz=p[1]-o.z,m=Math.hypot(dx,dz);if(m>.01)ax.push([dx/m,dz/m])}
  let best=null;for(let[nx,nz]of ax){if(nx*cx+nz*cz<0){nx=-nx;nz=-nz}let a=1e9,b=-1e9;for(const p of P)a=Math.min(a,p[0]*nx+p[1]*nz);for(const p of Q)b=Math.max(b,p[0]*nx+p[1]*nz);if(!best||a-b>best.d)best={d:a-b,x:nx,z:nz}}return best}
function putB(p,quiet){if(!roomy(12)){say('That is as much castle as this beach can hold');return null}
  const d={u:uid++,t:p.t,s:p.s,x:p.x,z:p.z,rot:p.rot,len:p.len||0,on:p.on,c:p.c||0,seed:1+Math.random()*1e6|0};if(p.t==4)d.th=p.th||E.mouldR(4,p.s);
  D.push(d);if(!raiseB(d)){D.pop();return null}if(d.on){const b=D.find(b=>b.u==d.on);if(bare(b))redrawAll();else drawB(d)}else{drawB(d);fitWallsTo(d);linkAll()}
  if(!p.on)for(const w of[...deco])if(!w.on&&Math.hypot(w.x-p.x,w.z-p.z)<E.mouldR(p.t,p.s)*(p.t==4?1.8:1)+.6){if(w.wild)take(w);else{makeRoom(w);placeDeco(w)}}
  bedAt=0;dirty=true;Snd.play('t',.5,1.25-.12*p.s);const V={x:p.x,z:p.z};grains(V,p.on?E.topOf(d.i)-E.groundAt(p.x,p.z)-1:.6,16,E.mouldR(p.t,p.s)*1.2,p.c);ui();if(!quiet)step_('mould');return d}
function rebuildAll(){for(const d of D)if(d.i>=0&&!d.vox)keepVox(d);const keep=D.filter(d=>!d.dead);E.clearBuildings();D=[];for(const d of keep){if(d.on&&!D.some(b=>b.u==d.on))continue;D.push(d);if(!raiseB(d,true))D.pop()}redrawAll();linkAll()}
// the engine keeps a slot for every block ever built, so tidy up before it fills
function roomy(n){if(E.pieceCount()+n*6>4000||E.buildingCount()+n>250)rebuildAll();return E.pieceCount()+n*6<=4030&&E.buildingCount()+n<=254}
// remember exactly which sand a damaged building still has
function keepVox(d){const l=bs(d.i)[0];d.dead=l<=.02;if(!d.dead&&E.damaged(d.i)&&l<.997)d.vox=U8(E.voxSave(d.i),E.voxLen(d.i)).slice()}
function knock(b,quiet){for(const c of childrenOf(b.u))knock(c,quiet);for(const d of[...deco])if(d.on&&d.on[0]==b.u)dropDeco(d);dropSkin(b.i);E.eraseB(b.i);if(!quiet)grains({x:b.x,z:b.z},1.5,14,2,b.c||0);D.splice(D.indexOf(b),1)}
// ---- drawing a wall: the plan is worked out while the finger moves and built when it lifts
let lastTower=0;const apartAll=t=>D.every(b=>b.on||isWall(b)||apart(t,b).d>-.05);
function cornerTowers(line){if(!wallOpt.towers||!line)return[];const s=Math.max([0,1,2,2][wallOpt.h],[0,0,1,2][wallOpt.thick]),t=lastTower,o=[],P=line.pts,add=(p,rot)=>{const b={t,s,x:clamp(p[0],4,WX-4),z:clamp(p[1],25,94),rot,c:colour.castle,on:null,u:-1};if(apartAll(b)&&o.every(q=>apart(b,q).d>.6))o.push(b)},R=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
  if(line.closed&&!line.smooth)P.forEach(p=>add(p,R(P[0],P[1])));else if(line.closed){const n=clamp(Math.round(P.length/5),3,8);for(let i=0;i<n;i++){const k=Math.round(i*P.length/n)%P.length;add(P[k],R(P[k],P[(k+1)%P.length]))}}else{const n=P.length-1;if(!line.A)add(P[0],R(P[0],P[1]));if(!line.B)add(P[n],R(P[n-1],P[n]))}return o}
function planAct(a){a.stale=false;const line=wantedLine(a),tw=cornerTowers(line),plan=planWall(line,{towers:tw});a.line=line;a.tw=tw;a.plan=plan;const m=[a.m0,a.m1].map(m=>m&&m.b?m.b.u:0).join();if(m!=a.held){if(a.held!==undefined&&a.m1&&a.m1.b){Snd.play('t',.16,2.6);navigator.vibrate?.(8)}a.held=m}return plan}
function endWall(a){planAct(a);showPlan(null);const{line,plan,tw}=a;if(!plan.segs.length&&!plan.up.length&&!tw.length){say('Draw it a little longer');return}
  push();if(!roomy(plan.segs.length+plan.up.length+tw.length*4+6)){past.pop();ui();say('That is as much castle as this beach can hold');return}
  for(const t of tw)putB(t,true);const p=tw.length?planWall(line):plan;buildWall(p);bedAt=0;dirty=true;Snd.play('t',.5,1.1);for(const s of p.segs)grains({x:s.x,z:s.z},.5,5,s.th,s.c);step_('mould');ui();if(p.up.length&&!p.segs.length)say(p.up.length>1?'New look for these walls':'New look for this wall',2)}
function tapWall(h){const b=h&&h.p?D.find(b=>h.p-1>=b.p0&&h.p-1<b.p1):null;if(!b||!isWall(b)){say('Drag to build a wall. Tap a wall to change its look');return}const l=runOf(b),same=l.every(w=>w.th==THICK[wallOpt.thick]&&w.h==WALLH[wallOpt.h]&&w.style==wallOpt.style&&(w.c||0)==colour.castle);if(same){say('Pick another design, height or thickness, then tap the wall');return}
  push();roomy(l.length*2);restyle(l);syncPieces();linkAll();bedAt=0;dirty=true;Snd.play('t',.5,1);for(const s of l)grains({x:s.x,z:s.z},.5,5,s.th,s.c);ui();say('Wall changed',1.5)}

// ---------- a see-through copy under the finger, before you let go ----------
let ghost=null,ghostK='';function showGhost(p){if(!p||p.x===undefined){if(ghost)ghost.visible=false;return}const k=[p.t,p.s,p.k,p.c,p.th].join();if(k!=ghostK){if(ghost)scene.remove(ghost);ghostK=k;if(p.k){ghost=group(DECO[p.k].make());ghost.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.side=T3.DoubleSide;if(o.material.userData.tint&&p.c)o.material.color.copy(PALC[p.c])}});ghost.scale.setScalar(SIZE[p.s])}else{const r=E.mouldR(p.t,p.s),h=E.mouldH(p.t,p.s),m=ghostM;const G=p.t==2?new T3.ConeGeometry(r,h,24):p.t==1?new T3.BoxGeometry(2*r,h,2*r):p.t==4?new T3.BoxGeometry(2.6+3*r,h,p.th||r):new T3.CylinderGeometry(r*.82,r,h,24);G.translate(0,h/2,0);ghost=new T3.Mesh(G,m)}ghost.traverse(o=>{o.castShadow=false});scene.add(ghost)}ghost.visible=true;ghost.position.set(p.x,p.y,p.z);if(p.q)ghost.quaternion.copy(p.q);else ghost.rotation.set(0,-p.rot,0);if(p.no)ghostM.color.set('#e2321f');else ghostM.color.copy(PALC[p.c||0])}
const ghostM=new T3.MeshLambertMaterial({color:'#ffe9b8',transparent:true,opacity:.62,depthWrite:false});

// ---------- placing decorations ----------
function planDeco(h){const k=tool.deco,yaw=-cam0.yaw+turn;
  // flags go to the very top of what you tap; other things lie flat against a wall
  if(h.p&&DECO[k].stand){let b=D.find(b=>h.p-1>=b.p0&&h.p-1<b.p1);if(b&&(h.n[1]<.6||childrenOf(b.u).length)){while(childrenOf(b.u).length)b=childrenOf(b.u)[0];const side=b.t==3||b.t==4;const n=b.t==0||b.t==1||b.t==5?b.p1-1:b.p1-1;h={...h,x:side?h.x-h.n[0]*b.th*.45:b.x,z:side?h.z-h.n[2]*b.th*.45:b.z,y:E.topOf(b.i)-.05+(isWall(b)?((h.x-b.x)*Math.cos(b.rot)+(h.z-b.z)*Math.sin(b.rot))*b.slope:0),p:n+1,n:[0,1,0]}}}
  V1.set(...h.n);  const up=DECO[k].stand||h.p==0?V2.set(0,1,0):V2.copy(V1),q=new T3.Quaternion().setFromUnitVectors(new T3.Vector3(0,1,0),up).multiply(Q2.setFromAxisAngle(new T3.Vector3(0,1,0),yaw));return{k,s:size.deco,c:colour.deco,x:h.x,y:h.y,z:h.z,q,yaw,p:h.p}}
function putDeco(p,old){const k=p.k,d=old||{k,s:p.s,c:p.c};Object.assign(d,{x:p.x,z:p.z,y:p.y,yaw:p.yaw,on:null,wild:0,tip:0,vy:undefined});if(p.p){const i=p.p-1,b=D.find(b=>i>=b.p0&&i<b.p1);if(b){const o=i*4,a=pieceA,q=MAXP*4+o;Q1.set(a[q],a[q+1],a[q+2],a[q+3]).invert();V1.set(p.x-a[o],p.y-a[o+1],p.z-a[o+2]).applyQuaternion(Q1);d.lp=V1.toArray();d.lq=Q1.clone().multiply(p.q).toArray();d.on=[b.u,i-b.p0]}}
  if(!d.on)makeRoom(d);if(old)placeDeco(d);else addDeco(d);Snd.play('t',.22,2.2);dirty=true;step_('deco')}
function decoNear(x,y,wild,m=34){let b=null;for(const d of deco){if(wild&&!d.wild)continue;const[a,c,z]=proj(d.pos.x,d.pos.y+(d.tip?.2:DECO[d.k].stand?1.1*SIZE[d.s]:.35),d.pos.z);if(z>1)continue;const l=Math.hypot(a-x,c-y);if(l<m)m=l,b=d}return b}

// ---------- water ----------
const WAVES=[['Ripple',1.3],['Small',1.9],['Medium',2.5],['Big',3.2],['Giant',4.4]];
// Tap up to five and they roll in one after the other. The castle is remembered as it was before the first one.
function send(H){if(queue.length+waves.filter(w=>sea<w.t0).length>=5){say('Five waves are already on their way',2);return}
  if(!settling&&!waves.length&&!queue.length){before=snapshot();push();standing=count();$('back').hidden=true;nextAt=0}queue.push(H);settling=true;tw=0;launch();step_('wave');tray()}
function launch(){waves=waves.filter(w=>sea<w.end);while(queue.length&&sea>=nextAt){const i=[0,1,2,3,4,5].find(i=>!waves.some(w=>w.i==i));if(i===undefined)return;const H=queue.shift(),d=.5+.02*H,delay=.5+2.6*d;E.wave(H,d,CX,0,delay);mats.waves.uWv.value[i].set(sea+delay,H,d,CX);waves.push({i,H,t0:sea+delay,end:sea+delay+7.5});nextAt=sea+3.1;tw=0;Snd.play('t',.5,.6);if(tab=='water')tray()}}
let standing=0,loop_=0;const count=()=>D.filter(d=>d.i>=0&&!d.on&&bs(d.i)[0]>.5).length;
// a goal for those who want one: keep a flag flying while every wave is bigger than the last
const flying=()=>deco.filter(d=>d.k=='flag'&&!d.tip&&d.vy===undefined).length;
function plantFlag(){let b=null,m=-1;for(const d of D)if(d.i>=0&&!isWall(d)&&!childrenOf(d.u).length){const h=E.topOf(d.i);if(h>m)m=h,b=d}if(!b)return false;const t=tool.deco,s=size.deco;tool.deco='flag';size.deco=1;const p=planDeco({x:b.x,y:E.topOf(b.i),z:b.z,p:b.p1,n:[0,1,0],inside:true});tool.deco=t;size.deco=s;putDeco(p);return true}
function storm(){if(stormN){stormN=0;queue=[];tray();say('Flag game called off');return}if(settling){say('Wait for the sea to calm down first');return}let own=flying();if(!own){push();if(!plantFlag()){past.pop();ui();say('Build a tower first. The flag goes on top');return}}loop_=0;queue=[];syncPieces();send(1.5);stormN=1;say(own?'Keep your flag flying! Every wave is bigger':'A flag for your tower. Keep it flying! Every wave is bigger',4);tray()}
function flagDown(){const n=stormN-1,best=n>opt.flag;if(best){opt.flag=n;saveOpt()}stormN=0;queue=[];Snd.ding(n>2);say(`The flag is down! It flew through ${n} ${n==1?'wave':'waves'}`+(best?'. New best!':opt.flag?`. Best: ${opt.flag}`:''),7);tray()}
function settled(){E.calm();E.waveClear();settling=false;for(const v of mats.waves.uWv.value)v.y=0;waves=[];nextAt=0;
  // the sea leaves a few new shells where it stopped, and buries some more
  const t=F32(E.trailPtr(),NX*NZ);for(let n=0,k=0;n<4&&k<30&&deco.length<200;k++){const i=12+Math.random()*(NX-24)|0;let q=NZ-12;while(q>100&&t[q*NX+i]<.5)q--;if(q<=101)continue;const x=i/3,z=q/3-1-Math.random()*3;if(D.some(b=>Math.hypot(b.x-x,b.z-z)<4))continue;wash(x,z);n++}for(let i=0;i<3&&buried.length<120;i++)bury();
  const now=count();if(stormN){stormN++;again(1.35+.17*stormN);say(`Still flying! Wave ${stormN} is bigger`);tray();return}
  if(loop_){again(loop_);return}if(say.until-time>3.5&&/flag is down/.test($('say').textContent)){}else if(standing)say(now==standing?'Everything is still standing!':`${now} of ${standing} still standing`,4);else say('The sea left some shells behind',3);
  $('back').hidden=!before;dirty=true;tray()}
const again=H=>{queue.push(H);settling=true;tw=0;launch();tray()};
function pour(p){E.pourAt(p.x,p.z,1.1,.2);if(Math.random()<.7)for(let i=0;i<2;i++)bits.push({x:p.x+(Math.random()-.5)*.8,y:p.y+4+Math.random()*2,z:p.z+(Math.random()-.5)*.8,vx:0,vy:-9,vz:0,t:.45,s:.26,c:[.62,.87,.93],g:50});step_('pour')}

// ---------- undo, and putting it back after a wave ----------
function snapshot(){for(const d of D)if(d.i>=0)keepVox(d);const s={bed:F32(E.bedPtr(),NX*NZ).slice(),wt:F32(E.wetPtr(),NX*NZ).slice(),tint:U8(E.tintPtr(),NX*NZ*4).slice(),D:D.filter(d=>!d.dead).map(d=>({...d})),deco:deco.map(({pos,quat,i,vx,vz,...d})=>({...d,vy:undefined})),buried:buried.map(b=>({...b}))};for(const d of D)d.vox=null;return s}
function push(){past.push(snapshot());if(past.length>20)past.shift();future=[];ui()}
const calmNow=()=>{if(settling||waves.length||queue.length){E.calmWater();E.waveClear();stopWaves();E.calm()}};
function restore(s){calmNow();E.clearLoose();F32(E.bedPtr(),NX*NZ).set(s.bed);F32(E.wetPtr(),NX*NZ).set(s.wt);U8(E.tintPtr(),NX*NZ*4).set(s.tint);E.tintTouched();
  restoreD(s.D);
  E.bedChanged();buried=s.buried.map(b=>({...b}));for(const d of deco)decoHide(d);deco=[];syncPieces();for(const d of s.deco)addDeco({...d});bedAt=0;dirty=true;sync(true);syncSkins(300);ui();tray()}
// blocks that are the same in both keep standing; only the others are taken down and built again
const sig=d=>[d.u,d.t,d.s,d.c||0,d.x,d.z,d.y,d.rot,d.len,d.on,d.th,d.h,d.style,d.kA,d.kB,d.eA,d.eB,d.slope].join();
function restoreD(L){const old=new Map(D.map(d=>[d.u,d])),keep=new Set(),flat=(A,d)=>A.some(c=>c.on==d.u&&E.mouldR(c.t,c.s)>E.mouldR(d.t,d.s)*.62);let n=0;for(const d of L){const o=old.get(d.u);if(o&&o.i>=0&&!d.vox&&sig(o)==sig(d)&&bs(o.i)[0]>.997&&(!d.on||keep.has(d.on))&&flat(D,o)==flat(L,d))keep.add(d.u);else n++}
  if(E.pieceCount()+n*6>4000||E.buildingCount()+n>250||n>L.length*.7){D=L.map(d=>({...d,i:-1}));rebuildAll();return}
  for(const d of[...D].reverse())if(!keep.has(d.u)){dropSkin(d.i);E.eraseB(d.i)}D=[];for(const s of L){const o=old.get(s.u),d={...s,i:-1};if(keep.has(s.u)){d.i=o.i;d.p0=o.p0;d.p1=o.p1;D.push(d)}else{D.push(d);if(!raiseB(d,true))D.pop()}}for(const d of D)if(!keep.has(d.u))drawB(d);syncPieces();linkAll()}
function back(){if(!past.length)return;future.push(snapshot());restore(past.pop());$('back').hidden=true}
function redo(){if(!future.length)return;past.push(snapshot());restore(future.pop())}
function mend(){if(!before)return;push();restore(before);$('back').hidden=true;say('Just as it was before the waves')}
$('undo').onclick=back;$('redo').onclick=redo;$('back').onclick=mend;$('fresh').onclick=fresh;

// ---------- saving, in this browser ----------
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)},un64=t=>{const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u};
// long runs of the same byte are stored as a count
const rle=u=>{const o=[];for(let i=0;i<u.length;){let n=1;while(n<255&&i+n<u.length&&u[i+n]==u[i])n++;o.push(n,u[i]);i+=n}return Uint8Array.from(o)},unrle=(u,len)=>{const o=new Uint8Array(len);let k=0;for(let i=0;i+1<u.length;i+=2){o.fill(u[i+1],k,k+u[i]);k+=u[i]}return o};
function store(){if(!E||!dirty||settling)return;dirty=false;const n=NX*NZ,b=F32(E.bedPtr(),n),g=F32(E.basePtr(),n),w=F32(E.wetPtr(),n),q=new Int16Array(n),m=new Uint8Array(n);for(const d of D)keepVox(d);for(let i=0;i<n;i++){q[i]=Math.round((b[i]-g[i])*400);m[i]=clamp(w[i],0,1)*255}
  const ok=LS.set('sandbox.'+opt.slot,JSON.stringify({v:2,at:Date.now(),tint:b64(rle(U8(E.tintPtr(),n*4))),bed:b64(new Uint8Array(q.buffer)),wt:b64(m),D:D.filter(d=>!d.dead).map(({i,p0,p1,vox,dead,...d})=>vox?{...d,v:b64(rle(vox)),vn:vox.length}:d),deco:deco.map(({pos,quat,i,vy,vx,vz,...d})=>d),buried,uid}));for(const d of D)d.vox=null;if(!ok&&!store.said){store.said=1;say('This browser will not save your beach',4)}}
function open_(slot){opt.slot=slot;saveOpt();past=[];future=[];newBeach(slot*977+13);let s=null;try{s=JSON.parse(LS.get('sandbox.'+slot)||'null')}catch(e){}
  if(s&&(s.v==1||s.v==2)){const n=NX*NZ,b=F32(E.bedPtr(),n),g=F32(E.basePtr(),n),w=F32(E.wetPtr(),n),q=new Int16Array(un64(s.bed).buffer),m=un64(s.wt);if(q.length==n){for(let i=0;i<n;i++){b[i]=g[i]+q[i]/400;w[i]=m[i]/255}E.bedChanged();E.calmWater();if(s.tint){U8(E.tintPtr(),n*4).set(unrle(un64(s.tint),n*4));E.tintTouched()}D=s.D.map(({v,vn,...d})=>({...d,i:-1,vox:v?unrle(un64(v),vn):null}));uid=s.uid;rebuildAll();for(const d of deco)decoHide(d);deco=[];syncPieces();for(const d of s.deco)if(DECO[d.k])addDeco(d);buried=s.buried}}
  dirty=false;goal={...HOME};cam0={...HOME};bedAt=0;sync(true);syncSkins(300);ui();tray()}

// ---------- first steps: a tip at a time, each goes when it is done ----------
const TIPS=[['dig','Drag on the sand to dig'],['raise','Now tap Raise and pile some up'],['mould','Tap Castle and put down a tower'],['find','Dig around or tap shells to collect them'],['deco','Tap Decorate and add a flag'],['wave','Tap Water and send a wave']];
function step_(k){const t=TIPS[opt.tips];if(t&&t[0]==k){opt.tips++;saveOpt();const n=TIPS[opt.tips];setTimeout(()=>{if(n)tip()},k=='find'?1800:500)}}
const tip=()=>{const t=TIPS[opt.tips];if(t){say(t[1],60);const id={mould:'castle',deco:'deco',wave:'water'}[t[0]];if(id)flash('tab-'+id,'hop');else if(t[0]=='raise')flash(document.querySelector('[data-t="raise"]'),'hop')}};

// ---------- buttons ----------
const I={dig:'<path d="M20 3l9 9M24.500 7.500L14 18M6 15l11 11-5 2c-5 1.500-9.500-3-8-8z" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>',raise:'<path d="M2 28c4-1 6-14 14-14s10 13 14 14zM16 1l6 7h-4v4h-4V8h-4z"/>',flat:'<path d="M3 19h26v8H3zM5 6h8v9H5zM16 10h11v5H16z" /><path d="M3 19h26" stroke="currentColor" stroke-width="2"/>',smooth:'<path d="M2 21c5 0 5-9 10-9s5 7 10 7 4-4 8-4v12H2z"/>',erase:'<path d="M5 9h22M12 9V5h8v4M8 9l1.500 18h13L24 9" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>',
 paint:'<path d="M27 3c2 2-5 11-9 14l-3-3C18 10 25 1 27 3z"/><path d="M13 16l4 4c1 5-4 8-13 7 4-2 2-9 9-11z"/>',back:'<path d="M6 28V12H4V6h4v3h3V6h4v3h2V6h4v6h-2v4M27 20a6 6 0 1 1-3-4M25 11v5h-5" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>',pour:'<path d="M4 9l16-5 5 15-13 6z"/><path d="M5 17c-2 4-3 6-3 8a3 3 0 0 0 6 0c0-2-1-4-3-8z"/>',move:'<path d="M16 2v28M2 16h28M11 7l5-5 5 5M11 25l5 5 5-5M7 11l-5 5 5 5M25 11l5 5-5 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',spin:'<path d="M27 16a11 8 0 1 1-6-7M22 2v8h-8" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>',wave:'<path d="M2 26C4 12 13 5 22 7c7 2 9 7 6 11-3 3-8 0-7-3M12 26c1-4 3-7 6-8M2 28h28" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/>',shell:'<path d="M16 27C6 23 2 16 4 10c1-4 5-4 7-2 1-4 9-4 10 0 2-2 6-2 7 2 2 6-2 13-12 17zM16 25V9M11 22L8 11M21 22l3-11" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>',eye:'<path d="M2 16c6-11 22-11 28 0-6 11-22 11-28 0z" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="16" cy="16" r="4.500"/>',photo:'<path d="M3 9h6l2.500-4h9L23 9h6v17H3z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="16" cy="17" r="4.500"/>',top:'<path d="M16 2v17M9 12l7 7 7-7M4 27h24" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>',low:'<path d="M2 25h28M4 19l6-9 5 6 4-5 9 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',turn:'<path d="M6 12C10 5 23 6 25 15s-9 13-15 8M5 4v9h9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'};
const svg=k=>`<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">${I[k]||k}</svg>`;
const TB=[['sand','Sand',I.dig],['castle','Castle',MOULD[0][1]],['deco','Decorate',I.shell],['water','Water',I.wave],['look','Look',I.eye]];let pics={};
const T=(t,name,ic,on,x='')=>`<button class="t${x.includes('none')?' none':''}" data-t="${t}" aria-pressed="${on}">${ic}${name}${x.replace('none','')}</button>`,C=(c,name,on,x='')=>`<button class="c ${x}" data-c="${c}" ${on===null?'':`aria-pressed="${on}"`}>${name}</button>`;
const SZ=['Small','Medium','Large'],DOT=[8,13,19].map(r=>`<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="${r/2+1}"/></svg>`);
const sizes=k=>SZ.map((n,i)=>`<button class="c dot" data-c="s${i}" aria-label="${n}" aria-pressed="${size[k]==i}">${DOT[i]}</button>`).join('');
// the colour button shows the colour in hand; tapping it opens the whole row of colours
const colBtn=()=>`<button class="c" data-c="col" aria-label="Colour" aria-expanded="${palOpen}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.500" fill="${COLOURS[colour[tab]][1]}" stroke="#12343f" stroke-width="1.500"/></svg>Colour</button>`;
const swatches=()=>`<div class="row pal">${COLOURS.map(([n,c],i)=>`<button data-p="${i}" aria-label="${n}" aria-pressed="${colour[tab]==i}" style="background:${c}">${i?'':'<svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 19L19 5" stroke="#12343f" stroke-width="3" stroke-linecap="round"/></svg>'}</button>`).join('')}</div>`;
const SHAPES=[['line','Line','<path d="M5 26L27 6"/>'],['curve','Curve','<path d="M4 24C10 2 20 32 28 8"/>'],['box','Box','<path d="M6 7h20v18H6z"/>'],['ring','Ring','<circle cx="16" cy="16" r="11"/>']];
const LOOK=['<path d="M1 23V5h7v5h6V5h7v5h6V5h7v5h5v13z"/>','<path d="M1 23V15a8 9 0 0 1 8-9h22a8 9 0 0 1 8 9v8z"/>','<path d="M1 23V12L7 2l6 10 7-10 7 10 6-10 6 10v11z"/>','<path d="M1 5h17v5H1zM20 5h19v5H20zM1 12h9v5H1zM12 12h16v5H12zM30 12h9v5h-9zM1 19h17v4H1zM20 19h19v4H20z"/>','<path d="M1 23V4h38v19h-5v-5a4 5 0 0 0-8 0v5h-2v-5a4 5 0 0 0-8 0v5h-2v-5a4 5 0 0 0-8 0v5z"/>','<path d="M1 23V10c4-7 8-7 12 0 4 5 8 5 12 0 4-7 9-7 14 0v13z"/>'];
const stepper=(k,n,v)=>`<div class="stp"><button data-c="${k}-" aria-label="Less ${n.toLowerCase()}" ${v?'':'disabled'}>\u2212</button><span>${n}<i>${[0,1,2,3].map(i=>`<b class="${i<=v?'f':''}"></b>`).join('')}</i></span><button data-c="${k}+" aria-label="More ${n.toLowerCase()}" ${v<3?'':'disabled'}>+</button></div>`;
function tray(){const old=[...$('tray').querySelectorAll('.row')].map(e=>e.scrollLeft),same=tray.t==tab;tray.t=tab;if(!same)palOpen=false;let a='',b='',more='';
  if(tab=='sand'){a=[['dig','Dig'],['raise','Raise'],['flat','Flatten'],['smooth','Smooth'],['paint','Paint']].map(([k,n])=>T(k,n,svg(k),tool.sand==k)).join('');b=`${sizes('sand')}`+(tool.sand=='dig'||tool.sand=='raise'?`<button class="c" data-c="less" aria-label="Less" ${power?'':'disabled'}>\u2212</button><b id="depth">${STEPS[power]} cm</b><button class="c" data-c="more" aria-label="More" ${power<STEPS.length-1?'':'disabled'}>+</button>`:'')+(tool.sand=='raise'||tool.sand=='paint'?colBtn():'')}
  if(tab=='castle'){a=[5,0,1,2,3,4].map(i=>T(i,MOULD[i][0],svg(MOULD[i][1]),tool.castle===i)).join('')+T('paint','Paint',svg('paint'),tool.castle==='paint')+T('erase','Remove',svg('erase'),tool.castle==='erase');b=`${sizes('castle')}${C('turn',svg('turn')+'Turn',null)}${colBtn()}`;
    if(tool.castle===3){b=SHAPES.map(([k,n,p])=>`<button class="c st" data-c="sh:${k}" aria-pressed="${wallOpt.shape==k}"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${p}</svg>${n}</button>`).join('')+`<button class="c st" data-c="towers" aria-pressed="${wallOpt.towers}"><svg viewBox="0 0 32 32" fill="currentColor">${MOULD[0][1]}</svg>Towers</button>`;
      more=`<div class="row">${STYLES.map((n,i)=>`<button class="c st" data-c="st:${i}" aria-pressed="${wallOpt.style==i}"><svg viewBox="0 0 40 24" fill="currentColor" fill-rule="evenodd">${LOOK[i]}</svg>${n}</button>`).join('')}</div><div class="row">${stepper('thick','Thick',wallOpt.thick)}${stepper('h','High',wallOpt.h)}${colBtn().replace('Colour</button>','</button>').replace('class="c"','class="c one"')}</div>`}}
  if(tab=='deco'){a=Object.keys(DECO).map(k=>T(k,DECO[k].name.split(' ').pop().replace(/^./,c=>c.toUpperCase()),`<img src="${pics[k]}" alt="">`,tool.deco==k)).join('')+T('erase','Remove',svg('erase'),tool.deco=='erase');b=`${sizes('deco')}${C('turn',svg('turn')+'Turn',null)}${colBtn()}`}
  if(tab=='water'){const n=queue.length+waves.filter(w=>sea<w.t0).length;a=WAVES.map(([n,h],i)=>`<button class="t w" data-w="${h}"><svg viewBox="0 0 32 32"><g transform="translate(16 28) scale(${.5+i*.13}) translate(-16 -28)">${I.wave}</g></svg>${n}</button>`).join('');b=(queue.length?`<button class="c on" data-c="stopq" aria-label="Cancel the waiting waves"><span class="dots">${'<i></i>'.repeat(n)}</span>${n} coming \u00d7</button>`:'')+(before?C('mend',svg('back')+'Restore',null):'')+C('pour',svg('pour')+'Pour',tool.water=='pour')+C('stay','Water stays',opt.stay)+C('tide','Tide: '+['low','middle','high'][tide],null)+C('loop','Keep coming',!!loop_)+C('storm',stormN?`Flag: wave ${stormN}`:'Protect the flag',!!stormN)+C('slow','Slow motion',slow)}
  if(tab=='look'){a=T('move','Move',svg('move'),tool.look=='move')+T('spin','Turn',svg('spin'),tool.look=='spin')+T('top','From above',svg('top'),false)+T('low','Down low',svg('low'),false)+T('photo','Photo',svg('photo'),false);b=C('in','Closer',null)+C('out','Further',null)+C('home','Whole beach',null)}
  $('tray').innerHTML=`<div class="row">${a}</div><div class="row">${b}</div>${more}${palOpen&&tab in colour?swatches():''}`;if(same){$('tray').querySelectorAll('.row').forEach((q,i)=>q.scrollLeft=old[i]||0)}footH=$('foot').offsetHeight;$('back').style.bottom=footH+10+'px';const cm=$('cam');cm.style.top=Math.max(64,Math.min(innerHeight*.5-133,innerHeight-footH-188))+'px';cm.style.transform='none'}
addEventListener('resize',()=>{if(ready)tray()});
let tide=1;const TIDE=[-.7,0,.75];
function tabTo(t){tab=t;for(const b of $('tabs').children)b.setAttribute('aria-selected',b.id=='tab-'+t);showGhost(null);tray();if(TIPS[opt.tips])tip()}
$('tabs').innerHTML=TB.map(([k,n,i])=>`<button role="tab" id="tab-${k}" data-k="${k}"><svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">${i}</svg>${n}</button>`).join('');$('tabs').onclick=e=>{const b=e.target.closest('button');if(b)tabTo(b.dataset.k)};
$('tray').onclick=e=>{const b=e.target.closest('button');if(!b)return;const{t,c,w,p}=b.dataset;
  if(p!==undefined){colour[tab]=+p;E.setColour(colour.sand);if(tool[tab]!='paint')palOpen=false;tray();return}
  if(w){if(loop_)loop_=+w;else if(stormN)say('The flag game sends its own waves',2);else send(+w);return}
  if(t!==undefined){if(tab=='sand')tool.sand=t;if(tab=='castle'){tool.castle=t=='erase'||t=='paint'?t:+t;if([0,1,5].includes(tool.castle))lastTower=tool.castle;if(tool.castle===3&&!D.some(isWall))say('Drag to draw a wall. It snaps on to towers and gates',4)}if(t=='paint'&&!palOpen)palOpen=true;if(tab=='castle'&&t=='paint'&&!colour.castle)colour.castle=2;if(tab=='sand'&&t=='paint'&&!colour.sand){colour.sand=2;E.setColour(2)}if(tab=='deco')tool.deco=t;if(tab=='look'){if(t=='top')goal.pitch=1.48;else if(t=='low'){goal.pitch=.28;goal.d=Math.min(goal.d,62)}else if(t=='photo'){document.body.classList.add('photo');showGhost(null)}else tool.look=t}tray();return}
  if(c[2]==':'||c=='towers'||/^(thick|h)[+-]$/.test(c)){const look=c[1]!='h'||c[0]!='s';if(c[2]==':'){const v=c.slice(3);if(c[1]=='h')wallOpt.shape=v;else wallOpt.style=+v}else if(c=='towers')wallOpt.towers=!wallOpt.towers;else{const k=c.slice(0,-1);wallOpt[k]=clamp(wallOpt[k]+(c.endsWith('+')?1:-1),0,3)}if(look&&c!='towers'&&D.some(isWall))say('Tap a wall to give it this look',2.5);tray();return}
  if(c[0]=='s'&&c.length==2)size[tab]=+c[1];else if(c=='less'||c=='more')power=clamp(power+(c=='more'?1:-1),0,STEPS.length-1);else if(c=='turn'){turn=(turn+Math.PI/8)%TAU;say('Turned a little',1)}else if(c=='col')palOpen=!palOpen;else if(c=='mend'){mend();return}else if(c=='stopq'){queue=[];if(stormN)stormN=0;loop_=0;say('No more waves after this one',2)}
  else if(c=='pour')tool.water='pour';else if(c=='stay'){opt.stay=!opt.stay;E.setSink(opt.stay?0:1);saveOpt();say(opt.stay?'Water stays in pools and channels now':'Water soaks away into the sand again')}else if(c=='tide'){tide=(tide+1)%3;E.setTide(TIDE[tide])}else if(c=='loop'){loop_=loop_?0:2.5;if(loop_&&!settling)send(loop_);say(loop_?'Waves keep coming. Tap a size to change them':'No more waves')}else if(c=='storm')storm();else if(c=='slow')slow=!slow;
  else if(c=='in')goal.d*=.72;else if(c=='out')goal.d*=1.35;else if(c=='home'){goal={...HOME,y:cam0.y};goal.yaw=Math.round(cam0.yaw/TAU)*TAU}tray()};
const hold=(id,f)=>{let t=0;const b=$(id),go=()=>{f();t=setTimeout(go,16)};b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);go()};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>clearTimeout(t);b.onkeydown=e=>{if(e.key==' '||e.key=='Enter')for(let i=0;i<12;i++)f()}};
hold('spinL',()=>goal.yaw-=.032);hold('spinR',()=>goal.yaw+=.032);$('tilt').onclick=()=>{const s=[.30,.74,1.48];goal.pitch=s.find(v=>v>goal.pitch+.08)??s[0]};

// ---------- fingers: one uses the tool, two move, pinch, turn and tilt the view ----------
const cv=$('view'),ptr=new Map();let act=null,two=null;
const pts2=()=>{const[a,b]=[...ptr.values()];return{x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,d:Math.hypot(a[0]-b[0],a[1]-b[1]),a:Math.atan2(b[1]-a[1],b[0]-a[0])}};
const coal=e=>{const l=e.getCoalescedEvents?.();return l&&l.length?l:[e]},inB=h=>[clamp(h.x,4,WX-4),clamp(h.z,25.5,94)];
function begin(e){const x=e.clientX,y=e.clientY,touch=e.pointerType!='mouse';if(e.button==2||e.button==1||e.shiftKey){act={k:e.button==1||e.shiftKey?'pan':'spin',x,y};return}
  if(tab=='castle'&&tool.castle==='paint'){act={k:'paint',x,y,h:pick(x,y,true)};return}
  // press a decoration or a toy to pick it up and drag it somewhere else; a tap on a find collects it
  if(tab=='deco'||tab=='look'||tab=='water'){const d=tool.deco=='erase'&&tab=='deco'?null:decoNear(x,y,tab!='deco',tab=='deco'?20:32),y0=tab=='deco'?toyNear(x,y):-1;if(d){act={k:'grab',d,x,y,touch,c:pick(x,y,true)};return}if(y0>=0){act={k:'toy',i:y0,x,y,touch};return}}
  if(tab=='look'){act={k:tool.look=='spin'?'spin':'pan',x,y};return}
  const h=pick(x,y,tab!='sand');if(!h||!h.inside||(h.z<22&&tab!='water')){act={k:'pan',x,y};return}
  if(tab=='sand'){push();E.strokeStart();level=E.groundAt(h.x,h.z);lastP=h;act={k:'sand',x,y,far:0,old:past[past.length-1].bed};sandAt(h,h);cursor(h);return}
  if(tab=='castle'){if(tool.castle==='erase'){act={k:'erase',x,y,h};return}if(tool.castle===3){act={k:'wall',x,y,h,pts:[inB(h)]};return}act={k:'mould',x,y,touch,p:planB(h)};showB(act.p,h);return}
  if(tab=='deco'){if(tool.deco=='erase'){act={k:'erase',x,y,h};return}act={k:'deco',x,y,touch,p:planDeco(h)};showGhost(act.p);return}
  if(tab=='water'){act={k:'pour',x,y,h}}}
const toyNear=(x,y)=>{let b=-1,m=30;toys.forEach((t,i)=>{const[a,c,z]=proj(t.position.x,t.position.y,t.position.z);const l=Math.hypot(a-x,c-y);if(z<1&&l<m)m=l,b=i});return b};
function endMove(){const a=act;if(a.p&&!a.p.no)putDeco(a.p,a.d);else placeDeco(a.d);a.d.hold=0}
const showB=(p,h)=>showGhost({...p,x:p.x??h.x,z:p.z??h.z,y:p.on?p.y:E.groundAt(clamp(p.x??h.x,1,WX-1),clamp(p.z??h.z,1,WZ-1))});
function cursor(h){if(h&&tab=='sand'&&h.inside){mats.cur.value.set(h.x,h.z,BR[size.sand],1);mats.curC.value.set(tool.sand=='dig'?'#ffffff':tool.sand=='raise'?'#ffd36b':'#9be7ff');const v=Math.round((E.groundAt(h.x,h.z)-E.baseAt(h.x,h.z))*10),l=$('lvl');l.hidden=!act;if(act){l.textContent=v>1?`${v} cm up`:v<-1?`${-v} cm down`:'Beach level';const[a,b]=proj(h.x,h.y,h.z);l.style.transform=`translate(${clamp(a-40,8,cw-110).toFixed(0)}px,${clamp(b-92,64,ch).toFixed(0)}px)`}}else{mats.cur.value.w=0;$('lvl').hidden=true}}
cv.addEventListener('pointerdown',e=>{if(!E||!ready)return;e.preventDefault();cv.focus({preventScroll:true});if(document.body.classList.contains('photo')){photoTap={x:e.clientX,y:e.clientY,t:performance.now()}}try{cv.setPointerCapture(e.pointerId)}catch(x){}ptr.set(e.pointerId,[e.clientX,e.clientY]);
  if(ptr.size==2){if(act){if(act.k=='sand'&&act.far<5&&past.length){back();future=[];ui()}if(act.k=='move')endMove();act=null}showGhost(null);showPlan(null);cursor(null);two=pts2();return}if(ptr.size>2)return;if(document.body.classList.contains('photo')){act={k:'spin',x:e.clientX,y:e.clientY};return}begin(e)});
let photoTap=null;
cv.addEventListener('pointermove',e=>{if(!E||!ready)return;const p=ptr.get(e.pointerId);if(!p){if(e.pointerType=='mouse'){const h=pick(e.clientX,e.clientY,tab!='sand');if(tab=='sand')cursor(h);else if(tab=='castle'&&typeof tool.castle=='number'&&tool.castle!=3&&h)showB(planB(h),h);else if(tab=='deco'&&tool.deco!='erase'&&h)showGhost(planDeco(h));else showGhost(null)}return}
  const ox=p[0],oy=p[1];ptr.set(e.pointerId,[e.clientX,e.clientY]);if(ptr.size==2&&two){const q=pts2();pan(two.x,two.y,q.x,q.y);goal.d*=clamp(two.d/Math.max(20,q.d),.8,1.25);let da=q.a-two.a;while(da>Math.PI)da-=TAU;while(da<-Math.PI)da+=TAU;goal.yaw+=clamp(da,-.3,.3);cam0.d=goal.d;cam0.yaw=goal.yaw;two=q;return}if(!act)return;const x=e.clientX,y=e.clientY,dx=x-ox,dy=y-oy;
  if(act.k=='pan')pan(ox,oy,x,y);else if(act.k=='spin'){goal.yaw-=dx*.0075;goal.pitch+=dy*.006}
  else if(act.k=='sand'){for(const v of coal(e)){const h=pick(v.clientX??x,v.clientY??y,false,act.old);if(h&&h.inside&&h.z>21){act.far+=Math.hypot(h.x-lastP.x,h.z-lastP.z);sandAt(lastP,h);lastP=h}}cursor(lastP)}
  else if(act.k=='grab'){if(Math.hypot(x-act.x,y-act.y)>10&&!act.d.wild){push();act.k='move';act.d.hold=1}}
  else if(act.k=='toy'){const h=pick(x,y-(act.touch?20:0));if(h&&h.inside){E.propSet(act.i,h.x,h.z);dirty=true}}
  else if(act.k=='move'){const h=pick(x,y-(act.touch?34:0),true);if(h&&h.inside){const d=act.d,t0=tool.deco,s0=size.deco,c0=colour.deco;tool.deco=d.k;size.deco=d.s;colour.deco=d.c||0;act.p=planDeco(h);tool.deco=t0;size.deco=s0;colour.deco=c0;d.pos.set(act.p.x,act.p.y+.25,act.p.z);d.quat.copy(act.p.q);decoMove(d)}}
  else if(act.k=='mould'||act.k=='deco'){const m=Math.hypot(x-act.x,y-act.y),o=act.touch?Math.min(48,m*1.1):0,h=pick(x,y-o,true);if(h){if(act.k=='mould'){act.p=planB(h);showB(act.p,h)}else{act.p=planDeco(h);showGhost(act.p)}}}
  else if(act.k=='wall'){for(const v of coal(e)){const h=pick(v.clientX??x,v.clientY??y,true);if(h&&h.inside){const p=inB(h),q=act.pts[act.pts.length-1];if(wallOpt.shape!='curve')act.pts=[act.pts[0],p];else if(dist(...p,...q)>.35)act.pts.push(p);if(Math.hypot(x-act.x,y-act.y)>11)act.moved=1;act.stale=true}}}else if(act.k=='pour'){const h=pick(x,y);if(h&&h.inside)act.h=h}});
const lift=e=>{if(!ptr.delete(e.pointerId))return;if(photoTap&&performance.now()-photoTap.t<350&&Math.hypot(e.clientX-photoTap.x,e.clientY-photoTap.y)<10)document.body.classList.remove('photo');photoTap=null;if(ptr.size<2)two=null;if(ptr.size)return;const a=act;act=null;$('lvl').hidden=true;if(e.pointerType!='mouse')cursor(null);if(!a||e.type!='pointerup'){showGhost(null);showPlan(null);return}const tap=Math.hypot(e.clientX-a.x,e.clientY-a.y)<12;
  if(a.k=='move'){act=a;endMove();act=null;ui()}
  if(a.k=='grab'&&tap){if(a.d.wild)take(a.d);else if(a.c&&tab=='deco'){a.k='deco';a.p=planDeco(a.c)}}
  if(a.k=='paint'&&tap){const d=decoNear(e.clientX,e.clientY,false,24),b=a.h&&a.h.p?D.find(b=>a.h.p-1>=b.p0&&a.h.p-1<b.p1):null;if(b||d){push();if(b){b.c=colour.castle;E.recolour(b.i,b.c);redrawAll()}else{d.c=colour.castle;decoColour(d)}Snd.pat();dirty=true;ui()}else say('Tap a tower, a wall or a decoration to paint it',2)}
  if(a.k=='mould'){showGhost(null);if(a.p.no)say(a.p.no);else{push();if(!putB(a.p))past.pop();ui()}}
  if(a.k=='deco'){showGhost(null);push();putDeco(a.p);ui()}
  if(a.k=='wall'){if(a.moved&&a.pts.length>1)endWall(a);else tapWall(a.h)}
  if(a.k=='erase'&&tap){const d=tab=='castle'&&a.h.p?null:decoNear(e.clientX,e.clientY);push();if(d){if(d.wild)take(d);else{dropDeco(d);dirty=true}Snd.pat()}else if(a.h.p){const b=D.find(b=>a.h.p-1>=b.p0&&a.h.p-1<b.p1);if(b){knock(b);linkAll();bedAt=0;Snd.play(4,.4,.9);dirty=true;tray()}}else past.pop();ui()}};
addEventListener('pointerup',lift);addEventListener('pointercancel',lift);
cv.addEventListener('wheel',e=>{e.preventDefault();goal.d*=Math.exp(e.deltaY*.0013)},{passive:false});cv.addEventListener('pointerleave',()=>{if(!act){cursor(null);showGhost(null)}});
const keys={};addEventListener('keydown',e=>{if(e.target.closest?.('#menuP'))return;const k=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&(k=='z'||k=='y')){e.preventDefault();k=='y'||e.shiftKey?redo():back();return}if(k=='escape'){document.body.classList.remove('photo');$('menuP').hidden=true}if(document.activeElement===cv||document.activeElement===document.body){keys[k]=1;if(k.startsWith('arrow')||k==' ')e.preventDefault()}});addEventListener('keyup',e=>{delete keys[e.key.toLowerCase()]});addEventListener('blur',()=>{for(const k in keys)delete keys[k]});
function keyMove(dt){const s=goal.d*.6*dt,c=Math.cos(goal.yaw),n=Math.sin(goal.yaw),dx=((keys.arrowright||keys.d)?1:0)-((keys.arrowleft||keys.a)?1:0),dz=((keys.arrowdown||keys.s)?1:0)-((keys.arrowup||keys.w)?1:0);if(dx||dz){goal.x+=(c*dx+n*dz)*s;goal.z+=(-n*dx+c*dz)*s}if(keys.q)goal.yaw-=1.7*dt;if(keys.e)goal.yaw+=1.7*dt;if(keys.r)goal.pitch+=dt;if(keys.f)goal.pitch-=dt;if(keys['+']||keys['='])goal.d*=1-dt*1.2;if(keys['-'])goal.d*=1+dt*1.2}
addEventListener('contextmenu',e=>e.preventDefault());for(const t of['pointerdown','pointerup','keydown'])addEventListener(t,()=>Snd.start(),true);

// ---------- menu ----------
let sure=-1;function menu(){store();const when=i=>{if(i==opt.slot)return'You are here';try{const s=JSON.parse(LS.get('sandbox.'+i)||'null');return s?`${s.D.length} buildings, saved ${new Date(s.at).toLocaleDateString()}`:'Empty beach'}catch(e){return'Empty beach'}},n=FINDS.filter(k=>opt.seen[k]).length,tog=(k,t,on)=>`<button class="tog" data-o="${k}" aria-pressed="${on}"><span>${t}</span><i></i></button>`;
  $('menuP').innerHTML=`<div><header><h1>Sandcastle</h1><button class="sq" id="shut" aria-label="Close"><svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="4" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></header>
  ${[0,1,2].map(i=>`<div class="slot"><button data-b="${i}" aria-current="${i==opt.slot}">Beach ${i+1}<small>${when(i)}</small></button><button data-n="${i}">${sure==i?'Really clear it?':'Start fresh'}</button></div>`).join('')}
  ${tog('sound','Sound',sound)}${tog('stay','Water stays instead of soaking away',opt.stay)}
  <h2>Finds: ${n} of ${FINDS.length}</h2><div id="finds">${FINDS.map(k=>`<div class="${opt.seen[k]?'':'q'}"><img src="${pics[k]}" alt="">${opt.seen[k]?DECO[k].name:'Not yet'}</div>`).join('')}</div>
  <h2>Moving around</h2><p>One finger uses the tool you picked. Two fingers move the beach, pinch to zoom, twist to turn. The three buttons on the right turn and tilt the view.</p><p>Set how deep or high a stroke goes with the \u2212 and + buttons. Drag over the same spot again to go further. Tap a tower with a mould to stack on top. Drag a wall from one tower to the next and it joins on. A tower or gate dropped on a wall fits itself in. Tap a wall with the Wall tool to change its design, height or thickness. In Decorate, press a decoration or a toy and drag it to move it. Drag on the sea or sky to move too.</p><p>On a computer: right-drag turns, wheel zooms, arrow keys move, Q and E turn.</p>${opt.flag?`<p>Longest your flag has flown: ${opt.flag} ${opt.flag==1?'wave':'waves'}</p>`:''}</div>`;$('menuP').hidden=false}
$('menu').onclick=()=>{sure=-1;menu()};$('menuP').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id=='shut'){$('menuP').hidden=true;return}const{b:s,n,o}=b.dataset;if(s!==undefined){if(+s!=opt.slot){open_(+s)}$('menuP').hidden=true;return}if(n!==undefined){if(sure!=+n){sure=+n;menu();return}sure=-1;try{localStorage.removeItem('sandbox.'+n)}catch(x){}open_(+n);$('menuP').hidden=true;return}
  if(o=='sound'){sound=opt.sound=!sound;if(Snd.ctx){Snd.out.gain.setTargetAtTime(sound?.9:0,Snd.ctx.currentTime,.04);if(sound)Snd.ctx.resume()}else Snd.start()}else{opt[o]=!opt[o];if(o=='stay')E.setSink(opt.stay?0:1);ui();tray()}saveOpt();menu()};

// ---------- every step ----------
function events(){const n=E.eventCount();if(!n)return;const e=F32(E.events(),n*6),t={};for(let i=0;i<n;i++){const o=i*6,k=e[o+3]|0,s=e[o+4];t[k]=(t[k]||0)+Math.min(3,s);if(k<3&&s>.5&&bits.length<900)for(let q=0;q<2+s;q++)bits.push({x:e[o]+(Math.random()-.5)*1.6,y:e[o+1]+(Math.random()-.5),z:e[o+2]+(Math.random()-.5)*1.6,vx:(Math.random()-.5)*5,vy:Math.random()*4,vz:(Math.random()-.5)*5,t:.5+Math.random()*.4,s:-.9-Math.random()*.8,c:[.72,.52,.30],g:5})}Snd.hits(t);dirty=true}
function points(dt){let k=0;const p=spray.geometry.attributes.position.array,a=spray.geometry.attributes.aK.array;for(let i=bits.length-1;i>=0;i--){const b=bits[i];b.t-=dt;b.vy-=b.g*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;if(b.t<=0||b.y<-6){bits[i]=bits[bits.length-1];bits.pop();continue}p[k*3]=b.x;p[k*3+1]=b.y;p[k*3+2]=b.z;a[k*4]=b.c[0];a[k*4+1]=b.c[1];a[k*4+2]=b.c[2];a[k*4+3]=b.s;k++}
  const n=E.sprayCount(),s=F32(E.spray(),n*7);for(let i=0;i<n&&k<3000;i++,k++){p[k*3]=s[i*7];p[k*3+1]=s[i*7+1];p[k*3+2]=s[i*7+2];a[k*4]=.80;a[k*4+1]=.93;a[k*4+2]=.97;a[k*4+3]=.12+((i*.618)%1)*.24}spray.geometry.setDrawRange(0,k);spray.geometry.attributes.position.needsUpdate=spray.geometry.attributes.aK.needsUpdate=true}
let N=0;function tick(dt){
  time+=dt;sea+=dt;N++;if(act){if(act.k=='sand'&&lastP&&N%3==0&&(tool.sand=='flat'||tool.sand=='smooth')){sandAt(lastP,lastP);cursor(lastP)}if(act.k=='pour'&&act.h)pour(act.h);if(act.k=='wall'&&act.stale&&act.moved)showPlan(planAct(act),act.tw)}
  E.step(dt);events();points(dt);moveScenery(dt,time);uTime.value=time;moveDeco(dt);
  if(stormN&&settling&&N%15==0&&!flying())flagDown();
  if(settling){tw+=dt;if(queue.length)launch();else if(waves.every(w=>sea>w.end)&&(E.info(3)<1||tw>16))settled();if(tab=='water'&&N%20==0&&$('tray').querySelector('.on'))tray()}
  // something shiny under the sand
  if(N%50==0&&buried.length){const b=buried[Math.random()*buried.length|0];if(b.d<2.2&&E.depthAt(b.x,b.z)<.05)bits.push({x:b.x,y:E.groundAt(b.x,b.z)+.25,z:b.z,vx:0,vy:.6,vz:0,t:.7,s:.42,c:[1,.97,.75],g:0})}
  const busy=waves.length||settling||act||bedAt<1.5;bedAt+=dt;sync(N%(busy||E.grainCount()?2:16)==0||bedAt<=dt*1.5);syncSkins(2);
  if(N%900==0)store();if(say.until&&time>say.until){say.until=0;$('say').hidden=true;if(TIPS[opt.tips])tip()}
  Snd.mix(Math.min(1,(settling?E.info(4)/11:0)+(act?.k=='pour'?.18:0)),settling?E.info(5):0,scrape);scrape*=Math.exp(-dt*14)}
function draw(dt){keyMove(dt||1/60);frame(dt);const u=mats.water.uniforms;u.uT.value=time;u.uCam.value.copy(cam.position);mats.waves.uSea.value=sea;mats.waves.uTide.value=E.info(8);sky.material.uniforms.uT.value=time;
  const hd=$('hand'),hs=opt.tips==0&&tab=='sand'&&!act&&ready;hd.toggleAttribute('hidden',!hs);if(hs){const f=(time*.4)%1.25,x=CX-8+16*Math.min(1,f),[a,b]=proj(x,E.groundAt(x,56),56);hd.style.transform=`translate(${a-17}px,${b-3}px)`;hd.style.opacity=f>1.05?0:1}
  R.render(scene,cam)}
let last=0,acc=0,fr=0,sl=0,took=0,ready=false,detail=3600,lowAt=4000;
function loop(t){requestAnimationFrame(loop);const raw=Math.min(.1,(t-last)/1000);last=t;if(!$('menuP').hidden)return;acc+=raw;if(acc<1/60-.003)return;const t0=performance.now();let n=acc>1/60*1.7&&took<7?2:1;acc=Math.min(Math.max(0,acc-n/60),1/60);for(;n--;)tick(settling&&slow?1/240:1/60);took+=(performance.now()-t0-took)*.05;if(took>11&&detail>900&&t>lowAt){detail=Math.round(detail*.7);E.detail(detail);lowAt=t+1500}   // a slow phone gets fewer, bigger clumps instead of slow water
  draw(raw);
  if(raw<.09){fr++;if(raw>.026)sl++;if(fr>=80){if(sl>40&&qual>.5){qual=Math.max(.5,qual*.8);cw=0;if(qual<.8){R.shadowMap.type=T3.PCFShadowMap}}fr=sl=0}}}
async function boot(){
  try{const s=atob(self.ENGINE_WASM),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);self.ENGINE_WASM=null;const m=await WebAssembly.compile(b),im={};for(const i of WebAssembly.Module.imports(m))(im[i.module]??={})[i.name]=()=>0;
    // an engine log message must report its bytes as written, or it retries forever and freezes the game (fix from Burst flood town)
    for(const k in im)if(im[k].fd_write)im[k].fd_write=(fd,p,c,o)=>{const v=new DataView(E.memory.buffer);let n=0;for(let i=0;i<c;i++)n+=v.getUint32(p+i*8+4,true);v.setUint32(o,n,true);return 0};
    E=(await WebAssembly.instantiate(m,im)).exports;E._initialize?.()}catch(e){console.error(e);say('The physics engine could not start in this browser.',1e9);return}
  try{E.begin(1,0);setup($('view'))}catch(e){console.error(e);say('This game needs WebGL graphics, which this browser has switched off.',1e9);return}
  COLOURS.forEach((c,i)=>E.palette(i,PALC[i].r,PALC[i].g,PALC[i].b));for(const k in DECO)pics[k]=thumb(group(DECO[k].make()));
  open_(clamp(opt.slot,0,2));ready=true;tabTo('sand');if(!TIPS[opt.tips])say('Welcome back to your beach',2.5);
  self.beach={get E(){return E},get D(){return D},get deco(){return deco},get queue(){return queue},get past(){return past},get future(){return future},colour,redo,mend,fresh,placeDeco,get buried(){return buried},get goal(){return goal},send,putB,planB,wallOpt,isWall,outline,apart,endPt,runOf,get act(){return act},tabTo,tool,size,opt,proj,pick,push,undo:back,store,open:open_,tick,draw,cam:o=>{Object.assign(goal,o);Object.assign(cam0,o)},step:(n,d=1/60)=>{for(let q=0;q<n;q++)tick(d);draw()},
    state:()=>({tab,buildings:D.length,standing:count(),deco:deco.length,settling,waves:waves.length,stormN,undo:past.length,redo:future.length,queue:queue.length,grains:E.grainCount(),tips:opt.tips,qual,took,view:{...cam0}})};
  if(self.manual)draw();else requestAnimationFrame(t=>{last=t;loop(t)})}
boot();
