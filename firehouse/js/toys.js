// The models made in Blender (js/models.js, from dev/models) and everything that moves them.
// A model is a few parts, each with its own pivot: wheels turn, guns aim, legs walk.
(() => {
  const T = T3,
    RAW = {},
    GEO = {},
    COL = {};
  const paint = (over) => {
    const key = over ? JSON.stringify(over) : '';
    return (COL[key] ??= Object.entries(MODEL_PAINT).map(([k, [c, r, m, g]]) => {
      const q = new T.Color((over && over[k]) || c);
      return [q.r, q.g, q.b, r, m, g, k];
    }));
  };
  // unpacks a model: numbers per point are place, direction, which paint, how much daylight reaches it
  const raw = (name) => {
    if (RAW[name]) return RAW[name];
    const M = MODELS[name],
      s = atob(M.d),
      b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    const v = new DataView(b.buffer),
      out = {};
    let o = 0;
    for (const [part, n, t, piv] of M.p) {
      const p = new Float32Array(n * 3),
        d = new Float32Array(n * 3),
        m = new Uint8Array(n),
        sh = new Float32Array(n),
        ix = new Uint16Array(t * 3);
      for (let i = 0; i < n; i++, o += 11) {
        for (let k = 0; k < 3; k++) {
          p[i * 3 + k] = (v.getInt16(o + k * 2, true) / 32767) * M.s;
          d[i * 3 + k] = v.getInt8(o + 6 + k) / 127;
        }
        m[i] = b[o + 9];
        sh[i] = b[o + 10] / 255;
      }
      if (o % 2) o++;
      for (let i = 0; i < t * 3; i++, o += 2) ix[i] = v.getUint16(o, true);
      out[part] = { p, d, m, sh, ix, piv };
    }
    return (RAW[name] = out);
  };
  const geo = (name, part, over) => {
    const key = name + '/' + part + (over ? JSON.stringify(over) : '');
    if (GEO[key]) return GEO[key];
    const q = raw(name)[part],
      pal = paint(over),
      n = q.m.length,
      c = new Float32Array(n * 3),
      a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const k = pal[q.m[i]];
      c.set(k.slice(0, 3), i * 3);
      a.set([k[3], k[4], k[5], q.sh[i]], i * 4);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(q.p, 3));
    g.setAttribute('normal', new T.BufferAttribute(q.d, 3));
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    g.setAttribute('aM', new T.BufferAttribute(a, 4));
    g.setIndex(new T.BufferAttribute(q.ix, 1));
    g.dispose = () => {}; // shared by every copy of the model
    return (GEO[key] = g);
  };
  // leaves, bushes and rocks: only shape and shade, the game gives each its own colour
  self.plainGeo = (name, low = 0.5, high = 1.12) => {
    const q = Object.values(raw(name))[0],
      g = new T.BufferGeometry(),
      c = new Float32Array(q.m.length * 3);
    let a = 1e9,
      b = -1e9;
    for (let i = 1; i < q.p.length; i += 3) ((a = Math.min(a, q.p[i])), (b = Math.max(b, q.p[i])));
    q.sh.forEach((s, i) => c.fill((low + (high - low) * s) * (0.8 + (0.32 * (q.p[i * 3 + 1] - a)) / (b - a)), i * 3, i * 3 + 3));
    g.setAttribute('position', new T.BufferAttribute(q.p.slice(), 3));
    g.setAttribute('normal', new T.BufferAttribute(q.d.slice(), 3));
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    g.setIndex(new T.BufferAttribute(q.ix.slice(), 1));
    return g;
  };
  // ---------- one shiny material for all of them ----------
  let MAT;
  const sky = () => {
    // what the chrome and the windows mirror: a bright sky, a soft sun, green ground
    const k = document.createElement('canvas');
    k.width = 64;
    k.height = 32;
    const x = k.getContext('2d'),
      g = x.createLinearGradient(0, 0, 0, 32);
    for (const [a, c] of [[0, '#8fc4f2'], [0.42, '#e6f3fb'], [0.5, '#fff3da'], [0.54, '#8b9a63'], [1, '#55663c']]) g.addColorStop(a, c);
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 32);
    const t = new T.CanvasTexture(k);
    t.colorSpace = T.SRGBColorSpace;
    const s = new T.Scene();
    s.add(new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.MeshBasicMaterial({ map: t, side: T.BackSide })));
    for (const [px, py, pz, r, p] of [[-24, 30, 18, 7, 9], [26, 22, 20, 5, 3]]) {
      const m = new T.Mesh(new T.SphereGeometry(r, 10, 8), new T.MeshBasicMaterial({ color: new T.Color('#fff2d8').multiplyScalar(p) }));
      m.position.set(px, py, pz);
      s.add(m);
    }
    const P = new T.PMREMGenerator(R),
      e = P.fromScene(s, 0.02).texture;
    P.dispose();
    return e;
  };
  const mats_ = () => {
    if (MAT) return MAT;
    const env = sky(),
      make = (fire) => {
        const m = new T.MeshStandardMaterial({ vertexColors: true, envMap: env, envMapIntensity: 0.5 });
        m.onBeforeCompile = (s) => {
          if (fire) lit(s);
          s.vertexShader =
            'attribute vec4 aM;varying vec4 vM;varying vec3 vWp;\n' +
            s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvM=aM;vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
          s.fragmentShader =
            'varying vec4 vM;varying vec3 vWp;\n' +
            (fire ? GLOW : '') +
            s.fragmentShader
              .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 own_=diffuseColor.rgb;diffuseColor.rgb*=mix(vec3(.36,.32,.42),vec3(1.),vM.w);')
              .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vM.x;')
              .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y*.7;')
              .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=own_*vM.z;' + (fire ? 'totalEmissiveRadiance+=diffuseColor.rgb*fireLight(vWp,vec3(0.));' : ''));
        };
        m.customProgramCacheKey = () => 'toy' + fire;
        m.dispose = () => {};
        return m;
      };
    return (MAT = [make(0), make(1)]);
  };
  self.toyNight = (n) => mats_().forEach((m) => (m.envMapIntensity = n ? 0.2 : 0.5));
  self.toyAtStation = (g) => g.traverse((o) => o.isMesh && MAT && o.material == MAT[1] && (o.material = MAT[0])); // no firelight there
  // a copy of a model. Its parts are in .part, by name
  const toy = (self.toy = (name, over, k = 1) => {
    const G = new T.Group(),
      I = new T.Group(),
      M = raw(name);
    G.part = {};
    for (const p in M) {
      const m = mesh(geo(name, p, over), mats_()[1]);
      m.position.set(...M[p].piv);
      I.add(m);
      G.part[p] = m;
    }
    I.scale.setScalar(k);
    G.add(I);
    G.in = I;
    return G;
  });
  // ---------- everything on wheels, tracks and rotors ----------
  const truck = (name, k, over) => {
    const G = toy(name, over, k),
      P = G.part,
      B = new T.Group(); // what leans on the springs: all but the wheels
    G.wheels = [];
    for (const p in P) /^w\d/.test(p) ? G.wheels.push(P[p]) : B.add(P[p]);
    G.in.add(B);
    Object.assign(G, { springs: B, gun: P.gun, blue: P.blue, redl: P.redl });
    for (const w of G.wheels) w.rotation.order = 'YXZ';
    return G;
  };
  self.truckModel = () => truck('engine', 0.86);
  self.brushModel = () => truck('brush', 0.92);
  self.tenderModel = () => truck('tender', 0.84);
  self.fireboatModel = () => truck('fireboat', 0.96);
  self.dozerModel = () => {
    const G = truck('dozer', 0.92);
    G.blade = G.part.blade;
    return G;
  };
  self.heliModel = () => {
    const G = toy('heli');
    G.rotor = G.part.rotor;
    G.bucket = G.part.bucket;
    return G;
  };
  self.planeModel = () => {
    const G = toy('plane', null, 0.95);
    G.props = [G.part.p0, G.part.p1];
    return G;
  };
  let cars = 0;
  self.carModel = (c, kind = cars++ % 3) => toy('car' + kind, { paint: c });
  self.gasModel = () => toy('gas');
  self.chuteModel = (c) => toy('chute', { paint: c });
  // wheels roll and steer, the body dips when braking, leans in a bend and shakes while it pumps
  self.drive = (g, dt, t, pump) => {
    if (!g.springs) return;
    const D = (g.dr ??= { x: g.position.x, z: g.position.z, v: 0, y: g.rotation.y, s: 0, p: 0, r: 0, pv: 0, rv: 0 });
    dt = Math.max(dt, 0.004);
    const f = -(Math.sin(g.rotation.y) * (g.position.x - D.x) + Math.cos(g.rotation.y) * (g.position.z - D.z)) / dt,
      go = Math.abs(f) > 40 ? 0 : f,
      v = D.v + (go - D.v) * Math.min(1, dt * 9),
      acc = Math.max(-14, Math.min(14, (v - D.v) / dt));
    let dy = g.rotation.y - D.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy)) / dt;
    D.s += (Math.max(-0.55, Math.min(0.55, Math.abs(v) > 0.3 ? dy * 0.35 : 0)) - D.s) * Math.min(1, dt * 8);
    Object.assign(D, { x: g.position.x, z: g.position.z, v, y: g.rotation.y });
    for (const w of g.wheels) {
      w.rotation.x -= (v * dt) / Math.max(0.2, w.position.y);
      if (w.position.z < 0) w.rotation.y = D.s;
    }
    // two springs: pitch and roll
    const h = Math.min(dt, 0.033);
    D.pv += ((acc * 0.007 - D.p) * 150 - D.pv * 9) * h;
    D.p += D.pv * h;
    D.rv += ((-dy * Math.min(8, Math.abs(v)) * 0.011 - D.r) * 130 - D.rv * 8) * h;
    D.r += D.rv * h;
    g.springs.rotation.set(Math.max(-0.1, Math.min(0.1, D.p)), 0, Math.max(-0.12, Math.min(0.12, D.r)));
    g.springs.position.y = (Math.abs(v) > 0.4 ? Math.sin(t * 23 + D.x) * 0.018 + Math.sin(t * 14.3) * 0.014 : 0) + (pump ? Math.sin(t * 61) * 0.011 : 0);
  };
  // ---------- people ----------
  const SKIN = [['#f4c09a', '#ee9c80'], ['#c98a5c', '#b8704a'], ['#8d5a3a', '#7c4630'], ['#f7d0b0', '#f0a58e'], ['#a87048', '#96583c']],
    HAIR = ['#6b3f22', '#2b1d18', '#d9a441', '#1f1715', '#a8502a', '#8a8580'],
    TOP_ = ['#ff6f61', '#4aa3e0', '#f2c230', '#7ac17a', '#b07fd0', '#ffffff'],
    LEG_ = ['#3c4f7a', '#6a4a3a', '#35525a', '#4a3f5e'];
  let born = 0;
  const rig = (name, over, k) => {
    const G = toy(name, over, k);
    Object.assign(G, { who: born, ph: born * 1.7, a: null });
    return G;
  };
  self.fireman = (coat, hat, k = 1.3) => {
    const s = SKIN[++born % 5],
      o = { skin: s[0], blush: s[1], hair: HAIR[born % 6] };
    if (coat && coat != '#e8b024') o.coat = coat;
    if (hat) o.hat = hat;
    const G = rig('fireman', o, k);
    for (const n of ['shovel', 'saw']) {
      const m = mesh(geo(n, n), mats_()[1]);
      m.position.set(...raw(n)[n].piv);
      m.visible = false;
      G.in.add(m);
      G.part[n] = m;
    }
    return G;
  };
  self.resident = (k = 1.3) => {
    const i = ++born,
      s = SKIN[i % 5],
      kind = ['man', 'woman', 'child'][i % 3];
    return rig(kind, { skin: s[0], blush: s[1], hair: HAIR[(i * 5) % 6], paint: TOP_[(i * 7) % 6], paint2: LEG_[(i * 3) % 4] }, kind == 'child' ? k * 0.74 : k);
  };
  // a pose is a list of angles; each person glides from one to the next
  const KEYS = ['l1', 'l2', 'a1', 'a2', 'z1', 'z2', 'hx', 'hy', 'lean', 'up', 'turn', 'tool', 'roll'];
  self.pose = (G, dt, st, t, sp = 0) => {
    const P = G.part,
      f = (G.ph += dt * (st == 'walk' ? 5.5 + sp * 1.5 : 1)),
      o = G.who * 1.3,
      q = { l1: 0, l2: 0, a1: 0, a2: 0, z1: 0, z2: 0, hx: 0, hy: 0, lean: 0, up: 0, turn: 0, tool: 0, roll: 0 },
      sin = Math.sin;
    let fast = 12,
      tool = P.tool ? 'tool' : '';
    if (st == 'walk') {
      const s = sin(f),
        k = Math.min(1, 0.45 + sp * 0.14);
      Object.assign(q, { l1: s * 0.95 * k, l2: -s * 0.95 * k, a1: -s * 0.9 * k, a2: P.tool ? 0.8 : s * 0.9 * k, z2: P.tool ? -0.25 : 0, lean: -0.1 - 0.12 * k, up: Math.abs(Math.cos(f)) * 0.17 * k, roll: Math.cos(f) * 0.05, hx: 0.08 });
      fast = 30;
    } else if (st == 'spray') {
      const j = sin(t * 47 + o) * 0.02 + sin(t * 29 + o * 2) * 0.02;
      Object.assign(q, { l1: 0.42, l2: -0.36, a1: 1.12 + j, a2: 0.92 + j, z1: 0.62, z2: -0.2, lean: -0.15 + j * 0.6, tool: 0.12 + j, turn: sin(t * 1.3 + o) * 0.07, hx: 0.05, up: -0.03 });
      fast = 20;
    } else if (st == 'dig') {
      const c = t * 7 + o,
        s = sin(c),
        d = Math.max(0, sin(c - 0.9));
      Object.assign(q, { l1: 0.35, l2: -0.35, a1: 0.95 + s * 0.45, a2: 0.75 + s * 0.45, z1: 0.5, z2: -0.3, lean: -0.3 - s * 0.16, tool: s * 0.55, turn: d * 0.3, up: -0.05 });
      tool = 'shovel';
      fast = 26;
    } else if (st == 'saw') {
      const j = sin(t * 71 + o) * 0.025;
      Object.assign(q, { l1: 0.3, l2: -0.35, a1: 1.05 + j, a2: 0.95 + j, z1: 0.5, z2: -0.3, lean: -0.24 + j, tool: sin(t * 2.1 + o) * 0.3 + j, up: -0.04 });
      tool = 'saw';
      fast = 24;
    } else if (st == 'cheer') {
      const s = sin(t * 9 + o),
        h = Math.abs(sin(t * 4.5 + o));
      Object.assign(q, { l1: h * 0.3, l2: -h * 0.3, a1: 2.75 + s * 0.3, a2: 2.75 - s * 0.3, z1: -0.25, z2: 0.25, hx: 0.18, up: h * 0.42, turn: sin(t * 2.2 + o) * 0.35, roll: s * 0.05 });
      tool = '';
      fast = 18;
    } else if (st == 'help') {
      const s = sin(t * 11 + o);
      Object.assign(q, { a1: 2.7 + s * 0.45, a2: 2.7 - s * 0.45, z1: -0.3, z2: 0.3, hx: 0.2, up: Math.abs(sin(t * 5 + o)) * 0.16, turn: sin(t * 1.7 + o) * 0.5 });
      fast = 18;
    } else if (st == 'hot') {
      // too close to the fire: an arm in front of the face, leaning away
      const s = sin(t * 14 + o) * 0.05;
      Object.assign(q, { l1: 0.25, l2: -0.3, a1: 1.9 + s, z1: 0.75, a2: 0.5, lean: 0.17 + s, hx: -0.3 });
    } else {
      // waiting: breathing, looking about, now and then a wave
      const w = P.tool ? 0 : Math.max(0, sin(t * 0.5 + o * 2) - 0.8) * 5;
      Object.assign(q, { a1: 0.1 + sin(t * 1.7 + o) * 0.05 + w * 2.6, a2: P.tool ? 0.85 : 0.1 - sin(t * 1.7 + o) * 0.05, z1: w ? -0.3 + sin(t * 10) * 0.3 * w : 0.05, z2: P.tool ? -0.25 : -0.05, hy: sin(t * 0.6 + o) * 0.55, hx: sin(t * 0.37 + o) * 0.08, up: sin(t * 1.7 + o) * 0.012, roll: sin(t * 0.45 + o) * 0.025 });
      fast = 7;
    }
    const a = (G.a ??= { ...q }),
      e = 1 - Math.exp(-dt * fast);
    for (const k of KEYS) a[k] += (q[k] - a[k]) * e;
    P.l1.rotation.x = a.l1;
    P.l2.rotation.x = a.l2;
    P.a1.rotation.set(a.a1, 0, a.z1);
    P.a2.rotation.set(a.a2, 0, a.z2);
    P.head.rotation.set(a.hx - a.lean * 0.7, a.hy, 0);
    G.in.rotation.set(a.lean, a.turn, a.roll);
    G.in.position.y = a.up;
    for (const n of ['tool', 'shovel', 'saw'])
      if (P[n]) {
        P[n].visible = n == tool;
        P[n].rotation.x = a.tool;
      }
  };
  // how fast someone is going, from where they were the last time
  self.pace = (G, x, z, dt) => {
    const v = G.at ? Math.hypot(x - G.at[0], z - G.at[1]) / Math.max(dt, 0.004) : 0;
    G.at = [x, z];
    return (G.sp = (G.sp || 0) * 0.8 + (v > 30 ? 0 : v) * 0.2);
  };
  // ---------- houses ----------
  // The walls and roofs come from the physics in pieces. Doors, windows, chimneys and trim are laid on them here,
  // and every point of them belongs to one piece: so they char, glow, and fall with it.
  const DOOR = ['#c8402c', '#2f6fb0', '#2f8f6a', '#e39a1c', '#7a4fa0', '#1f9a94'],
    V = new T.Vector3(),
    NV = new T.Vector3(),
    MX = new T.Matrix4(),
    Q_ = new T.Quaternion(),
    EU = new T.Euler(),
    S_ = new T.Vector3();
  const inPoly = (P, a, b) => {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > b != P[j][1] > b && a < ((P[j][0] - P[i][0]) * (b - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c;
    return c;
  };
  self.trimHouses = (pcs, pos, nor, ai, as, ac) => {
    L.b.forEach((b, bl) => {
      const mine = pcs.filter((p) => p.bl == bl);
      if (!mine.length) return;
      const t = b[0],
        h0 = (bl * 5 + L.seed) | 0,
        hash = (k) => (((h0 + 3) * (k * 37 + 11) * 7919) >>> 3) % 97,
        ext = (part, ax, f) => mine.filter((p) => p.part == part).reduce((a, p) => p.P.reduce((c, q) => f(c, q[ax] + p.C[ax]), a), f == Math.max ? -1e9 : 1e9),
        W = ext(0, 0, Math.max),
        D = ext(0, 2, Math.max),
        H = ext(0, 1, Math.max),
        top = ext(4, 1, Math.max),
        RX = ext(4, 0, Math.max),
        flat = t == 2,
        hip = t == 3,
        th = mine[0].th,
        wall = mine.find((p) => p.part == 0).col,
        roof = mine.find((p) => p.part == 4).col,
        ro = '#' + roof.clone().multiplyScalar(0.82).getHexString(),
        over = { paint: DOOR[hash(1) % 6], paint2: '#' + roof.getHexString() };
      const pick = (parts, x, y, z) => {
        let best = null,
          bd = 1e9;
        for (const p of mine) {
          if (!parts.includes(p.part)) continue;
          const [i, j] = p.part < 2 ? [0, 1] : p.part < 4 ? [2, 1] : [0, 2],
            at = [x, y, z],
            d = inPoly(p.P.map((q) => [q[i] + p.C[i], q[j] + p.C[j]]), at[i], at[j]) ? -1 : Math.hypot(x - p.C[0], y - p.C[1], z - p.C[2]);
          if (d < bd) ((bd = d), (best = p));
        }
        return best;
      };
      // puts one model on the house. parts: the walls or roofs it may hang on
      const put = (name, parts, x, y, z, ry = 0, o = {}) => {
        const p = o.on || pick(parts, x, y, z);
        if (!p) return;
        MX.compose(V.set(x, y, z), Q_.setFromEuler(EU.set(o.rx || 0, ry, 0, 'XYZ')), S_.set(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1));
        const q = Object.values(raw(name))[0],
          pal = paint(o.over || over),
          flip = (o.sx || 1) < 0,
          X = [],
          N = [];
        for (let i = 0; i < q.m.length; i++) {
          V.fromArray(q.p, i * 3).applyMatrix4(MX);
          NV.fromArray(q.d, i * 3).multiply(S_).applyQuaternion(Q_).normalize();
          X.push([V.x - p.C[0], V.y - p.C[1], V.z - p.C[2], V.x + V.z, V.y]);
          N.push([NV.x, NV.y, NV.z]);
        }
        for (let i = 0; i < q.ix.length; i += 3)
          for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
            const v = q.ix[i + k],
              c = pal[q.m[v]],
              s = 0.42 + 0.58 * q.sh[v];
            pos.push(X[v][0], X[v][1], X[v][2]);
            nor.push(...N[v]);
            ai.push(p.i);
            as.push(X[v][3], X[v][4], c[6] == 'glass' ? 1 : 0, c[6] == 'pane' ? 5 : 4);
            ac.push(c[0] * s, c[1] * s, c[2] * s);
          }
      };
      const e = th + 0.01,
        // part, where along it, how high -> place and turn
        on = (part, u, y, name, o) => put(name, [part], part < 2 ? u : part == 2 ? W + e : -W - e, y, part == 0 ? D + e : part == 1 ? -D - e : u, [Math.PI, 0, -Math.PI / 2, Math.PI / 2][part], o);
      // doors
      const small = H < 2.6;
      let door = flat ? 2 : hip || t == 1 ? 3 : t == 4 ? 4 : t == 5 && !b.boat ? 4 : b.boat ? 0 : hash(2) % 2;
      on(0, 0, 0, 'door' + door, door == 4 ? { s: t == 5 ? 0.66 : 1.12 } : door == 2 ? { sx: Math.min(1.12, (W * 2 - 0.9) / 5.7) } : small ? { s: 0.84 } : {});
      // windows, on a grid
      for (let part = 0; part < 4; part++) {
        const half = part < 2 ? W : D,
          n = Math.floor((half - 0.8) / 2.35);
        for (let f = 0; f < 3; f++) {
          const y = (small ? 1.32 : 1.55) + f * 2.75,
            s = small ? 0.8 : 1;
          if (y + 0.72 * s > H + 0.02) break;
          for (let k = -n; k <= n; k++) {
            if (part == 0 && !f && (!k || flat || (t == 4 && Math.abs(k * 2.35) < 2.2) || (door == 1 && Math.abs(k * 2.35) < 1.2))) continue;
            if (part == 1 && t == 4 && !k) continue;
            on(part, k * 2.35, y, t == 1 || hip ? 'win3' : part ? 'win2' : t == 4 ? 'win2' : hash(3) % 2 ? 'win1' : 'win0', { s });
            if (hip && f && part < 2 && k && f < 3) on(part, k * 2.35, y - 0.78, 'balcony', { sx: 0.72 });
          }
        }
        // a small one under the roof, at the ends
        if (part > 1 && top - H > 1.5 && !flat && !hip) on(part, 0, H + 0.62, 'win2', { s: 0.72 });
      }
      if (flat) {
        // the edge of a flat roof, and what stands on it
        for (const part of [0, 1, 2, 3]) {
          const len = (part < 2 ? W : D) * 2 + 0.3,
            m = Math.round(len / 1.1);
          for (let k = 0; k < m; k++) {
            const u = -len / 2 + ((k + 0.5) * len) / m;
            put('cornice', [4], part < 2 ? u : part == 2 ? W + e : -W - e, H + 0.14, part == 0 ? D + e : part == 1 ? -D - e : u, [Math.PI, 0, -Math.PI / 2, Math.PI / 2][part], { sx: len / m, sy: 0.9, over: b.boat ? { stone: '#fbf6ea' } : { stone: over.paint } });
          }
        }
        put('roof0', [4], W * 0.45, H + 0.16, -D * 0.4, 0, { s: 0.95 });
        put('roof1', [4], -W * 0.45, H + 0.16, -D * 0.05, 0, { s: 1.05 });
        if (b.boat) put('roof1', [4], W * 0.3, H + 0.16, D * 0.5);
        else put('roof1', [4], W * 0.4, H + 0.16, D * 0.35, 0, { s: 0.8 });
        return;
      }
      if (hip) {
        for (const part of [0, 1, 2, 3]) {
          const m = Math.round(W * 2 + 0.6);
          for (let k = 0; k < m; k++) {
            const u = -W - 0.3 + ((k + 0.5) * (W * 2 + 0.6)) / m;
            on(part, u, H - 0.16, 'cornice', { sy: 0.72, over: { stone: '#efe6d2' } });
          }
        }
        put('chimney', [4, 5, 6, 7], W * 0.42, H + 1.9, -D * 0.4);
        return;
      }
      // ---- sloping roofs: the board and gutter along the eaves, boards up the ends, a ridge, a chimney ----
      const sl = Math.atan2(top - H, D),
        len = Math.hypot(top - H, D),
        roofY = (z) => top - ((top - H) * Math.abs(z)) / D + 0.1;
      const ne = Math.round(RX * 2),
        nv = Math.max(2, Math.round(len / 1.1)),
        nr = Math.round((RX * 2) / 0.9);
      for (const s of [1, -1]) {
        const part = s > 0 ? 4 : 5;
        for (let k = 0; k < ne; k++) put('eave', [part], -RX + ((k + 0.5) * RX * 2) / ne, H + 0.02, s * (D + 0.14), s > 0 ? Math.PI : 0, { sx: (RX * 2) / ne });
        for (const x of [-1, 1])
          for (let k = 0; k < nv; k++) {
            const g = (k + 0.5) / nv;
            put('verge', [part], x * (RX + 0.03), top - (top - H) * g, s * D * g, 0, { rx: s * sl, sx: x, sy: 1, sz: len / nv + 0.02 });
          }
      }
      for (let k = 0; k < nr; k++) put('ridge', [4, 5], -RX + ((k + 0.5) * RX * 2) / nr, top + 0.13, 0.01 * (k % 2 ? 1 : -1), 0, { sx: (RX * 2) / nr / 0.9, over: { paint: ro } });
      if (t == 4) put('cupola', [4, 5], 0, top + 0.1, 0.02, 0, { s: 0.95, over: { paint: '#' + roof.getHexString() } });
      else if (t != 5 && !b.boat) {
        const side = hash(4) % 2 ? 1 : -1;
        put('chimney', [5], side * W * 0.52, roofY(-D * 0.32), -D * 0.32, 0, { s: t == 1 ? 1.1 : 0.95 });
        if (hash(5) % 3) put('dormer', [4], -side * W * 0.34, roofY(D * 0.62), D * 0.62, Math.PI, { s: 0.92, over: { paint: '#' + roof.getHexString(), paint2: '#' + wall.getHexString() } });
      }
    });
  };
  // ---------- boats ----------
  self.hullModel = (b, i) => {
    const c = ['#c8392b', '#2f6fb0', '#2c8a6b', '#e0a020', '#7a4fa0', '#d86a34'][(i * 5 + L.seed) % 6],
      G = toy({ 6: 'fishing', 7: 'houseboat', 8: 'ferry' }[b.boat], { paint: c });
    if (b.boat == 8)
      for (const x of [-1, 1]) {
        const q = carModel(x < 0 ? '#e0ab3a' : '#3f7fae', x < 0 ? 0 : 1);
        q.position.set(x * 1.45, 0.66, -5.1);
        q.scale.setScalar(0.78);
        G.add(q);
      }
    return G;
  };
  // ---------- the finished picture: drawn into a buffer, then soft corner shadows, glow and clean bright colours ----------
  let rt, sh_, b1, b2, b3, b4, face, flatCam, mA, mB, mU, mC, mC2;
  const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const init = () => {
    const H = T.HalfFloatType,
      o = { type: H, depthBuffer: false };
    rt = new T.WebGLRenderTarget(4, 4, { type: H, samples: 4 });
    rt.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    sh_ = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
    [b1, b2, b3, b4] = [0, 0, 0, 0].map(() => new T.WebGLRenderTarget(4, 4, o));
    const M = (u, f, defines) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, defines: defines || {} });
    mB = M(
      { t: { value: null }, k: { value: 1 } },
      'uniform sampler2D t;uniform float k;varying vec2 v;void main(){vec3 c=min(texture2D(t,v).rgb,vec3(6.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(k,k+.8,l),1.);}',
    );
    mU = M(
      { t: { value: null }, d: { value: new T.Vector2() } },
      'uniform sampler2D t;uniform vec2 d;varying vec2 v;void main(){vec3 s=texture2D(t,v).rgb*.196;s+=(texture2D(t,v+d*1.41).rgb+texture2D(t,v-d*1.41).rgb)*.297;s+=(texture2D(t,v+d*3.29).rgb+texture2D(t,v-d*3.29).rgb)*.094;gl_FragColor=vec4(s,1.);}',
    );
    mA = M(
      { z: { value: null }, px: { value: new T.Vector2() }, m: { value: 1 }, ao: { value: 1 } },
      `uniform sampler2D z;uniform vec2 px;uniform float m,ao;varying vec2 v;float D(vec2 p){float d=texture2D(z,p).r;return 20.*900./(900.-d*880.);}
void main(){float d=D(v),o=0.,r0=fract(52.98*fract(dot(floor(mod(gl_FragCoord.xy,4.)),vec2(.06711,.00584))))*3.14;
 for(int i=0;i<8;i++){float q=(float(i)+.5)/8.;float an=r0+float(i)*2.4;vec2 e=vec2(cos(an),sin(an))*px*m*mix(.35,2.2,q);float x=d-.5*(D(v+e)+D(v-e));o+=clamp(x*1.1-.06,0.,1.)*(1.-smoothstep(3.,7.,x));}
 gl_FragColor=vec4(o*ao/8.,0.,0.,1.);}`,
    );
    const u = { t: { value: null }, s: { value: null }, a: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, gain: { value: 1 } },
      f = `uniform sampler2D t,s,a,b;uniform vec2 px;uniform float gain;varying vec2 v;
vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
vec3 soft(vec3 c){return mix(c,.7+.3*(1.-exp(-(c-.7)/.5)),step(.7,c));}
float Lu(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){vec3 c=texture2D(t,v).rgb;c*=mix(gain,1.,smoothstep(.10,.50,Lu(c)));float o=0.;
#ifdef AO
 vec2 e=px*2.;o=.25*(texture2D(s,v+e*vec2(-1.,-1.)).r+texture2D(s,v+e*vec2(1.,-1.)).r+texture2D(s,v+e*vec2(-1.,1.)).r+texture2D(s,v+e*vec2(1.,1.)).r);
#endif
 c*=mix(vec3(1.),vec3(.38,.34,.46),min(1.,o*1.7));
 c+=(texture2D(a,v).rgb*.55+texture2D(b,v).rgb*.75)*.45;
 c=enc(soft(c));float yg=smoothstep(.02,.20,min(c.r,c.g)-c.b)*smoothstep(-.10,.06,c.g-c.r);c=mix(c,vec3(c.r*.78,c.g*1.08,c.b*1.02+.02),yg);
 float l=Lu(c);c=mix(vec3(l),c,1.24);c=clamp(c*1.09+.02,0.,1.);c=mix(c,c*c*(3.-2.*c),.30);
 c*=1.-.10*smoothstep(.36,.62,abs(v.y-.5));gl_FragColor=vec4(c,1.);}`;
    mC = M(u, f, { AO: 1 });
    mC2 = M(u, f, {});
    face = new T.Mesh(new T.PlaneGeometry(2, 2), mB);
    face.frustumCulled = false;
    flatCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  };
  let corners = true; // the soft corner shadows are the first thing to go on a slow device
  self.picture = (sc, c) => {
    if (!rt) init();
    const w = R.domElement.width,
      h = R.domElement.height;
    if (rt.width != w || rt.height != h) {
      rt.setSize(w, h);
      sh_.setSize(w >> 1, h >> 1);
      for (const b of [b1, b2]) b.setSize(w >> 2, h >> 2);
      for (const b of [b3, b4]) b.setSize(w >> 4, h >> 4);
    }
    const sh = R.shadowMap.autoUpdate;
    R.setRenderTarget(rt);
    R.render(sc, c);
    R.shadowMap.autoUpdate = false;
    const P = (m, to) => {
        face.material = m;
        R.setRenderTarget(to);
        R.render(face, flatCam);
      },
      bright = (from, k, to) => {
        mB.uniforms.t.value = from;
        mB.uniforms.k.value = k;
        P(mB, to);
      },
      blur = (x, y) => {
        for (let i = 0; i < 2; i++) {
          mU.uniforms.t.value = x.texture;
          mU.uniforms.d.value.set(1 / x.width, 0);
          P(mU, y);
          mU.uniforms.t.value = y.texture;
          mU.uniforms.d.value.set(0, 1 / x.height);
          P(mU, x);
        }
      };
    bright(rt.texture, 1.1, b1);
    blur(b1, b2);
    bright(b1.texture, -1, b3);
    blur(b3, b4);
    const U = mC.uniforms,
      far = sc == scene ? c.position.distanceTo(V.set(view.tx, 0, view.tz)) : c.position.length();
    U.t.value = rt.texture;
    U.a.value = b1.texture;
    U.b.value = b3.texture;
    U.px.value.set(1 / w, 1 / h);
    const A = mA.uniforms;
    A.px.value.set(1 / w, 1 / h);
    A.z.value = rt.depthTexture;
    A.m.value = h / (2 * Math.tan((c.fov * Math.PI) / 360)) / Math.max(20, far);
    A.ao.value = sc == scene ? 1 : 0.35;
    U.s.value = sh_.texture;
    if (corners) P(mA, sh_);
    U.gain.value = sc == scene && L && L.night ? 2.1 : 1;
    P(corners ? mC : mC2, null);
    R.shadowMap.autoUpdate = sh;
  };
  // one step less work; false when there is nothing left to drop here
  self.pictureLess = () => corners && !(corners = false);
})();
