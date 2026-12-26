// How castle parts fit together. A wall is a centre line with a thickness. Lines are cut where they meet towers, gates and other walls,
// corners are mitred, and every end remembers what it is joined to, so nothing sits inside anything else.
const THICK=[.9,1.5,2.3,3.3],WALLH=[2.3,3.3,4.6,6.2],STYLES=['Castle','Round','Spikes','Bricks','Arches','Wavy'];
const wallOpt={shape:'line',thick:1,h:1,style:0,towers:false};
const isWall=b=>b.t==3,ground0=b=>!b.on,dist=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);
const gateHalf=s=>1.3+1.5*E.mouldR(4,s);
// ---- outlines, as corner points in order
function towerR(b,h){const r=E.mouldR(b.t,b.s),H=E.mouldH(b.t,b.s),tp={0:.82,1:.88,2:.07,5:.80}[b.t]??1;return r*(1-(1-tp)*Math.min(1,(h||0)/H))}
function outline(b,h=0,grow=0){const p=[];if(isWall(b)||b.t==4){const hl=isWall(b)?b.len/2:gateHalf(b.s),q=b.th/2+grow,c=Math.cos(b.rot),s=Math.sin(b.rot);for(const[e,f]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const a=e*hl+f*q*((e<0?b.kA:b.kB)||0);p.push([b.x+a*c-f*q*s,b.z+a*s+f*q*c])}return p}
  const r=towerR(b,h)+grow;if(b.t==1){for(const[e,f]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const c=Math.cos(b.rot),s=Math.sin(b.rot);p.push([b.x+r*(e*c-f*s),b.z+r*(e*s+f*c)])}return p}for(let i=0;i<24;i++)p.push([b.x+r*Math.cos(i*TAU/24),b.z+r*Math.sin(i*TAU/24)]);return p}
// part of the line o+d*t inside a convex outline
function inside_(o,d,poly){let a=-1e9,b=1e9,s=0;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];s+=p[0]*q[1]-q[0]*p[1]}for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];let nx=q[1]-p[1],nz=p[0]-q[0];if(s<0){nx=-nx;nz=-nz}const v=nx*d[0]+nz*d[1],w=nx*(p[0]-o[0])+nz*(p[1]-o[1]);if(Math.abs(v)<1e-9){if(w<0)return null;continue}const t=w/v;if(v>0)b=Math.min(b,t);else a=Math.max(a,t)}return a<b?[a,b]:null}
const within=(x,z,poly)=>{const r=inside_([x,z],[1,0],poly);return r&&r[0]<=0&&r[1]>=0};
// where a wall of thickness th running along d from o meets an outline: how far, and at what angle to cut its end
function meet(o,d,th,poly,leaving){const n=[-d[1],d[0]],g=f=>{const r=inside_([o[0]+n[0]*f,o[1]+n[1]*f],d,poly);return r&&(leaving?r[1]:r[0])},m0=g(0);let p=g(th*.49),q=g(-th*.49);const m=m0??p??q;if(m==null)return null;if(p==null||p===false)p=m;if(q==null||q===false)q=m;let k=(p-q)/(th*.98);k=clamp(k,-1.1,1.1);return{t:(p+q)/2*.5+m*.5,k}}
const freeEnd=(b,e)=>{const j=e?b.jB:b.jA;return!j||!D.some(o=>o.u==j)},endOf=(b,e)=>{const s=(e?1:-1)*b.len/2;return[b.x+Math.cos(b.rot)*s,b.z+Math.sin(b.rot)*s]};
// ---- magnets: what is close enough to join on to?
function magnet(x,z,pull=1){let best=null,m=1e9;const put=(w,o)=>{if(w<m){m=w;best=o}};
  for(const b of D){if(b.on||b.i<0)continue;if(isWall(b)){for(const e of[0,1])if(freeEnd(b,e)){const p=endOf(b,e),l=dist(x,z,p[0],p[1]);if(l<2.3*pull)put(l-1.6,{x:p[0],z:p[1],k:'end',b,e,rot:b.rot+(e?0:Math.PI)})}
      const c=Math.cos(b.rot),s=Math.sin(b.rot),a=(x-b.x)*c+(z-b.z)*s,q=-(x-b.x)*s+(z-b.z)*c;if(Math.abs(a)<b.len/2&&Math.abs(q)<b.th/2+1.2*pull)put(Math.abs(q)*.5+.2,{x:b.x+a*c,z:b.z+a*s,k:'side',b,rot:b.rot})}
    else if(b.t==4){for(const e of[-1,1]){const h=(gateHalf(b.s)-.3)*e,px=b.x+Math.cos(b.rot)*h,pz=b.z+Math.sin(b.rot)*h,l=dist(x,z,px,pz);if(l<2.4*pull)put(l-1.7,{x:px,z:pz,k:'gate',b,rot:b.rot+(e>0?0:Math.PI)})}}
    else{const l=dist(x,z,b.x,b.z)-E.mouldR(b.t,b.s);if(l<1.9*pull)put(Math.max(l,-1)-1.2,{x:b.x,z:b.z,k:'tower',b,rot:b.rot})}}
  return best}
// ---- the line the finger is asking for: {pts, closed, smooth}
function wantedLine(a){const s=wallOpt.shape,p0=a.pts[0],p1=a.pts[a.pts.length-1],A=a.m0??(a.m0=magnet(p0[0],p0[1])||{x:p0[0],z:p0[1]});a.m1=null;
  if(s=='box'||s=='ring'){const l=dist(p0[0],p0[1],p1[0],p1[1]);if(l<3)return null;const base=D.find(b=>b.t==1||b.t==4||isWall(b)),rot=base?base.rot:-Math.round(cam0.yaw/(Math.PI/4))*Math.PI/4,c=Math.cos(rot),q=Math.sin(rot);
    if(s=='ring'){const cx=(p0[0]+p1[0])/2,cz=(p0[1]+p1[1])/2,r=Math.max(3.2,l/2),n=Math.max(10,Math.round(TAU*r/2.4)),pts=[];for(let i=0;i<n;i++)pts.push([cx+r*Math.cos(i*TAU/n),cz+r*Math.sin(i*TAU/n)]);return{pts,closed:true,smooth:true}}
    let u=(p1[0]-p0[0])*c+(p1[1]-p0[1])*q,v=-(p1[0]-p0[0])*q+(p1[1]-p0[1])*c;u=Math.sign(u||1)*Math.max(4,Math.abs(u));v=Math.sign(v||1)*Math.max(4,Math.abs(v));if(Math.abs(Math.abs(u)-Math.abs(v))<1.1)v=Math.sign(v)*Math.abs(u);return{pts:[[0,0],[u,0],[u,v],[0,v]].map(([e,f])=>[p0[0]+e*c-f*q,p0[1]+e*q+f*c]),closed:true,smooth:false}}
  const M=magnet(p1[0],p1[1]),B=M&&!(M.b===A.b&&M.k==A.k&&M.e===A.e&&dist(M.x,M.z,A.x,A.z)<1)?M:null;
  if(s=='line'){let x=B?B.x:p1[0],z=B?B.z:p1[1];if(!B){ // swing to a tidy angle when close to one
      const l=dist(A.x,A.z,x,z);if(l<1)return null;const ref=A.rot??(D.find(b=>isWall(b)||b.t==1)?.rot??0);let g=Math.atan2(z-A.z,x-A.x)-ref;const w=Math.round(g/(Math.PI/4))*Math.PI/4;if(Math.abs(g-w)<.15)g=w;x=A.x+l*Math.cos(ref+g);z=A.z+l*Math.sin(ref+g)}
    a.m1=B;return dist(A.x,A.z,x,z)<1.2?null:{pts:[[A.x,A.z],[x,z]],A:A.k?A:null,B}}
  // free curve: even steps, smoothed, ends pulled on to what they are near; a curve that comes back to its start closes
  let raw=a.pts.map(p=>p.slice());raw[0]=[A.x,A.z];let len=0;for(let i=1;i<raw.length;i++)len+=dist(...raw[i-1],...raw[i]);if(len<1.6)return null;let area=0;raw.forEach((p,i)=>{const q=raw[(i+1)%raw.length];area+=(p[0]*q[1]-q[0]*p[1])/2});const back_=!A.k&&len>12&&Math.abs(area)>len*len*.025&&dist(...raw[0],p1[0],p1[1])<3.2;if(B&&!back_)raw.push([B.x,B.z]);a.m1=back_?{x:A.x,z:A.z}:B;let pts=even(raw,1.1,back_);for(let n=0;n<5;n++)pts=pts.map((p,i)=>{const o=pts[i-1]||(back_&&pts[pts.length-1]),q=pts[i+1]||(back_&&pts[0]);return o&&q?[p[0]*.5+(o[0]+q[0])*.25,p[1]*.5+(o[1]+q[1])*.25]:p});
  return{pts,closed:back_,smooth:true,A:A.k?A:null,B:back_?null:B}}
// the same line in equal steps
function even(p,step,closed){const q=closed?[...p,p[0]]:p,L=[0];for(let i=1;i<q.length;i++)L.push(L[i-1]+dist(...q[i-1],...q[i]));const T=L[L.length-1],n=Math.max(1,Math.round(T/step)),o=[];let j=1;for(let i=0;i<=n-(closed?1:0);i++){const t=T*i/n;while(j<L.length-1&&L[j]<t)j++;const f=L[j]>L[j-1]?(t-L[j-1])/(L[j]-L[j-1]):0;o.push([q[j-1][0]+(q[j][0]-q[j-1][0])*f,q[j-1][1]+(q[j][1]-q[j-1][1])*f])}return o}
// ---- from a line to finished blocks
function planWall(line,o={}){const th=THICK[wallOpt.thick],h=WALLH[wallOpt.h],out={segs:[],up:[],fix:[]};if(!line)return out;let P=line.pts.map(p=>[clamp(p[0],3.5,WX-3.5),clamp(p[1],25,95)]);if(line.closed)P.push(P[0].slice());
  const extra=o.towers||[],skip=new Set(),near=(x,z,f)=>{for(let i=1;i<P.length;i++){const ax=P[i-1][0],az=P[i-1][1],dx=P[i][0]-ax,dz=P[i][1]-az,l2=dx*dx+dz*dz||1,t0=((x-ax)*dx+(z-az)*dz)/l2,t=clamp(t0,0,1),q=!line.closed&&(i==1&&t0*Math.sqrt(l2)<-.1||i==P.length-1&&(t0-1)*Math.sqrt(l2)>.1)?99:dist(x,z,ax+dx*t,az+dz*t);if(q<f.m){f.m=q;f.r=Math.atan2(dz,dx)}}return f};
  // drawing along a wall that is already there gives it the new look instead of a second wall
  const along=b=>{let c=0;for(let i=0;i<=6;i++){const a=(i/6-.5)*b.len,f=near(b.x+Math.cos(b.rot)*a,b.z+Math.sin(b.rot)*a,{m:9,r:0});if(f.m<(b.th+th)*.42&&Math.abs(Math.sin(f.r-b.rot))<.42)c++}return c/7};
  const beside=D.filter(b=>isWall(b)&&along(b)>.5);{let l=0,t=0;for(const b of beside)l+=b.len;for(let i=1;i<P.length;i++)t+=dist(...P[i-1],...P[i]);if(l>t*.6)out.up=beside.slice()}   // only touching one for part of the way leaves it as it is
  for(const[M,first]of[[line.A,1],[line.B,0]])if(M&&M.k=='end'&&!beside.includes(M.b)){ // carry on from a free end, with a clean corner
    const i=first?1:P.length-2,e=first?0:P.length-1,dx=P[i][0]-P[e][0],dz=P[i][1]-P[e][1],g=norm_(Math.atan2(dz,dx)-M.rot);if(Math.abs(g)<2.1){skip.add(M.b);M.turn=g}}
  const obs=[...D.filter(b=>!b.on&&b.i>=0&&!skip.has(b)),...extra],polys=obs.map(b=>[b,outline(b,h,th*(isWall(b)&&beside.includes(b)?.5:isWall(b)?.15:.33)),outline(b,h)]);   // stop a little early, so a line that only brushes past something does not cut into its side
  // walk along, keeping only what is outside everything else
  const S=[0];for(let i=1;i<P.length;i++)S.push(S[i-1]+dist(...P[i-1],...P[i]));const cuts=[];for(let i=1;i<P.length;i++){const l=S[i]-S[i-1];if(l<1e-6)continue;const d=[(P[i][0]-P[i-1][0])/l,(P[i][1]-P[i-1][1])/l];for(const[b,poly,real]of polys){const r=inside_(P[i-1],d,poly);if(!r||r[1]<=0||r[0]>=l)continue;cuts.push([S[i-1]+Math.max(0,r[0]),S[i-1]+Math.min(l,r[1]),b,real])}}
  cuts.sort((a,b)=>a[0]-b[0]);const T=S[S.length-1],runs=[];let at_=0,by=null;for(const c of cuts){if(c[0]>at_+.02)runs.push({a:at_,b:c[0],A:by,B:c});if(c[1]>at_){at_=c[1];by=c}}if(at_<T-.02)runs.push({a:at_,b:T,A:by,B:null});
  if(line.closed&&cuts.length&&runs.length>1&&!runs[0].A&&!runs[runs.length-1].B){const l=runs.pop();runs[0]={a:l.a-T,b:runs[0].b,A:l.A,B:runs[0].B}}
  const g=o.g||uid*1000+(Math.random()*999|0);const pos=s=>{if(s<0)s+=T;let i=1;while(i<S.length-1&&S[i]<s)i++;const f=(s-S[i-1])/Math.max(1e-6,S[i]-S[i-1]);return[P[i-1][0]+(P[i][0]-P[i-1][0])*f,P[i-1][1]+(P[i][1]-P[i-1][1])*f]};
  for(const r of runs){const whole=line.closed&&!cuts.length;let q=[pos(r.a)];for(let k=r.a<0?-1:0;k<1;k++)for(let i=0;i<P.length;i++){const s=S[i]+k*T;if(s>r.a+.05&&s<r.b-.05)q.push(P[i].slice())}q.push(whole?q[0].slice():pos(r.b));
    q=q.filter((p,i)=>!i||dist(...p,...q[i-1])>.05);if(q.length<2)continue;
    let len=0;for(let i=1;i<q.length;i++)len+=dist(...q[i-1],...q[i]);if(len<.3)continue;
    let nodes=[];if(line.smooth&&len>2.4){nodes=even(q,Math.min(2.7,Math.max(1.7,len/3)))}else for(let i=1;i<q.length;i++){const l=dist(...q[i-1],...q[i]),n=Math.max(1,Math.ceil(l/3.3));for(let k=0;k<n;k++)nodes.push([q[i-1][0]+(q[i][0]-q[i-1][0])*k/n,q[i-1][1]+(q[i][1]-q[i-1][1])*k/n]);if(i==q.length-1)nodes.push(q[i])}
    // pull each end exactly on to the surface it meets, and cut it to match
    const cut=(first,c)=>{const N_=nodes.length;if(!c||N_<2)return 0;const e=first?0:N_-1,m1=first?1:N_-2,l=dist(...nodes[e],...nodes[m1])||1,d=[(nodes[e][0]-nodes[m1][0])/l,(nodes[e][1]-nodes[m1][1])/l],m=meet(nodes[m1],d,th,c[3]);if(!m||m.t<.05)return 0;const t=m.t+.09;nodes[e]=[nodes[m1][0]+d[0]*t,nodes[m1][1]+d[1]*t];return m.k},kA=cut(true,r.A),kB=cut(false,r.B);
    const n=nodes.length-1,dir=i=>Math.atan2(nodes[i+1][1]-nodes[i][1],nodes[i+1][0]-nodes[i][0]),half=(a,b)=>Math.tan(clamp(norm_(b-a),-2.1,2.1)/2),base=out.segs.length;
    for(let i=0;i<n;i++){const a=nodes[i],b=nodes[i+1],rot=dir(i),s={t:3,s:1,a,b,x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,rot,len:dist(...a,...b),th,h,style:wallOpt.style,c:colour.castle,on:null,g,kA:0,kB:0,eA:0,eB:0,pA:null,pB:null};
      if(i){s.kA=half(dir(i-1),rot);s.eA=lap(s.kA);s.pA=base+i-1}else if(whole){s.kA=half(dir(n-1),rot);s.eA=lap(s.kA);s.pA=base+n-1}else if(r.A){s.kA=kA;s.oA=r.A[2]}else if(line.A&&line.A.k=='end'&&skip.has(line.A.b)&&r.a<=.02){s.kA=Math.tan(line.A.turn/2);s.eA=lap(s.kA);s.oA=line.A.b;out.fix.push({m:line.A,seg:base+i,end:0,turn:line.A.turn})}
      if(i<n-1){s.kB=-half(rot,dir(i+1));s.eB=lap(s.kB);s.pB=base+i+1}else if(whole){s.kB=-half(rot,dir(0));s.eB=lap(s.kB);s.pB=base}else if(r.B){s.kB=kB;s.oB=r.B[2]}else if(line.B&&line.B.k=='end'&&skip.has(line.B.b)&&r.b>=T-.02){s.kB=Math.tan(line.B.turn/2)*1;s.eB=lap(s.kB);s.oB=line.B.b;out.fix.push({m:line.B,seg:base+i,end:1,turn:line.B.turn})}
      out.segs.push(s)}}
  return out}
// neighbours reach into each other a little, less at sharp corners, so no seam shows
const lap=k=>.08+.26*Math.max(0,1-Math.abs(k)*1.6);
const norm_=a=>{while(a>Math.PI)a-=TAU;while(a<-Math.PI)a+=TAU;return a};
// ---- heights: walls follow the ground, and neighbours share the height of the point where they meet
const footY=p=>{let s=0;for(const[a,b]of[[0,0],[.5,0],[-.5,0],[0,.5],[0,-.5]])s+=E.groundAt(clamp(p[0]+a,1,WX-1),clamp(p[1]+b,1,WZ-1));return s/5};
function levelWall(s){const a=footY(endPt(s,0)),b=footY(endPt(s,1));s.y=(a+b)/2;s.slope=clamp((b-a)/Math.max(.8,s.len),-.7,.7);return s}
const endPt=(s,e)=>{const l=(e?1:-1)*s.len/2;return[s.x+Math.cos(s.rot)*l,s.z+Math.sin(s.rot)*l]};
// cut a wall's end again, for instance after it got thicker or its tower changed
function recut(d,e,o){const dir=e?[Math.cos(d.rot),Math.sin(d.rot)]:[-Math.cos(d.rot),-Math.sin(d.rot)],far=endPt(d,1-e),m=meet(far,dir,d.th,outline(o,d.h));if(!m||m.t<.2)return false;const t=m.t+.09,a=far,b=[far[0]+dir[0]*t,far[1]+dir[1]*t];d.x=(a[0]+b[0])/2;d.z=(a[1]+b[1])/2;d.len=t;if(e)d.kB=m.k,d.eB=0;else d.kA=m.k,d.eA=0;return true}
// a tower or a gate has been put down: walls stop at its sides and hold on to it
function fitWallsTo(T){const ch=new Set(),gone=[],add=[];for(const w of[...D]){if(!isWall(w)||w.on)continue;const a=endPt(w,0),d=[Math.cos(w.rot),Math.sin(w.rot)];let r=inside_(a,d,outline(T,w.h));if(!r)r=inside_(a,d,outline(T,w.h,w.th*.36));if(!r)continue;const L=w.len;
    if(r[1]<=0||r[0]>=L){if(r[0]>=L&&r[0]<L+1.1&&freeEnd(w,1)&&recut(w,1,T)){w.jB=T.u;ch.add(w)}else if(r[1]<=0&&r[1]>-1.1&&freeEnd(w,0)&&recut(w,0,T)){w.jA=T.u;ch.add(w)}continue}
    const l=r[0]>.3,q=L-r[1]>.3;if(!l&&!q){gone.push(w);continue}
    if(l&&q){const n={...w,u:uid++,i:-1,on:null,seed:1+Math.random()*1e6|0};delete n.vox;n.len=L-r[1]+.001;const e=[a[0]+d[0]*(L+r[1])/2,a[1]+d[1]*(L+r[1])/2];n.x=e[0];n.z=e[1];n.kA=0;if(recut(n,0,T)){n.jA=T.u;add.push(n);const o=D.find(o=>o.u==w.jB);if(o&&isWall(o)){if(o.jA==w.u)o.jA=n.u;if(o.jB==w.u)o.jB=n.u}}}
    if(l){const e=(r[0]+0)/2;w.x=a[0]+d[0]*e;w.z=a[1]+d[1]*e;w.len=r[0];if(recut(w,1,T))w.jB=T.u}else{const e=(L+r[1])/2;w.x=a[0]+d[0]*e;w.z=a[1]+d[1]*e;w.len=L-r[1];if(recut(w,0,T))w.jA=T.u}ch.add(w)}
  // neighbours of a wall that was swallowed now belong to the tower
  for(const w of gone){for(const o of D)if(isWall(o)&&o!==w&&!gone.includes(o)){if(o.jA==w.u){if(recut(o,0,T))o.jA=T.u;else{o.jA=null;o.kA=0}ch.add(o)}if(o.jB==w.u){if(recut(o,1,T))o.jB=T.u;else{o.jB=null;o.kB=0}ch.add(o)}}knock(w,true,true)}
  for(const n of add){levelWall(n);D.push(n);if(raiseB(n))drawB(n);else D.pop()}for(const w of ch)if(D.includes(w))renew(w)}
// tell the engine who holds on to whom
function linkAll(){const m={};for(const d of D)m[d.u]=d.i;for(const d of D)if(isWall(d)&&d.i>=0){E.join(d.i,0,m[d.jA]??-1);E.join(d.i,1,m[d.jB]??-1)}}
// ---- commit a plan: new blocks, changed neighbours, and old walls with a new look
function buildWall(plan){const made=[];for(const f of plan.fix){const w=f.m.b;if(f.m.e){w.kB=-Math.tan(f.turn/2);w.eB=lap(w.kB)}else{w.kA=-Math.tan(f.turn/2);w.eA=lap(w.kA)}}
  for(const s of plan.segs){const d={...s,u:uid++,seed:1+Math.random()*1e6|0,i:-1};for(const k of['a','b','pA','pB','oA','oB'])delete d[k];d.jA=s.oA?s.oA.u:null;d.jB=s.oB?s.oB.u:null;made.push(d)}
  plan.segs.forEach((s,i)=>{if(s.pA!=null)made[i].jA=made[s.pA].u;if(s.pB!=null)made[i].jB=made[s.pB].u});for(const f of plan.fix){const w=f.m.b;if(f.m.e)w.jB=made[f.seg].u;else w.jA=made[f.seg].u}
  for(const d of made){levelWall(d);D.push(d);if(!raiseB(d)){D.splice(D.indexOf(d),1);say('That is as much castle as this beach can hold');break}clearGround(d);drawB(d)}
  for(const f of plan.fix)renew(f.m.b);swallow(made);restyle(plan.up);syncPieces();linkAll();return made.length}
// a thin wall that would now be hidden inside a thicker one goes, and what was joined to it holds on to the new one
function swallow(list){const O=list.map(b=>outline(b));for(const w of[...D])if(isWall(w)&&!w.on&&!list.includes(w)){const c=Math.cos(w.rot)*w.len,s=Math.sin(w.rot)*w.len,k=O.findIndex(o=>within(w.x,w.z,o));if(k<0||![-.4,-.2,.2,.4].every(f=>O.some(o=>within(w.x+c*f,w.z+s*f,o))))continue;const b=list[k];knock(w,true);for(const n of D)if(isWall(n))for(const e of[0,1])if((e?n.jB:n.jA)==w.u){const hit=!list.includes(n)&&recut(n,e,b);if(e)n.jB=hit?b.u:null;else n.jA=hit?b.u:null;if(hit)renew(n)}}}
// a new thickness, height, design or colour for walls that are already there. They keep their place and their joints.
function restyle(list){const o={th:THICK[wallOpt.thick],h:WALLH[wallOpt.h],style:wallOpt.style,c:colour.castle};let n=0;for(const w of list){Object.assign(w,o);w.vox=null;for(const e of[0,1]){const j=D.find(b=>b.u==(e?w.jB:w.jA));if(j&&!((e?w.eB:w.eA)>0))recut(w,e,j)}renew(w);n++}
  swallow(list);
  // walls that end against the side of a changed one move with its new face
  for(const w of D)if(isWall(w)&&!list.includes(w))for(const e of[0,1])if(!((e?w.eB:w.eA)>0)&&list.some(b=>b.u==(e?w.jB:w.jA))){recut(w,e,D.find(b=>b.u==(e?w.jB:w.jA)));renew(w)}return n}
// rebuild one block where it stands; what sits on top of it rides along
function renew(d){roomy(1);const on=deco.filter(o=>o.on&&o.on[0]==d.u),oldTop=d.i>=0?E.topOf(d.i):0;dropSkin(d.i);E.eraseB(d.i);if(isWall(d))levelWall(d);d.vox=null;if(!raiseB(d)){D.splice(D.indexOf(d),1);return}drawB(d);clearGround(d);if(on.length){syncPieces();const dy=E.topOf(d.i)-oldTop;for(const q of on){const p=(d.p0+q.on[1])*4;const up=q.pos.y>oldTop-1.2;q.lp=[q.pos.x-pieceA[p],q.pos.y+(up?dy:0)-pieceA[p+1],q.pos.z-pieceA[p+2]];placeDeco(q)}}}
const runOf=b=>D.filter(w=>isWall(w)&&(w===b||w.g==b.g));
// ---- see-through preview of the plan
let ribbon=null;function showPlan(plan,towers=[]){if(ribbon){scene.remove(ribbon);ribbon.geometry.dispose();ribbon=null}if(!plan||!(plan.segs.length+plan.up.length+towers.length))return;const p=[],box=(o,y0,y1)=>{const n=o.length;for(let i=0;i<n;i++){const a=o[i],b=o[(i+1)%n];p.push(a[0],y0,a[1],b[0],y0,b[1],b[0],y1,b[1],a[0],y0,a[1],b[0],y1,b[1],a[0],y1,a[1]);if(i>1)p.push(o[0][0],y1,o[0][1],o[i-1][0],y1,o[i-1][1],a[0],y1,a[1])}};
  for(const s of plan.segs){const y=(footY(endPt(s,0))+footY(endPt(s,1)))/2;box(outline(s),y-.3,y+s.h)}for(const w of plan.up){const q={...w,th:THICK[wallOpt.thick]};box(outline(q,0,.06),w.y,w.y+WALLH[wallOpt.h]+.1)}for(const t of towers){const y=footY([t.x,t.z]);box(outline(t),y,y+E.mouldH(t.t,t.s))}
  const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(p,3));g.computeVertexNormals();ghostM.color.copy(PALC[colour.castle]);ghostM.side=T3.DoubleSide;ribbon=new T3.Mesh(g,ghostM);ribbon.frustumCulled=false;scene.add(ribbon)}
// old saves: walls from before joints existed
function oldWall(d){if(d.t==4&&!d.th)d.th=E.mouldR(4,d.s);if(d.t!=3||d.th)return d;d.th=[1.1,1.5,2][d.s];d.h=[2.2,3.2,4.4][d.s];d.kA=d.kB=d.slope=d.eA=d.eB=d.style=0;d.g=d.u;d.jA=d.jB=null;return d}
// shells under a new wall are collected, other things step aside
function clearGround(d){for(const w of[...deco])if(!w.on&&E.solidAt(w.x,w.z)==d.i+1){if(w.wild)take(w);else{makeRoom(w);placeDeco(w)}}}
