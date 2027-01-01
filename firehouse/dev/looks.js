// PROTOTYPE, not part of the game: three directions for the artwork, drawn over the running game. ART = 0 (as it is now), 1 toy, 2 comic, 3 movie
self.ART = 1;
try {
  const v = localStorage.getItem('firehouse.art');
  if (v !== null) ART = +v;
} catch (e) {}
if (ART) view.pitch = 0.8;
(() => {
  const T = T3, old = { truckModel, fireman, carModel, brushModel, tenderModel };
  // a box with round edges
  const rcache = {};
  const rbox = (w, h, d, r = 0.16) => {
    const key = [w, h, d, r].join(); if (rcache[key]) return rcache[key];
    const g = new T.BoxGeometry(w, h, d, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    r = Math.min(r, w / 2, h / 2, d / 2);
    const snap = (x, s) => { const t = x / s + 0.5, k = Math.round(t * 6); const e = s / 2, q = [-e, -e + r * 0.3, -e + r, 0, e - r, e - r * 0.3, e]; return q[k]; };
    for (let i = 0; i < p.count; i++) {
      v.set(snap(p.getX(i), w), snap(p.getY(i), h), snap(p.getZ(i), d));
      c.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z)));
      v.sub(c); if (v.lengthSq() > 1e-9) v.normalize(); else v.set(n.getX(i), n.getY(i), n.getZ(i));
      n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    return (rcache[key] = g);
  };
  const B = (G, w, h, d, x, y, z, c, r, o) => { const m = mesh(rbox(w, h, d, r), typeof c == 'string' ? lam(c, o) : c); m.position.set(x, y, z); G.add(m); return m; };
  const wheel = (G, xs, zs, r) => { for (const s of [-xs, xs]) for (const z of zs) { const w = mesh(new T.TorusGeometry(r * 0.68, r * 0.36, 8, 18), lam('#2b2526')); w.position.set(s, r, z); w.rotation.y = Math.PI / 2; G.add(w); const h = cyl(G, r * 0.5, r * 0.5, 0.3, s, r, z, '#f2ece0', 12); h.rotation.z = Math.PI / 2; } };
  const beacon = (G, y, z) => { G.blue = B(G, 0.56, 0.36, 0.46, -0.5, y, z, new T.MeshBasicMaterial({ color: new T.Color('#3f8bff').multiplyScalar(2.2) }), 0.16); G.redl = B(G, 0.56, 0.36, 0.46, 0.5, y, z, new T.MeshBasicMaterial({ color: new T.Color('#ff4436').multiplyScalar(2.2) }), 0.16); };
  const gunOn = (G, y, z) => { const g = new T.Group(), n = cyl(g, 0.15, 0.22, 1.35, 0, 0.42, -0.4, '#ffc83a', 12); n.rotation.x = -0.9; cyl(g, 0.34, 0.4, 0.42, 0, 0, 0, '#4b4648', 14); g.position.set(0, y, z); G.add(g); G.gun = g; };
  const truck = (body, cab, glass = '#a9def2') => {
    const G = new T.Group();
    B(G, 2.5, 1.35, 3.9, 0, 1.4, 1.0, body, 0.22); B(G, 2.5, 2.15, 2.0, 0, 1.75, -2.0, cab, 0.34);
    B(G, 2.2, 0.85, 0.3, 0, 2.15, -2.95, glass, 0.12); for (const s of [-1, 1]) B(G, 0.12, 0.75, 1.1, s * 1.24, 2.15, -2.05, glass, 0.06);
    B(G, 2.6, 0.26, 5.9, 0, 1.12, -0.05, '#fff3df', 0.08); B(G, 2.6, 0.4, 0.35, 0, 0.62, -3.05, '#e9e4da', 0.12);
    for (const s of [-1, 1]) { B(G, 0.4, 0.34, 0.14, s * 0.85, 1.12, -3.08, new T.MeshBasicMaterial({ color: new T.Color('#fff2c0').multiplyScalar(1.6) }), 0.07);
      for (let k = 0; k < 3; k++) B(G, 0.06, 0.62, 0.95, s * 1.25, 1.62, -0.25 + k * 1.15, '#d9d5cc', 0.05); }
    return G;
  };
  const ladder = (G, y) => { for (const s of [-0.48, 0.48]) B(G, 0.16, 0.18, 4.5, s, y, 0.75, '#f4efe4', 0.06); for (let k = 0; k < 8; k++) B(G, 0.9, 0.1, 0.13, 0, y, -1.25 + k * 0.58, '#f4efe4', 0.04); };
  const on = (f, k) => (...a) => (ART ? f(...a) : old[k](...a));
  self.truckModel = on(() => { const G = truck('#dd2c1c', '#e8392a'); B(G, 2.0, 0.14, 3.5, 0, 2.1, 1.0, '#8f8a86', 0.05); ladder(G, 2.45); beacon(G, 3.0, -2.0); gunOn(G, 2.55, 0.3); wheel(G, 1.16, [-1.95, 1.85], 0.62); return G; }, 'truckModel');
  self.brushModel = on(() => { const G = truck('#ffb020', '#ffc23a'); G.scale.setScalar(0.85); B(G, 2.0, 0.5, 2.2, 0, 2.3, 1.2, '#3f4246', 0.16); beacon(G, 3.0, -2.0); gunOn(G, 2.7, 0.6); wheel(G, 1.2, [-1.9, 1.8], 0.72); const g = new T.Group(); g.add(G); g.blue = G.blue; g.redl = G.redl; g.gun = G.gun; return g; }, 'brushModel');
  self.tenderModel = on(() => { const G = truck('#dd2c1c', '#e8392a'); const t = mesh(new T.CapsuleGeometry(1.15, 2.4, 6, 18), lam('#f5f1e6')); t.rotation.x = Math.PI / 2; t.position.set(0, 2.3, 1.05); G.add(t); beacon(G, 3.0, -2.0); gunOn(G, 3.5, 1.0); wheel(G, 1.16, [-1.95, 1.0, 2.3], 0.6); return G; }, 'tenderModel');
  self.carModel = on((c) => { const G = new T.Group(); B(G, 2.0, 0.72, 4.0, 0, -0.1, 0, c, 0.28); B(G, 1.7, 0.72, 2.1, 0, 0.5, 0.1, '#bfe6f2', 0.28); B(G, 1.55, 0.2, 1.5, 0, 0.86, 0.12, c, 0.1); for (const s of [-1, 1]) { B(G, 0.34, 0.22, 0.1, s * 0.66, 0.0, -2.0, '#fff6d0', 0.05); B(G, 0.34, 0.2, 0.1, s * 0.66, 0.0, 2.0, '#d8342a', 0.05); } const n = G.children.length; wheel(G, 0.9, [-1.25, 1.25], 0.42); for (const q of G.children.slice(n)) q.position.y -= 0.74; return G; }, 'carModel');
  // people: a big head and helmet, arms and legs that move
  const people = new Set();
  self.fireman = on((...w) => {
    let [coat = '#e8b024', hat = '#d02a1c'] = w;
    const K = w.length ? 1.5 : 1.05; // smaller at the station, where the camera is close
    const G = new T.Group(), I = new T.Group(), civ = coat == '#2f7fe0', stripe = civ ? '#9cc7ff' : '#fff7c0', dark = civ ? '#3c4a6b' : '#3a3330';
    if (coat == '#e8b024') coat = '#ffb81f';
    const leg = (s) => { const g = new T.Group(); B(g, 0.27, 0.5, 0.3, 0, -0.22, 0, civ ? dark : coat, 0.11); B(g, 0.3, 0.2, 0.42, 0, -0.46, -0.06, dark, 0.09); g.position.set(s * 0.18, 0.56, 0); I.add(g); return g; };
    const arm = (s) => { const g = new T.Group(); B(g, 0.22, 0.58, 0.24, 0, -0.22, 0, coat, 0.1); B(g, 0.24, 0.2, 0.26, 0, -0.52, 0, civ ? '#f0bd95' : dark, 0.1); g.position.set(s * 0.44, 1.14, 0); I.add(g); return g; };
    I.l1 = leg(-1); I.l2 = leg(1); I.a1 = arm(-1); I.a2 = arm(1);
    B(I, 0.72, 0.74, 0.5, 0, 0.9, 0, coat, 0.2); B(I, 0.75, 0.12, 0.53, 0, 0.8, 0, stripe, 0.05);
    if (!civ) { const a = cyl(I, 0.17, 0.17, 0.62, 0, 0.98, 0.34, '#55606b', 10); }
    const h = mesh(new T.SphereGeometry(0.33, 16, 12), lam('#f2bd94')); h.position.y = 1.56; I.add(h);
    if (civ) { const q = mesh(new T.SphereGeometry(0.36, 14, 10, 0, 7, 0, 1.5), lam('#6b3f22')); q.position.set(0, 1.58, 0.03); I.add(q); }
    else { const d = mesh(new T.SphereGeometry(0.38, 16, 10, 0, 7, 0, 1.45), lam(hat)); d.position.y = 1.62; I.add(d); const b = cyl(I, 0.52, 0.56, 0.08, 0, 1.63, 0.05, hat, 18); b.scale.z = 1.2; B(I, 0.16, 0.3, 0.5, 0, 1.94, 0.02, '#fff3df', 0.06); B(I, 0.26, 0.26, 0.08, 0, 1.78, -0.4, '#ffd23a', 0.04); }
    I.scale.setScalar((I.k = K)); G.add(I); G.in = I;
    const t = new T.Group(), s = cyl(t, 0.07, 0.11, 0.8, 0, 0, -0.45, '#ffc83a', 10); s.rotation.x = -1.45; t.position.set(0.24 * K, 0.9 * K, -0.1); G.add(t); G.arm = t;
    people.add(G); G.ph = people.size * 1.7; G.w = new T.Vector3();
    return G;
  }, 'fireman');
  const wp = new T.Vector3();
  const walkAll = (dt) => { for (const G of people) { if (!G.parent) continue; G.getWorldPosition(wp); const v = Math.hypot(wp.x - G.w.x, wp.z - G.w.z) / Math.max(dt, 0.008); G.w.copy(wp); G.sp = (G.sp || 0) * 0.8 + Math.min(9, v) * 0.2; const k = Math.min(1, G.sp / 3), I = G.in; G.ph += dt * (5 + G.sp * 1.9); const s = Math.sin(G.ph) * 0.95 * k; I.l1.rotation.x = s; I.l2.rotation.x = -s; I.a1.rotation.x = -s * 0.9 - (1 - k) * 0.7; I.a2.rotation.x = s * 0.9 - (1 - k) * 0.9; I.position.y = Math.abs(Math.cos(G.ph)) * 0.16 * k; I.rotation.x = -0.16 * k; I.scale.y = I.k * (1 + (1 - k) * 0.025 * Math.sin(G.ph * 0.6)); } };
  // ---------- the picture is drawn into a buffer first, then finished ----------
  let rt, b1, b2, b3, b4, quad_, cam_, mB, mU, mC, inited = 0, rings = 0, last = 0;
  const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const init = () => {
    const H = T.HalfFloatType, o = { type: H, depthBuffer: false };
    rt = new T.WebGLRenderTarget(4, 4, { type: H, samples: 4 }); rt.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    b1 = new T.WebGLRenderTarget(4, 4, o); b2 = new T.WebGLRenderTarget(4, 4, o); b3 = new T.WebGLRenderTarget(4, 4, o); b4 = new T.WebGLRenderTarget(4, 4, o);
    const M = (u, f) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false });
    mB = M({ t: { value: null }, k: { value: 1 } }, 'uniform sampler2D t;uniform float k;varying vec2 v;void main(){vec3 c=min(texture2D(t,v).rgb,vec3(6.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(k,k+.8,l),1.);}');
    mU = M({ t: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D t;uniform vec2 d;varying vec2 v;void main(){vec3 s=texture2D(t,v).rgb*.196;s+=(texture2D(t,v+d*1.41).rgb+texture2D(t,v-d*1.41).rgb)*.297;s+=(texture2D(t,v+d*3.29).rgb+texture2D(t,v-d*3.29).rgb)*.094;gl_FragColor=vec4(s,1.);}');
    mC = M({ t: { value: null }, z: { value: null }, a: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, m: { value: 1 }, k: { value: 1 }, n: { value: 0 }, yb: { value: 0 }, gain: { value: 1 }, ao: { value: 1 } }, `uniform sampler2D t,z,a,b;uniform vec2 px;uniform float m,n,yb,gain,ao;uniform int k;varying vec2 v;
float D(vec2 p){float d=texture2D(z,p).r;return 20.*900./(900.-d*880.);}
vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
vec3 soft(vec3 c){return mix(c,.7+.3*(1.-exp(-(c-.7)/.5)),step(.7,c));}
float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){vec3 c=texture2D(t,v).rgb;float l0=L(c),gn=mix(gain,1.,smoothstep(.10,.50,l0));c*=gn;float d=D(v),o=0.;
 float r0=fract(52.98*fract(dot(floor(mod(gl_FragCoord.xy,4.)),vec2(.06711,.00584))))*3.14;
 for(int i=0;i<14;i++){float q=(float(i)+.5)/14.;float an=r0+float(i)*2.4;vec2 e=vec2(cos(an),sin(an))*px*m*mix(.35,2.4,q);float x=d-.5*(D(v+e)+D(v-e));o+=clamp(x*1.1-.06,0.,1.)*(1.-smoothstep(3.,7.,x));}
 o*=ao/14.;
 vec3 bl=texture2D(a,v).rgb*.55+texture2D(b,v).rgb*.75;
 if(k==1){ // toy: clean, bright, soft corners
  c*=mix(vec3(1.),vec3(.34,.30,.44),min(1.,o*2.1));c+=bl*.45;
  c=enc(soft(c));float yg=smoothstep(.02,.20,min(c.r,c.g)-c.b)*smoothstep(-.10,.06,c.g-c.r);c=mix(c,vec3(c.r*.74,c.g*1.10,c.b*1.02+.02),yg);float l=L(c);c=mix(vec3(l),c,1.26);c=clamp(c*1.10+.02,0.,1.);c=mix(c,c*c*(3.-2.*c),.30);
  float e=smoothstep(.36,.62,abs(v.y-yb));c*=1.-.10*e;
 }else if(k==2){ // picture book: brush strokes and ink
  vec2 st=px*max(1.,m*.085);vec3 best=c;float bv=1e9;
  for(int q=0;q<4;q++){vec2 sg=vec2(q==0||q==2?1.:-1.,q<2?1.:-1.);vec3 me=vec3(0.),sq=vec3(0.);for(int i=0;i<3;i++)for(int j=0;j<3;j++){vec3 x=min(texture2D(t,v+sg*vec2(float(i),float(j))*st).rgb*gn,vec3(3.));me+=x;sq+=x*x;}me/=9.;float va=dot(abs(sq/9.-me*me),vec3(1.));if(va<bv){bv=va;best=me;}}
  c=best;vec2 e=px*max(1.,m*.075);
  float g1=abs(D(v+vec2(e.x,0.))+D(v-vec2(e.x,0.))-2.*d),g2=abs(D(v+vec2(0.,e.y))+D(v-vec2(0.,e.y))-2.*d),g3=abs(D(v+e)+D(v-e)-2.*d),g4=abs(D(v+vec2(e.x,-e.y))+D(v-vec2(e.x,-e.y))-2.*d);
  float ink=smoothstep(.7,1.5,max(max(g1,g2),max(g3,g4)*.9));
  ink*=smoothstep(.9,1.,min(texture2D(t,v).a,min(min(texture2D(t,v+e).a,texture2D(t,v-e).a),min(texture2D(t,v+vec2(e.x,-e.y)).a,texture2D(t,v+vec2(-e.x,e.y)).a))));
  c*=mix(vec3(1.),vec3(.45,.40,.62),smoothstep(.10,.30,o)*.85);c+=bl*.35;c=enc(soft(c));
  float yg=smoothstep(.02,.20,min(c.r,c.g)-c.b)*smoothstep(-.10,.06,c.g-c.r);c=mix(c,vec3(c.r*.84,c.g*1.08,c.b*.95),yg);
  float l=max(.001,max(c.r,max(c.g,c.b))),s=l*7.,f=floor(s)+smoothstep(.3,.7,fract(s));c*=mix(1.,(f+.35)/7./l,.6);l=L(c);c=mix(vec3(l),c,1.28)*1.12+.02;
  c=mix(c,vec3(.16,.09,.14),ink*.85);
 }else{ // movie: low sun, blue shade, glow
  c*=mix(vec3(1.),vec3(.26,.27,.40),min(1.,o*2.));
  float l=L(c);c*=mix(vec3(.74,.84,1.18),vec3(1.14,1.02,.84),smoothstep(.02,.5,l));c+=bl*1.15;c*=1.18;
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=enc(c);l=L(c);c=mix(vec3(l),c,1.16);
  vec2 q=(v-vec2(.5,yb))*vec2(1.,.85);c*=1.-.62*smoothstep(.25,.95,length(q)*1.15);
 }
 gl_FragColor=vec4(c,1.);}`);
    quad_ = new T.Mesh(new T.PlaneGeometry(2, 2), mB); quad_.frustumCulled = false; cam_ = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    inited = 1;
  };
  let rr, sunAt;
  const hook = () => {
    if (rr || typeof R == 'undefined' || !R) return;
    R.info.autoReset = true; rr = R.render.bind(R); sunAt = sun.position.clone();
    R.render = (sc, c) => {
      if (!ART || R.getRenderTarget() || (sc != scene && sc != base) || BUB.on > 0) return rr(sc, c);
      if (!inited) init();
      const now = performance.now() / 1000, dt = self.manual ? 1 / 60 : Math.min(0.05, now - last); last = now; if (!self.manual) walkAll(dt);
      if (sc == scene) { const s = self.ART_SUN != ART; if (s) { self.ART_SUN = ART; sun.position.copy(sunAt); if (ART == 3) { sun.position.y = 48 * 0 + sunAt.y * 0.5; } R.shadowMap.needsUpdate = true; } }
      if (sc == scene && !tufts.material.ud_) { const M = tufts.material; M.ud_ = 1; M.transparent = false; M.blending = T.CustomBlending; M.blendSrc = T.OneFactor; M.blendDst = T.ZeroFactor; M.blendSrcAlpha = T.ZeroFactor; M.blendDstAlpha = T.ZeroFactor; M.needsUpdate = true; }
      if (sc == scene && round) for (const u of round.units) if (u.ring) { u.ring.material.depthTest = true; u.ring.material.opacity = 0.7; if (u.tag) u.tag.scale.set(1.9, 1.9, 1); }
      const w = R.domElement.width, h = R.domElement.height;
      if (rt.width != w || rt.height != h) { rt.setSize(w, h); for (const b of [b1, b2]) b.setSize(w >> 2, h >> 2); for (const b of [b3, b4]) b.setSize(w >> 4, h >> 4); }
      R.setRenderTarget(rt); rr(sc, c);
      const sh = R.shadowMap.enabled; 
      const P = (m, to) => { quad_.material = m; R.setRenderTarget(to); rr(quad_, cam_); };
      mB.uniforms.t.value = rt.texture; mB.uniforms.k.value = ART == 3 ? 0.85 : 1.1; P(mB, b1);
      const blur = (x, y) => { for (let i = 0; i < 2; i++) { mU.uniforms.t.value = x.texture; mU.uniforms.d.value.set(1 / x.width, 0); P(mU, y); mU.uniforms.t.value = y.texture; mU.uniforms.d.value.set(0, 1 / x.height); P(mU, x); } };
      blur(b1, b2); mB.uniforms.t.value = b1.texture; mB.uniforms.k.value = -1; P(mB, b3); blur(b3, b4);
      const U = mC.uniforms; U.t.value = rt.texture; U.z.value = rt.depthTexture; U.a.value = b1.texture; U.b.value = b3.texture; U.px.value.set(1 / w, 1 / h);
      U.m.value = h / (2 * Math.tan((c.fov * Math.PI) / 360)) / Math.max(20, (sc == scene ? c.position.distanceTo(wp.set(view.tx, 0, view.tz)) : c.position.length())); U.k.value = ART; U.yb.value = 0.5; U.ao.value = sc == scene ? 1 : 0.3; U.gain.value = sc == scene && sun.intensity < 1.2 ? (ART == 3 ? 1.5 : 2.1) : 1; P(mC, null);
      R.shadowMap.enabled = sh;
    };
  };
  self.walkAll = walkAll; const iv = setInterval(() => { hook(); if (rr) clearInterval(iv); }, 5);
})();
