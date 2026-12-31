// ---------- the places: what stands around a call, so that a harbor, a city, a forest, a town and a farm do not look alike ----------
// Everything here is only for the eye. What burns, blocks the way or can be saved comes from levels.js and the engine.
let deco = null, // the group with all of it, made anew for every call
  decoT = [], // small movements: functions of (time, dt)
  sunk = null, // the squares of the ground that lie under water
  hulls = [];
const LOOK = {
  farm: { sun: '#ffd9a4', sky: '#d9e2ff', power: 2.6 },
  forest: { sun: '#ffc98a', sky: '#c4dcc8', power: 2.25 },
  city: { sun: '#ffe3bd', sky: '#d6e2ff', power: 2.7 },
  town: { sun: '#ffcf96', sky: '#dfe3f5', power: 2.6 },
  harbour: { sun: '#fff0cf', sky: '#cfe9ff', power: 2.9 },
};
const inst = (geo, mat, n, shadow = true) => {
    const m = new T3.InstancedMesh(geo, mat, n);
    m.castShadow = m.receiveShadow = shadow;
    m.frustumCulled = false;
    m.count = 0;
    deco.add(m);
    return m;
  },
  put_ = (() => {
    const M = new T3.Matrix4(),
      Q = new T3.Quaternion(),
      P = new T3.Vector3(),
      Z = new T3.Vector3(),
      U = new T3.Vector3(0, 1, 0),
      C = new T3.Color();
    return (m, x, y, z, sx, sy, sz, yaw, c) => {
      M.compose(P.set(x, y, z), Q.setFromAxisAngle(U, yaw || 0), Z.set(sx, sy, sz));
      m.setMatrixAt(m.count, M);
      if (c) m.setColorAt(m.count, C.set(c));
      m.count++;
    };
  })(),
  // a box standing on the ground, and a gable roof, both one metre in size, to be scaled
  standing = () => new T3.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  gableGeo = () => {
    const s = new T3.Shape();
    s.moveTo(-0.5, 0);
    s.lineTo(0.5, 0);
    s.lineTo(0, 1);
    s.closePath();
    return new T3.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2);
  };
// walls with rows of windows, some of them lit at night
function windowMat(night) {
  return lamGlow({ color: '#fff' }, (s) => {
    s.vertexShader = 'varying vec3 vNo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvNo=normal;');
    s.fragmentShader =
      'varying vec3 vNo;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
 float win=0.,lamp=0.;if(vNo.y<.5){vec2 q=vec2((abs(vNo.x)>.5?vWp.z:vWp.x)/1.5,(vWp.y-1.)/2.1),f=fract(q);win=step(.22,f.x)*step(f.x,.78)*step(.25,f.y)*step(f.y,.8);
 float h=fract(sin(dot(floor(q),vec2(12.98,78.23)))*43758.5);lamp=win*step(${night ? '.58' : '2.'},h);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.13,.21,.32),vec3(.30,.46,.62),h),win*.85);}
 else{vec2 f=abs(fract(vWp.xz/3.)-.5);diffuseColor.rgb*=.62+.06*step(.46,max(f.x,f.y));}`,
        )
        .replace('totalEmissiveRadiance+=', 'totalEmissiveRadiance+=vec3(1.,.72,.34)*lamp*.75;totalEmissiveRadiance+=');
  });
}
// ---------- water ----------
const LOW = 0.55; // the water lies this much below the pier
function sinkMask() {
  sunk = null;
  if (!L.water) return;
  const half = T3.DataUtils.toHalfFloat,
    y = E.groundAt(30, 48),
    deep = half(y - 2),
    at = [],
    v = [];
  for (let k = 0; k < NZ; k++)
    for (let i = 0; i < NX; i++) {
      const x = (i + 0.5) / 3,
        z = (k + 0.5) / 3;
      if (x > 25.4 && x < 34.6 && z > L.pier[1]) continue;
      if (z > L.area[3] + 1) continue;
      at.push((k * NX + i) * 4);
      v.push(deep);
    }
  sunk = [at, v];
  L.sea = y - LOW;
}
function sinkBed() {
  if (!sunk) return;
  const d = bedT.image.data,
    [a, v] = sunk;
  for (let i = 0; i < a.length; i++) d[a[i]] = v[i];
}
function seaMesh() {
  const m = lamGlow({ color: L.night ? '#1d3f63' : '#2b86a8' }, (s) => {
    s.uniforms.uN = { value: mats.noise };
    s.fragmentShader =
      'uniform sampler2D uN;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
 vec2 p=vWp.xz;float a=texture2D(uN,p*.021+vec2(uTime*.011,uTime*.006)).r,b=texture2D(uN,p*.055-vec2(uTime*.016,uTime*.012)).g,c=texture2D(uN,p*.11+vec2(-uTime*.02,uTime*.017)).b;
 float w=a*.5+b*.3+c*.2;diffuseColor.rgb*=.72+.6*w;float gl=smoothstep(.62,.72,b*.55+c*.45);diffuseColor.rgb+=vec3(.55,.72,.8)*gl*${L.night ? '.12' : '.4'};
 vec2 q=abs(p-vec2(30.,0.));float edge=q.x-4.6;float fo=smoothstep(.9,.0,abs(edge-.25-.25*sin(uTime*1.3+p.y*.6)))*step(${(L.pier[1] - 0.4).toFixed(1)},p.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.95,.97)*${L.night ? '.5' : '1.'},fo*.4*smoothstep(.35,.6,c+.1));`,
        )
        .replace('totalEmissiveRadiance+=diffuseColor.rgb*fireLight(vWp,vec3(0.));', 'totalEmissiveRadiance+=(diffuseColor.rgb+.25*vec3(gl))*fireLight(vWp,vec3(0.))*1.6;');
  });
  const g = new T3.Mesh(new T3.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), m);
  g.position.set(30, L.sea, 20);
  g.receiveShadow = true;
  return g;
}
// oil on the water: it shines in all colours, and it is gone where it has burnt
function oilMesh() {
  if (!L.oil.length) return;
  const m = new T3.MeshBasicMaterial({ transparent: true, depthWrite: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uN: { value: mats.noise }, uFire: { value: fireT }, uTime: T_ });
    s.vertexShader = 'varying vec3 vWp;varying vec2 vC;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;vC=position.xz;');
    s.fragmentShader =
      'uniform sampler2D uN,uFire;uniform float uTime;varying vec3 vWp;varying vec2 vC;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `float a=texture2D(uN,vWp.xz*.05+uTime*.004).r,b=texture2D(uN,vWp.xz*.16-uTime*.006).g,d=length(vC)+(a-.5)*.55+(b-.5)*.2;
 vec3 k=.5+.5*cos(6.28*(d*1.5+a*1.2+uTime*.03)+vec3(0.,2.1,4.2));float ash=texture2D(uFire,vWp.xz/vec2(60.,96.)).g;
 diffuseColor=vec4(mix(vec3(.05,.045,.07),k,.42)*${L.night ? '.55' : '1.'},smoothstep(1.02,.86,d)*.82*(1.-smoothstep(.45,.95,ash)));`,
      );
  };
  m.customProgramCacheKey = () => 'oil' + !!L.night;
  for (const [x, z, a, b] of L.oil) {
    const q = new T3.Mesh(new T3.CircleGeometry(1.05, 40).rotateX(-Math.PI / 2), m);
    q.scale.set(a, 1, b);
    q.position.set(x, L.sea + 0.04, z);
    q.renderOrder = 1;
    deco.add(q);
  }
}
function hullShape(w, d, k = 1) {
  const s = new T3.Shape(),
    a = (w / 2) * k,
    b = d / 2 - (1 - k) * w * 0.5;
  // seen from above, bow up
  s.moveTo(-a * 0.86, -b);
  s.lineTo(a * 0.86, -b);
  s.quadraticCurveTo(a, -b * 0.9, a, -b * 0.55);
  s.lineTo(a, b * 0.38);
  s.quadraticCurveTo(a * 0.9, b * 0.8, 0, b);
  s.quadraticCurveTo(-a * 0.9, b * 0.8, -a, b * 0.38);
  s.lineTo(-a, -b * 0.55);
  s.quadraticCurveTo(-a, -b * 0.9, -a * 0.86, -b);
  return s;
}
function hullModel(b, i) {
  const [w, d] = b.hull,
    G = new T3.Group(),
    c = ['#c8392b', '#2f6fb0', '#2c8a6b', '#e0a020', '#7a4fa0', '#d86a34'][(i * 5 + L.seed) % 6],
    slab = (k, h, y, col) => {
      const m = mesh(new T3.ExtrudeGeometry(hullShape(w, d, k), { depth: h, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2), lam(col));
      m.position.y = y;
      G.add(m);
      return m;
    };
  slab(0.9, 0.7, -1.3, '#7a2a22');
  slab(1, 0.62, -0.66, b.boat == 8 ? '#f3efe6' : c);
  slab(1.03, 0.16, -0.12, b.boat == 8 ? c : '#fff3df');
  slab(0.9, 0.05, 0.02, b.boat == 8 ? '#5f8f8a' : '#b98a55');
  // planks across the deck
  for (let z = -d * 0.42; z < d * 0.46; z += 1.1) box(G, w * (z < -d * 0.2 ? 0.45 : 0.84), 0.02, 0.07, 0, 0.085, z, b.boat == 8 ? '#4c7a75' : '#96693c');
  const z0 = -d / 2;
  if (b.boat == 6) {
    // a mast with a net, and crates on the deck
    cyl(G, 0.09, 0.12, 4.4, 0, 2.2, z0 + 2.1, '#e8dcc0', 7);
    const y = cyl(G, 0.06, 0.06, 2.6, 0, 3.4, z0 + 2.9, '#e8dcc0', 6);
    y.rotation.x = 1.1;
    box(G, 0.9, 0.55, 0.7, 1.1, 0.35, d / 2 - 1.3, '#e0a94a');
    box(G, 0.7, 0.45, 0.7, 0.2, 0.3, d / 2 - 1.1, '#5fa8c8');
  } else if (b.boat == 7) {
    // a parasol, and plants
    cyl(G, 0.07, 0.07, 2, 0, 1, z0 + 2.4, '#fff3df', 6);
    cyl(G, 0.08, 1.35, 0.55, 0, 2.1, z0 + 2.4, '#ff7f6b', 10);
    for (const x of [-1.6, 1.6]) {
      box(G, 1, 0.4, 0.5, x, 0.28, d / 2 - 0.9, '#a5603a');
      const m = mesh(blob(new T3.IcosahedronGeometry(0.45, 1), 3, 0.4), lam('#5f9a3c'));
      m.position.set(x, 0.7, d / 2 - 0.9);
      G.add(m);
    }
  } else {
    // cars on the front deck, lifeboats, a funnel behind
    for (const x of [-1.5, 1.5]) {
      const q = carModel(x < 0 ? '#e0ab3a' : '#3f7fae');
      q.position.set(x, 0.85, z0 + 3.4);
      q.scale.setScalar(0.72);
      G.add(q);
    }
    for (const x of [-1, 1])
      for (const z of [-2.5, 2.5]) {
        const q = cyl(G, 0.32, 0.32, 1.9, x * (w / 2 - 0.35), 0.75, z, '#ff8a3c', 8);
        q.rotation.x = Math.PI / 2;
      }
  }
  G.position.set(b[1], E.groundAt(b[1], b[2]), b[2]);
  G.idx = i;
  deco.add(G);
  hulls.push(G);
}
function gull() {
  const G = new T3.Group();
  for (const s of [-1, 1]) {
    const k = new T3.Shape();
    k.moveTo(0, -0.2);
    k.lineTo(s * 0.55, -0.02);
    k.lineTo(s * 1.15, -0.32);
    k.lineTo(s * 0.55, 0.3);
    k.lineTo(0, 0.24);
    const w = mesh(new T3.ShapeGeometry(k).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ color: '#fff', side: T3.DoubleSide }));
    w.receiveShadow = false;
    w.s = s;
    G.add(w);
  }
  box(G, 0.2, 0.14, 0.95, 0, 0, 0, '#fff');
  box(G, 0.09, 0.09, 0.2, 0, 0, -0.55, '#ffb13a');
  return G;
}
function harbour(r) {
  const [X0, Z0, X1, Z1] = L.area,
    y = L.sea,
    g0 = y + LOW;
  deco.add(seaMesh());
  oilMesh();
  L.b.forEach((b, i) => hullModel(b, i));
  // planks to walk on board, posts, bollards and lamps along the pier
  for (const g of L.gang) box(deco, g[2] - g[0], 0.14, 1.5, (g[0] + g[2]) / 2, g0 + 0.02, (g[1] + g[3]) / 2, '#a87b48');
  const post = inst(new T3.CylinderGeometry(0.24, 0.26, 2.4, 8), lam('#6b4a30'), 80),
    bol = inst(new T3.CylinderGeometry(0.3, 0.2, 0.55, 8), lam('#3a3533'), 60);
  for (let z = L.pier[1]; z < 96; z += 3.6) for (const s of [-1, 1]) put_(post, 30 + s * 4.62, g0 - 0.75, z, 1, 1, 1);
  for (let z = L.pier[1] + 2; z < Z1; z += 7.2) for (const s of [-1, 1]) put_(bol, 30 + s * 4.1, g0 + 0.27, z, 1, 1, 1);
  lamps([-1, 1].flatMap((s) => [0.02, 0.33, 0.66].map((f) => [30 + s * 4.25, Z0 + 3 + f * (Z1 - Z0)])));
  // the end of the pier: a small light, crates and a life ring
  cyl(deco, 0.5, 0.65, 2.6, 30, g0 + 1.3, L.pier[1] + 1.2, '#f3efe6', 10);
  cyl(deco, 0.52, 0.55, 0.7, 30, g0 + 1.4, L.pier[1] + 1.2, '#c8392b', 10);
  const beam = mesh(new T3.SphereGeometry(0.42, 10, 8), new T3.MeshBasicMaterial({ color: '#8dffb0' }));
  beam.position.set(30, g0 + 2.9, L.pier[1] + 1.2);
  beam.castShadow = false;
  deco.add(beam);
  decoT.push((t) => (beam.visible = t % 2.4 < 1.5));
  // buoys that bob, sails far out, gulls
  const buoy = (x, z, c) => {
    const G = new T3.Group();
    cyl(G, 0.62, 0.62, 0.4, 0, 0, 0, c, 12);
    cyl(G, 0.1, 0.42, 1.3, 0, 0.8, 0, c, 8);
    const q = mesh(new T3.SphereGeometry(0.17, 8, 6), new T3.MeshBasicMaterial({ color: '#ffe08a' }));
    q.position.y = 1.5;
    G.add(q);
    G.position.set(x, y, z);
    deco.add(G);
    const a = r() * 6;
    decoT.push((t) => {
      G.position.y = y + Math.sin(t * 1.7 + a) * 0.13;
      G.rotation.set(Math.sin(t * 1.3 + a) * 0.13, 0, Math.cos(t * 1.1 + a) * 0.13);
    });
  };
  buoy(X0 + 2, Z0 + 4, '#c8392b');
  buoy(X1 - 2, Z0 + 4, '#2c8a6b');
  buoy(X0 + 1.5, Z1 - 5, '#e0a020');
  buoy(X1 - 1.5, Z1 - 5, '#e0a020');
  const sail = (x, z, c, k) => {
    const G = new T3.Group();
    const h = mesh(new T3.ExtrudeGeometry(hullShape(2.2, 5.4), { depth: 0.7, bevelEnabled: false }).rotateX(-Math.PI / 2), lam('#fff3df'));
    G.add(h);
    cyl(G, 0.06, 0.08, 5.6, 0, 3.2, -0.3, '#c9a878', 6);
    for (const [a, b] of [[0.1, 2.1], [-0.6, -2.3]]) {
      const s = new T3.Shape();
      s.moveTo(a, 0);
      s.lineTo(b, 0);
      s.lineTo(a, b > 0 ? 4.6 : 3.6);
      const q = mesh(new T3.ShapeGeometry(s).rotateY(-Math.PI / 2 + 0.35), lam(c, { side: T3.DoubleSide }));
      q.position.y = 1.1;
      G.add(q);
    }
    G.position.set(x, y - 0.3, z);
    G.scale.setScalar(k);
    deco.add(G);
    const a = r() * 6;
    decoT.push((t) => {
      G.rotation.set(Math.sin(t * 0.9 + a) * 0.05, a + t * 0.012, Math.sin(t * 0.7 + a) * 0.08);
      G.position.x = x + Math.sin(t * 0.03 + a) * 4;
    });
  };
  sail(X0 - 10, 30, '#ffffff', 1);
  sail(X1 + 11, 44, '#ffd34f', 1.1);
  sail(X0 - 14, 62, '#ff7f6b', 1);
  sail(X0 + 6, Z0 - 13, '#ffffff', 1.1);
  sail(X1 + 24, 20, '#8fd8ff', 1.2);
  // the lighthouse on its rock
  {
    const G = new T3.Group(),
      rock = mesh(blob(new T3.IcosahedronGeometry(4.2, 1), 5, 0.5), lam('#8b8178'));
    rock.scale.y = 0.42;
    G.add(rock);
    for (let i = 0; i < 4; i++) cyl(G, 1.05 - i * 0.12, 1.17 - i * 0.12, 1.7, 0, 2 + i * 1.7, 0, i % 2 ? '#c8392b' : '#fbf6ea', 14);
    cyl(G, 0.95, 0.95, 0.2, 0, 7.9, 0, '#3a3533', 14);
    const lamp = cyl(G, 0.5, 0.5, 0.9, 0, 8.4, 0, '#ffe08a', 10);
    lamp.material = new T3.MeshBasicMaterial({ color: '#fff2b0' });
    cyl(G, 0.05, 0.8, 0.6, 0, 9.1, 0, '#c8392b', 12);
    const ray = new T3.Mesh(
      new T3.ConeGeometry(2.6, 30, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 15),
      new T3.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: L.night ? 0.13 : 0, depthWrite: false, side: T3.DoubleSide }),
    );
    ray.position.y = 8.4;
    ray.visible = !!L.night;
    G.add(ray);
    decoT.push((t) => (ray.rotation.y = t * 0.6));
    G.position.set(X1 - 5, y, Z0 - 7);
    G.scale.setScalar(0.9);
    deco.add(G);
  }
  for (let i = 0; i < (L.night ? 0 : 6); i++) {
    const g = gull(),
      a = r() * 6.3,
      q = 9 + r() * 12,
      x = 30 + (r() - 0.5) * 14,
      z = Z0 + 4 + r() * 24,
      h = 11 + r() * 5,
      v = 0.16 + r() * 0.12;
    deco.add(g);
    decoT.push((t) => {
      const b = a + t * v;
      g.position.set(x + Math.cos(b) * q, h + Math.sin(t * 0.7 + a), z + Math.sin(b) * q * 0.6);
      g.rotation.y = -b;
      g.children.slice(0, 2).forEach((w) => (w.rotation.z = w.s * Math.sin(t * 5 + a) * 0.35));
    });
  }
}
// ---------- street lamps, lit at night ----------
function lamps(at) {
  const p = inst(new T3.CylinderGeometry(0.07, 0.1, 3.4, 6), lam('#4a4a50'), at.length),
    h = new T3.InstancedMesh(new T3.SphereGeometry(0.27, 8, 6), new T3.MeshBasicMaterial({ color: L.night ? '#ffe2a0' : '#e9e4d6' }), at.length);
  h.count = 0;
  h.frustumCulled = false;
  deco.add(h);
  for (const [x, z] of at) {
    const y = E.groundAt(x, Math.min(95, z));
    put_(p, x, y + 1.7, z, 1, 1, 1);
    put_(h, x, y + 3.45, z, 1, 1, 1);
  }
}
// ---------- the city: tall blocks behind the street ----------
function cityBlocks(r) {
  const [X0, Z0, X1, Z1] = L.area,
    M = inst(standing(), windowMat(L.night), 420),
    T = inst(standing(), lam('#fff'), 420),
    old = L.homes.filter((t) => t == 0).length > 2, // timber houses: an old quarter, low and brick
    C = old ? ['#a5563f', '#b9785a', '#8c4a3a', '#c99a6b', '#9b6a55'] : ['#8fa3b5', '#b9c3c9', '#c8ab86', '#71859b', '#a99a8c', '#d5cdbf'],
    one = (x, z, w, d, h) => {
      const c = C[(r() * C.length) | 0],
        y = -0.4;
      put_(M, x, y, z, w, h, d, 0, c);
      if (h > 9 && r() < 0.5) put_(M, x + (r() - 0.5) * w * 0.2, y + h, z, w * 0.62, 2.5 + r() * 5, d * 0.62, 0, c);
      else {
        put_(T, x + (r() - 0.5) * w * 0.4, y + h, z + (r() - 0.5) * d * 0.4, 1.3, 0.9, 1.1, 0, '#d9d4ca');
        if (r() < 0.4) put_(T, x - w * 0.25, y + h, z - d * 0.2, 1, 1.9, 1, 0, '#8a5a3c');
      }
    };
  apron('#8b8480');
  const e = (X1 - X0) / 2 + 5.4;
  for (let z = Z0 - 46; z < Z1 + 14; z += 8.8)
    for (const x of [10, 21, e, e + 10.6, e + 21.2, e + 31.8, e + 42.4, e + 53].flatMap((q) => [30 - q, 30 + q])) {
      const w = 8.6,
        d = 7,
        top = z + d / 2 < Z0 - 1.2,
        side = Math.abs(x - 30) >= e;
      if (top ? x != 30 - 10 && x != 30 + 10 && Math.abs(x - 30) < 32 && Math.abs(x - 30) != 21 : !side) continue; // the street goes on
      if (L.cross && Math.abs(z - L.cross) < d / 2 + 3.6) continue;
      const far = Math.hypot(Math.max(0, X0 - x, x - X1), Math.max(0, Z0 - z)),
        h = (old ? 4 : 5) + r() * (old ? 4 : 5) + Math.min(old ? 5 : 22, far * (old ? 0.12 : 0.55) * r()) * (z > 48 && !top ? 0.6 : 1);
      one(x, z, w, d, z > Z1 - 6 ? Math.min(h, 5) : h);
    }
  const at = [];
  for (let z = Z0 + 3; z < Z1; z += 8) for (const s of [-1, 1]) if (!L.cross || Math.abs(z - L.cross) > 4) at.push([30 + s * 3.75, z]);
  lamps(at);
  if (L.park) {
    // a fountain
    const [a, b, c, d] = L.park,
      x = (a + c) / 2,
      z = (b + d) / 2,
      y = E.groundAt(x, z);
    cyl(deco, 2, 2.1, 0.5, x, y + 0.25, z, '#cfc6b8', 20);
    const w = cyl(deco, 1.75, 1.75, 0.1, x, y + 0.5, z, '#49a8d0', 20);
    w.castShadow = false;
    cyl(deco, 0.3, 0.5, 1.3, x, y + 0.9, z, '#cfc6b8', 10);
    cyl(deco, 0.8, 0.3, 0.3, x, y + 1.6, z, '#cfc6b8', 12);
    decoT.push((t, dt) => Math.random() < dt * 14 && chips3(x, y + 2, z, 2, [0.75, 0.92, 1], 3.4, 0.16));
    for (const s of [-1, 1]) box(deco, 1.7, 0.3, 0.5, x + s * 3.4, y + 0.35, z, '#8a5a32');
  }
}
// ---------- pines all around, thick and dark ----------
function woodsAround(r, n, ok) {
  const [X0, Z0, X1, Z1] = L.area,
    cone = pineGeo(),
    m = inst(cone, lamGlow({ color: '#fff', vertexColors: true }), n),
    tr = inst(new T3.CylinderGeometry(0.09, 0.2, 3, 5), lam('#5b4030'), n, false);
  for (let i = 0; i < n * 6 && m.count < n; i++) {
    const x = X0 - 26 + r() * (X1 - X0 + 52),
      z = Z0 - 30 + r() * (Z1 - Z0 + 40);
    if (x > X0 - 0.4 && x < X1 + 0.4 && z > Z0 - 0.4 && z < Z1 + 0.4) continue;
    if (ok && !ok(x, z)) continue;
    const s = 1.1 + r() * 1.1,
      y = groundNear(x, z);
    put_(m, x, y + 1.55 * s, z, s, s * 1.3, s, r() * 6, ['#25492f', '#2d5636', '#1f4029', '#365f38'][i % 4]);
    put_(tr, x, y + 1.3 * s, z, s, s, s, 0);
  }
}
let flatY = 0;
const groundNear = (x, z) => (x < 0.5 || x > 59.5 || z < 0.5 || z > 95 ? flatY : E.groundAt(x, z));
// ground beyond the edge of the map, so that wide screens do not end in the sky
function apron(c) {
  const [X0, Z0, X1, Z1] = L.area;
  const m = mesh(new T3.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), lam(c));
  flatY = Math.min(E.groundAt(1, Z0), E.groundAt(59, Z1), E.groundAt(30, Z1)) - 0.8;
  m.position.set(30, flatY, 40);
  m.castShadow = false;
  deco.add(m);
}
function forest(r) {
  const [X0, Z0, X1, Z1] = L.area;
  apron('#34502f');
  woodsAround(r, 620);
  // boulders and fallen logs
  const free = (x, z, m) =>
    !L.b.some((b) => Math.hypot(b[1] - x, b[2] - z) < 7) && !L.hyd.some((h) => Math.hypot(h[0] - x, h[1] - z) < 4) && !L.trees.some((t) => Math.hypot(t[0] - x, t[1] - z) < m);
  const st = inst(blob(new T3.IcosahedronGeometry(1, 1), 7, 0.45), lam('#fff'), 26);
  for (let i = 0; i < 120 && st.count < 22; i++) {
    const x = X0 + 1 + r() * (X1 - X0 - 2),
      z = Z0 + 1 + r() * (Z1 - Z0 - 2),
      s = 0.4 + r() * 0.7;
    if (free(x, z, 1.6)) put_(st, x, E.groundAt(x, z) + s * 0.25, z, s * 1.2, s * 0.75, s, r() * 6, ['#8f8a80', '#7d7a74', '#9b9284'][i % 3]);
  }
  const lg = inst(new T3.CylinderGeometry(0.26, 0.32, 3.4, 8).rotateZ(Math.PI / 2), lam('#6f5138'), 9);
  for (let i = 0; i < 60 && lg.count < 8; i++) {
    const x = X0 + 2 + r() * (X1 - X0 - 4),
      z = Z0 + 2 + r() * (Z1 - Z0 - 4);
    if (free(x, z, 2)) put_(lg, x, E.groundAt(x, z) + 0.25, z, 1, 1, 1, r() * 3);
  }
  // a lookout tower above the trees
  const G = new T3.Group();
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const l = cyl(G, 0.11, 0.13, 7.4, x * 1.05, 3.6, z * 1.05, '#7a5a3c', 6);
    l.rotation.set(-z * 0.06, 0, x * 0.06);
  }
  for (const h of [2, 4.4]) for (const z of [-1, 1]) box(G, 2.3, 0.12, 0.12, 0, h, z, '#7a5a3c');
  box(G, 3.1, 0.2, 3.1, 0, 7.2, 0, '#8a6844');
  box(G, 2.2, 1.7, 2.2, 0, 8.1, 0, '#a8794c');
  box(G, 2.26, 0.7, 2.26, 0, 8.35, 0, '#cfe6ee');
  const rf = cyl(G, 0.1, 2.2, 1.1, 0, 9.5, 0, '#8f3b2c', 4);
  rf.rotation.y = Math.PI / 4;
  const x = X0 + 7,
    z = Z0 - 3.5;
  G.position.set(x, groundNear(x, z), z);
  deco.add(G);
}
// ---------- small houses with gardens, for the rest of a town ----------
function houses(r, ok) {
  const [X0, Z0, X1, Z1] = L.area,
    W = inst(standing(), lam('#fff'), 240),
    R_ = inst(gableGeo(), lam('#fff'), 240),
    B = inst(blob(new T3.IcosahedronGeometry(1, 1), 4, 0.4), lam('#fff'), 260),
    G = inst(new T3.BoxGeometry(1, 1, 0.1), L.night ? new T3.MeshBasicMaterial({ color: '#ffd98a' }) : lam('#5f7f95'), 480, false),
    D = inst(new T3.BoxGeometry(1, 1, 0.1), lam('#7a4a2c'), 240, false),
    lane = inst(new T3.BoxGeometry(1, 0.12, 1), lam('#77716a'), 16, false);
  for (let z = Z0 - 24.5; z < Z1 + 12; z += 10.5) if (!ok || ok(0, z)) for (const s of [-1, 1]) put_(lane, 30 + s * (31 + 38), flatY + 0.05, z, 76, 1, 2.6);
  for (let z = Z0 - 30; z < Z1 + 8; z += 10.5)
    for (let x = 30 - 66; x <= 30 + 66; x += 11) {
      const px = x + (r() - 0.5) * 1.4,
        pz = z + (r() - 0.5) * 1.2,
        w = 5.4 + r() * 1.8,
        d = 4.6 + r() * 1.2;
      if (px + w / 2 > X0 - 1.2 && px - w / 2 < X1 + 1.2 && pz + d / 2 > Z0 - 1.2) continue;
      if (Math.abs(px - 30) < 6 || (ok && !ok(px, pz))) continue;
      const y = groundNear(px, pz) - 0.3,
        h = 2.6 + (r() < 0.3 ? 1.7 : 0);
      put_(W, px, y, pz, w, h, d, 0, WALL[(r() * 6) | 0]);
      put_(R_, px, y + h, pz, w + 0.7, 1.9, d + 0.7, 0, RF[(r() * 6) | 0]);
      for (const k of [-0.3, 0.3]) put_(G, px + k * w, y + 1.55, pz + d / 2, 0.95, 0.9, 1);
      put_(D, px, y + 0.95, pz + d / 2, 0.85, 1.9, 1);
      if (B.count < 256) put_(B, px + w * 0.8, y + 0.9, pz + 1.5, 1, 1.1, 1, r() * 6, ['#6f9a3c', '#5d8f40', '#86a544'][(r() * 3) | 0]);
    }
}
function townAround(r) {
  const [X0, Z0, X1, Z1] = L.area,
    line = Z0 + (Z1 - Z0) * 0.34; // the woods end here and the town begins
  apron('#6f8f4a');
  woodsAround(r, 420, (x, z) => z < line + 2 && Math.abs(x - 30) > 3);
  houses(r, (x, z) => z > line + 6);
  const at = [];
  for (let z = Z0 + (Z1 - Z0) * 0.42; z < Z1; z += 9) for (const s of [-1, 1]) at.push([30 + s * 2.5, z]);
  lamps(at);
}
// ---------- the countryside ----------
function farm(r) {
  const [X0, Z0, X1, Z1] = L.area;
  apron('#8a9a4c');
  // fields as far as you can see, each with its own crop and rows
  const fl = inst(new T3.BoxGeometry(1, 0.1, 1), lam('#fff'), 130, false),
    rw = inst(new T3.BoxGeometry(1, 0.3, 1), lam('#fff'), 1100, false);
  for (let z = -52; z < 110; z += 16)
    for (let x = -78; x < 140; x += 19) {
      if (x > -9 && x < 60 && z > -7) continue;
      const k = (r() * 5) | 0,
        a = Math.min(x + 9, x < 30 ? -8.8 : 999);
      put_(fl, a, flatY + 0.03, z + 8, 17.6, 1, 14.6, 0, ['#86a84c', '#d0ab58', '#9b86bd', '#7b9c46', '#b8b45e'][k]);
      if (x > -48 && x < 105) for (let i = 0; i < 8 && rw.count < 1090; i++) put_(rw, a, flatY + 0.1, z + 1.8 + i * 1.8, 17, 1, 0.7, 0, ['#6f9340', '#e2c273', '#b09ad4', '#648838', '#a5a04c'][k]);
    }
  // a windmill and a silo with its barn, on the hill behind
  const gy = (x, z) => groundNear(x, z);
  {
    const G = new T3.Group();
    cyl(G, 0.85, 1.5, 5.2, 0, 2.6, 0, '#f3e6cc', 10);
    cyl(G, 0.1, 1.15, 1.3, 0, 5.8, 0, '#a84430', 10);
    box(G, 0.7, 1.3, 0.1, 0, 0.65, 1.42, '#6b4a30');
    const w = new T3.Group();
    for (let i = 0; i < 4; i++) {
      const a = new T3.Group();
      box(a, 0.12, 3.6, 0.08, 0, 1.8, 0, '#6b4a30');
      box(a, 0.75, 2.7, 0.04, 0.38, 2.1, 0, '#fff6e2');
      a.rotation.z = (i * Math.PI) / 2;
      w.add(a);
    }
    w.position.set(0, 5.1, 1.35);
    G.add(w);
    decoT.push((t) => (w.rotation.z = -t * 0.8));
    const x = X0 + 6.5,
      z = Z0 - 4;
    G.position.set(x, gy(x, z), z);
    deco.add(G);
  }
  {
    const G = new T3.Group();
    cyl(G, 1.2, 1.2, 5, 0, 2.5, 0, '#c9cdd0', 14);
    const t = mesh(new T3.SphereGeometry(1.2, 14, 7, 0, 7, 0, 1.6), lam('#8d9ba6'));
    t.position.y = 5;
    G.add(t);
    box(G, 5.4, 2.8, 4, 4.3, 1.4, 0, '#9c3f30');
    const q = mesh(gableGeo(), lam('#6b7682'));
    q.scale.set(6, 1.9, 4.6);
    q.position.set(4.3, 2.8, 0);
    G.add(q);
    const x = X1 - 9,
      z = Z0 - 5;
    G.position.set(x, gy(x, z), z);
    deco.add(G);
  }
  // sheep and cows, outside the fire's reach, and fence posts along the edge
  const an = inst(blob(new T3.IcosahedronGeometry(0.6, 1), 2, 0.3), lam('#fff'), 40),
    hd = inst(new T3.BoxGeometry(0.34, 0.34, 0.42), lam('#fff'), 40);
  for (let i = 0; i < 30; i++) {
    const s = r() < 0.5 ? -1 : 1,
      x = i < 12 ? X0 + r() * (X1 - X0) : s < 0 ? X0 - 2 - r() * 18 : X1 + 2 + r() * 18,
      z = i < 12 ? Z0 - 2.5 - r() * 7 : Z0 + r() * (Z1 - Z0),
      y = gy(x, z),
      a = r() * 6,
      cow = i % 4 == 0;
    if (Math.abs(L.rx(Math.max(0, z)) - x) < 3) continue;
    put_(an, x, y + 0.72, z, cow ? 1.1 : 0.9, 0.85, cow ? 1.6 : 1.15, a, cow ? '#8a5a3c' : '#f6f1e6');
    put_(hd, x - Math.sin(a) * (cow ? 1.1 : 0.85), y + 0.95, z - Math.cos(a) * (cow ? 1.1 : 0.85), 1, 1, 1, a, cow ? '#6b4430' : '#3a3533');
  }
  const f = inst(new T3.BoxGeometry(0.2, 1.1, 0.2), lam('#8a6844'), 200),
    rail = inst(new T3.BoxGeometry(1, 0.1, 0.08), lam('#a5805a'), 200, false),
    side = (n, at) => {
      for (let i = 0; i < n; i++) {
        const [x, z] = at(i / n),
          [a, b] = at((i + 1) / n);
        if (Math.abs(L.rx(Math.max(0, z)) - x) < 3.4 || Math.abs(L.rx(Math.max(0, b)) - a) < 3.4) continue;
        const y = E.groundAt(x, z),
          q = E.groundAt(a, b);
        put_(f, x, y + 0.45, z, 1, 1, 1);
        put_(rail, (x + a) / 2, (y + q) / 2 + 0.7, (z + b) / 2, Math.hypot(a - x, b - z), 1, 1, Math.atan2(-(b - z), a - x));
      }
    };
  side(16, (t) => [X0 + t * (X1 - X0), Z0 + 0.1]);
  side(22, (t) => [X0 + 0.1, Z0 + t * (Z1 - Z0)]);
  side(22, (t) => [X1 - 0.1, Z0 + t * (Z1 - Z0)]);
}
// ---------- everything for one call ----------
function dress() {
  if (deco) {
    scene.remove(deco);
    deco.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && o.geometry != PINE && o.geometry != LEAF) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }
  deco = new T3.Group();
  decoT = [];
  hulls = [];
  L.place = placeOf(L);
  const r = rng(L.seed * 7 + 2),
    k = LOOK[L.place];
  sinkMask();
  edge.visible = false;
  runoff.visible = !L.water;
  ({ harbour, city: cityBlocks, forest, town: townAround, farm })[L.place](r);
  if (!L.night) {
    sun.color.set(k.sun);
    sun.intensity = k.power;
    hemi.color.set(k.sky);
  }
  scene.background = L.night ? skyN : L.place == 'harbour' ? skyS : skyD;
  deco.traverse((o) => {
    if (o.isInstancedMesh) {
      o.instanceMatrix.needsUpdate = true;
      if (o.instanceColor) o.instanceColor.needsUpdate = true;
    }
  });
  scene.add(deco);
}
function decoTick(t, dt) {
  for (const f of decoT) f(t, dt);
  for (const h of hulls) {
    // a boat that is lost goes down by the bow
    const s = round.state[h.idx] == 3 ? 1 : 0;
    h.sank = Math.min(s, (h.sank || 0) + (dt * s) / 7);
    if (!h.sank) continue;
    h.position.y = L.sea + LOW - h.sank * 1.15;
    h.rotation.set(-h.sank * 0.13, 0, h.sank * 0.1);
  }
}
function fireboatModel() {
  const G = new T3.Group(),
    slab = (k, h, y, c) => {
      const m = mesh(new T3.ExtrudeGeometry(hullShape(3, 7.4, k), { depth: h, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2), lam(c));
      m.position.y = y;
      G.add(m);
    };
  slab(1, 1, -0.45, '#d02a1c');
  slab(1.04, 0.2, 0.45, '#fff3df');
  slab(0.88, 0.06, 0.62, '#c9b48c');
  box(G, 1.9, 1.35, 2.2, 0, 1.3, 0.9, '#fff3df');
  box(G, 1.96, 0.5, 1.9, 0, 1.5, 0.75, '#5fa9c9');
  box(G, 2.1, 0.16, 2.5, 0, 2.05, 0.9, '#d02a1c');
  cyl(G, 0.3, 0.34, 0.9, 0, 2.5, 1.5, '#e8b93a', 10);
  lights(G, 2.3, 0.2);
  gun(G, 1.1, -1.7);
  G.gun.scale.setScalar(1.35);
  return G;
}
