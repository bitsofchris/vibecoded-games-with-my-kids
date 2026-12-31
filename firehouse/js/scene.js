'use strict';
// ---------- three.js scene ----------
let R,
  scene,
  base,
  cam,
  sun,
  hemi,
  mats = {},
  bedT,
  wetT,
  fireT,
  glowT,
  pieceT,
  burnT,
  terrain,
  water,
  town,
  flames,
  smoke,
  spray,
  sparks,
  marks,
  arrow,
  L = null,
  skyD,
  skyN,
  skyS,
  runoff,
  noise,
  tufts,
  bushes,
  trees = [],
  dyn = [],
  truck,
  crewG,
  shelterG,
  dozerG,
  heliG,
  planeG,
  reachRing,
  heatRing,
  dropRing,
  goalRing,
  edge;
const SUN = new T3.Vector3(-0.6, 0.62, 0.46).normalize(),
  W_ = { value: new T3.Vector3(0, 0, 1) },
  T_ = { value: 0 },
  G_ = { value: new T3.Vector2(1, 0) },
  LENS_ = { value: 0 }; // 1 while the zoom bubble is being drawn: wet and dry are shown more strongly there
// wind for anything that grows: gusts roll across the map as waves, and everything leans the way they blow
const BLOW =
    'uniform vec3 uW;uniform vec2 uGu;uniform float uLens;float gustAt(vec2 p){float w=dot(p,uW.xz),c=p.x*uW.z-p.y*uW.x;float a=.5+.5*sin(w*.21-uGu.y+sin(c*.17+uTime*.35)*1.5);return a*a*(.35+.65*uGu.x);}vec3 lean(mat4 m,vec2 d){vec3 v=vec3(d.x,0.,d.y);return vec3(dot(m[0].xyz,v)/dot(m[0].xyz,m[0].xyz),0.,dot(m[2].xyz,v)/dot(m[2].xyz,m[2].xyz));}\n',
  blow = (s) => {
    s.uniforms.uW = W_;
    s.uniforms.uGu = G_;
    s.uniforms.uLens = LENS_;
  };
// wet things: darker and bluer the more water they hold, and once soaked they shine and glint
const WET =
  'vec3 wetten(vec3 g,float w,float gl,float ln){float s=smoothstep(.50,.92,w),l=dot(g,vec3(.35,.5,.15)),e=smoothstep(.10,.26,w)*(1.-smoothstep(.30,.52,w));vec3 damp=g*vec3(.42,.60,.78);vec3 soak=vec3(.012,.075,.21)+l*vec3(.10,.42,.95);vec3 c=mix(g,damp,smoothstep(.03,.40,w)*.9);c=mix(c,soak,s*(.74+.16*ln));return c+vec3(.10,.26,.42)*e*(.35+.4*ln)+vec3(.55,.85,1.15)*gl*s*(.75+.35*ln);}\n';
function noiseTex() {
  const N = 256,
    o = new Uint8Array(N * N * 4),
    r = rng(5),
    oct = (f) => {
      const g = Float32Array.from({ length: f * f }, r),
        k = f / N;
      return (x, y) => {
        x *= k;
        y *= k;
        let a = x | 0,
          b = y | 0,
          u = x - a,
          v = y - b;
        u = u * u * (3 - 2 * u);
        v = v * v * (3 - 2 * v);
        const A = (a + 1) % f,
          Bq = (b + 1) % f;
        return (g[b * f + a] * (1 - u) + g[b * f + A] * u) * (1 - v) + (g[Bq * f + a] * (1 - u) + g[Bq * f + A] * u) * v;
      };
    },
    a = oct(12),
    b = oct(27),
    c = oct(58),
    d = oct(120),
    e = oct(34),
    k = (x, m) => Math.max(0, Math.min(255, ((x - 0.5) * m + 0.5) * 255));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      o[i] = k(a(x, y) * 0.6 + b(x, y) * 0.4, 1.6);
      o[i + 1] = k(c(x, y) * 0.6 + d(x, y) * 0.4, 1.6);
      o[i + 2] = k(e(x, y) * 0.6 + c(y, x) * 0.4, 1.6);
      o[i + 3] = 255;
    }
  const t = new T3.DataTexture(o, N, N, T3.RGBAFormat);
  t.wrapS = t.wrapT = T3.RepeatWrapping;
  t.magFilter = T3.LinearFilter;
  t.minFilter = T3.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
const halfTex = (w = NX, h = NZ) => {
  const t = new T3.DataTexture(new Uint16Array(w * h * 4), w, h, T3.RGBAFormat, T3.HalfFloatType);
  t.magFilter = t.minFilter = T3.LinearFilter;
  t.needsUpdate = true;
  return t;
};
function gridGeo() {
  const g = new T3.BufferGeometry(),
    p = new Float32Array(NX * NZ * 3),
    ix = new Uint32Array((NX - 1) * (NZ - 1) * 6);
  let k = 0;
  for (let z = 0; z < NZ; z++)
    for (let x = 0; x < NX; x++) {
      p[k++] = (x + 0.5) / 3;
      p[k++] = 0;
      p[k++] = (z + 0.5) / 3;
    }
  k = 0;
  for (let z = 0; z < NZ - 1; z++)
    for (let x = 0; x < NX - 1; x++) {
      const a = z * NX + x;
      ix[k++] = a;
      ix[k++] = a + NX;
      ix[k++] = a + 1;
      ix[k++] = a + 1;
      ix[k++] = a + NX;
      ix[k++] = a + NX + 1;
    }
  g.setAttribute('position', new T3.BufferAttribute(p, 3));
  g.setAttribute('normal', new T3.BufferAttribute(new Float32Array(NX * NZ * 3).fill(1), 3));
  g.setIndex(new T3.BufferAttribute(ix, 1));
  g.boundingSphere = new T3.Sphere(new T3.Vector3(30, 2, 48), 70);
  return g;
}
const BED = `uniform sampler2D uBed;float bedY(vec2 p){return texture2D(uBed,p/vec2(60.,96.)).r;}`;
// firelight: every lit surface reads the same map of how much fire is near it
const GLOW =
  'uniform sampler2D uGlow;uniform float uTime;vec3 fireLight(vec3 p,vec3 n){float g=texture2D(uGlow,p.xz/vec2(60.,96.)).r;g*=.86+.14*sin(uTime*11.+p.x*.7)*sin(uTime*7.3+p.z*.5);return vec3(1.,.36,.075)*g*1.5*exp(-max(p.y-4.,0.)*.07);}\n';
const lit = (s) => {
  s.uniforms.uGlow = { value: glowT };
  s.uniforms.uTime = T_;
};
const shaderKey = (f) => f.toString() + (L ? [!!L.night, L.pier && L.pier[1]] : '');
function lamGlow(o, ex) {
  const m = new T3.MeshLambertMaterial(o);
  m.onBeforeCompile = (s) => {
    lit(s);
    s.vertexShader =
      'varying vec3 vWp;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWp=(modelMatrix*wq).xyz;',
      );
    s.fragmentShader =
      'varying vec3 vWp;\n' +
      GLOW +
      s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*fireLight(vWp,vec3(0.));');
    ex && ex(s);
  };
  // without this, three.js takes the shader of one of these for another
  if (ex) m.customProgramCacheKey = () => shaderKey(ex);
  return m;
}
function skirt() {
  const p = [],
    s = [],
    ix = [];
  const side = (n, f) => {
    const b = p.length / 3;
    for (let i = 0; i <= n; i++) {
      const [x, z] = f(i / n);
      p.push(x, 0, z, x, 0, z);
      s.push(1, 0);
      if (i < n) {
        const a = b + i * 2;
        ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
  };
  const e = 0.17;
  side(180, (t) => [e + t * (60 - 2 * e), 96 - e]);
  side(280, (t) => [60 - e, 96 - e - t * (96 - 2 * e)]);
  side(280, (t) => [e, e + t * (96 - 2 * e)]);
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(p, 3));
  g.setAttribute('aTop', new T3.Float32BufferAttribute(s, 1));
  g.setIndex(ix);
  g.boundingSphere = new T3.Sphere(new T3.Vector3(30, 2, 48), 70);
  return new T3.Mesh(
    g,
    new T3.ShaderMaterial({
      uniforms: { uBed: { value: bedT } },
      side: T3.DoubleSide,
      vertexShader:
        BED +
        `attribute float aTop;varying vec3 v;varying float h;void main(){vec3 p=position;float y=bedY(p.xz);h=y;p.y=mix(-3.2,y,aTop);v=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 v;varying float h;float H(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}void main(){float d=h-v.y;vec3 c=mix(vec3(.40,.25,.16),vec3(.22,.13,.10),smoothstep(0.,4.,d));vec2 q=vec2(v.x+v.z,v.y)*1.3;vec2 i=floor(q),f=fract(q)-.5;float r=H(i);if(r>.62&&length(f*vec2(1.,1.4)-(vec2(H(i+3.),H(i+7.))-.5)*.4)<.16+.16*H(i+1.))c=mix(vec3(.50,.41,.33),vec3(.34,.27,.22),H(i+5.));if(d<.3)c=vec3(.50,.42,.20);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
}
// the ground, painted from what is really growing in each spot
function paint(L) {
  const k = 22,
    v = document.createElement('canvas');
  v.width = WX * k;
  v.height = WZ * k;
  const c = v.getContext('2d'),
    r = rng(L.seed * 31 + 3),
    m = U8(E.fuelMap(), 90 * 144),
    s = document.createElement('canvas');
  s.width = 90;
  s.height = 144;
  const sc = s.getContext('2d'),
    im = sc.createImageData(90, 144),
    COL = [
      [146, 120, 88],
      [112, 158, 70],
      [212, 180, 98],
      [104, 112, 58],
      [128, 104, 70],
      [162, 160, 84],
      [60, 130, 150],
      [150, 130, 70],
    ];
  const at_ = placeOf(L);
  if (L.city) COL[0] = [158, 150, 142];
  if (at_ == 'harbour') (COL[0] = [168, 160, 148]), (COL[5] = [38, 32, 44]);
  if (at_ == 'forest') (COL[1] = [92, 128, 60]), (COL[2] = [150, 146, 78]), (COL[3] = [78, 94, 48]), (COL[4] = [84, 74, 48]), (COL[5] = [104, 124, 62]);
  if (at_ == 'town') (COL[1] = [104, 164, 72]), (COL[5] = [138, 160, 82]);
  for (let i = 0; i < 90 * 144; i++) {
    const q = COL[m[i]],
      j = 0.93 + r() * 0.14;
    for (let e = 0; e < 3; e++) im.data[i * 4 + e] = q[e] * j;
    im.data[i * 4 + 3] = 255;
  }
  sc.putImageData(im, 0, 0);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(s, 0, 0, v.width, v.height);
  c.scale(k, k);
  for (let i = 0; i < 9000; i++) {
    const x = r() * WX,
      z = r() * WZ,
      t = m[Math.min(143, (z * 1.5) | 0) * 90 + Math.min(89, (x * 1.5) | 0)];
    if (!t) continue;
    c.strokeStyle = [
      '',
      'rgba(70,120,40,.30)',
      r() < 0.5 ? 'rgba(240,214,140,.42)' : 'rgba(150,116,50,.36)',
      'rgba(58,70,32,.36)',
      'rgba(84,60,36,.38)',
      r() < 0.5 ? 'rgba(206,196,120,.36)' : 'rgba(110,118,52,.34)',
      '',
    ][t];
    c.lineWidth = 0.07;
    c.beginPath();
    c.moveTo(x, z);
    c.lineTo(x + (r() - 0.5) * 0.35, z - 0.25 - r() * 0.35);
    c.stroke();
  }
  {
    const [X0, Z0, X1, Z1] = L.area;
    if (L.water) {
      // the pier: planks, worn in the middle, and the quay at the bottom
      for (let z = L.pier[1]; z < WZ; z += 0.62) {
        c.fillStyle = ['#a98a62', '#b3946b', '#9f8059', '#ad8e66'][(r() * 4) | 0];
        c.fillRect(25.4, z, 9.2, 0.56);
      }
      c.fillStyle = 'rgba(90,60,30,.35)';
      c.fillRect(25.4, L.pier[1], 0.3, WZ);
      c.fillRect(34.3, L.pier[1], 0.3, WZ);
      for (const g of L.gasAt) {
        c.fillStyle = '#ffd34f';
        c.fillRect(g[0] - 1.35, g[1] - 1.5, 2.7, 3);
        c.fillStyle = '#6d6662';
        c.fillRect(g[0] - 1.15, g[1] - 1.3, 2.3, 2.6);
      }
    } else if (L.city) {
      // paving stones
      c.fillStyle = 'rgba(90,80,75,.16)';
      for (let z = 0; z < WZ; z += 1.5) c.fillRect(0, z, WX, 0.08);
      for (let x = 0; x < WX; x += 1.5) c.fillRect(x, 0, 0.08, WZ);
    } else {
      c.save();
      c.beginPath();
      c.rect(0, 0, WX, WZ);
      c.rect(X0, Z0, X1 - X0, Z1 - Z0);
      c.clip('evenodd');
      if (at_ == 'forest') {
        c.fillStyle = '#3d5a34';
        c.fillRect(0, 0, WX, WZ);
      } else if (at_ == 'town') {
        c.fillStyle = '#6f9a4a';
        c.fillRect(0, 0, WX, WZ);
      } else
        // a patchwork of fields
        for (let z = -3; z < WZ; z += 13)
          for (let x = -4 + ((z * 7) % 5); x < WX; x += 15) {
            c.fillStyle = ['#7fa04a', '#c9a653', '#94ad55', '#a98fc4', '#b9b862', '#6c9447'][(r() * 6) | 0];
            c.fillRect(x, z, 14.6, 12.6);
          }
      for (let x = 0.6; x < WX && at_ == 'farm'; x += 1.25) {
        c.fillStyle = 'rgba(48,76,30,.28)';
        c.fillRect(x, 0, 0.62, WZ);
      }
      c.restore();
    }
  }
  c.lineCap = c.lineJoin = 'round';
  const line = (p, w, s) => {
    c.strokeStyle = s;
    c.lineWidth = w;
    c.beginPath();
    p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
    c.stroke();
  };
  if (L.wild)
    for (const h of L.hyd) {
      c.fillStyle = '#8a7a55';
      c.beginPath();
      c.ellipse(h[0], h[1], 3.1, 2.7, 0.3, 0, 7);
      c.fill();
      c.fillStyle = '#2f6f93';
      c.beginPath();
      c.ellipse(h[0], h[1], 2.6, 2.2, 0.3, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(190,230,245,.35)';
      c.beginPath();
      c.ellipse(h[0] - 0.6, h[1] - 0.6, 1.2, 0.5, 0.3, 0, 7);
      c.fill();
    }
  else if (!L.water) {
    if (L.cross) {
      const q = [[0, L.cross], [WX, L.cross]];
      line(q, 8, '#c9c2b6');
      line(q, 5.6, '#5b5552');
      c.setLineDash([1.3, 1.5]);
      line(q, 0.16, '#f0d98a');
      c.setLineDash([]);
    }
    if (L.park) {
      const [a, b, x, z] = L.park;
      c.strokeStyle = '#d8cdb8';
      c.lineWidth = 0.9;
      c.strokeRect(a, b, x - a, z - b);
      c.beginPath();
      c.arc((a + x) / 2, (b + z) / 2, 2.9, 0, 7);
      c.fillStyle = '#d8cdb8';
      c.fill();
    }
    for (const z of L.lanes || []) line([[L.area[0] + 2, z], [L.area[2] - 2, z]], 1.9, '#a8977a');
    line(L.road, L.city ? 8.6 : 4.1, L.city ? '#c9c2b6' : '#9c8a68');
    line(L.road, L.city ? 6.2 : 3.3, '#5b5552');
    c.setLineDash([1.3, 1.5]);
    line(L.road, 0.16, '#f0d98a');
    c.setLineDash([]);
    if (L.cross) {
      c.fillStyle = '#5b5552';
      c.fillRect(27, L.cross - 2.8, 6, 5.6);
      c.fillStyle = '#efe9dc';
      for (let i = 0; i < 6; i++) {
        for (const s of [-1, 1]) {
          c.fillRect(27.15 + i, L.cross + s * 4 - 0.7, 0.55, 1.4);
          c.fillRect(30 + s * 4.3 - 0.7, L.cross - 2.7 + i * 0.95, 1.4, 0.52);
        }
      }
    }
  }
  for (const b of L.water ? [] : L.b) {
    const z = b[2] + b[4] / 2;
    if (!L.wild && !L.city)
      line(
        [
          [b[1], z],
          [b[1], z + 1.4],
          [L.rx(z + 1.4), z + 1.4],
        ],
        1.35,
        '#b8a27a',
      );
    c.save();
    c.translate(b[1], b[2]);
    c.rotate(-b[5]);
    c.fillStyle = '#8f7c5e';
    c.fillRect(-b[3] / 2 - 0.5, -b[4] / 2 - 0.5, b[3] + 1, b[4] + 1);
    for (let i = 0; i < (L.city ? 0 : 10); i++) {
      c.fillStyle = ['#ff7f6b', '#ffd34f', '#fff', '#d98be0'][i % 4];
      c.beginPath();
      c.arc((r() < 0.5 ? -1 : 1) * (b[3] / 2 + 1 + r() * 0.5), (r() - 0.5) * b[4], 0.15, 0, 7);
      c.fill();
    }
    c.restore();
  }
  const t = new T3.CanvasTexture(v);
  t.colorSpace = T3.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 8;
  return t;
}
// plans: a see-through layer over the ground showing exactly what each order will cover
const PW = 360,
  PH = 576;
let planC = null,
  planT = null;
function planTex() {
  const v = document.createElement('canvas');
  v.width = PW;
  v.height = PH;
  planC = v.getContext('2d');
  planC.lineCap = planC.lineJoin = 'round';
  planT = new T3.CanvasTexture(v);
  planT.flipY = false;
  planT.colorSpace = T3.SRGBColorSpace;
  planT.generateMipmaps = false;
  planT.minFilter = T3.LinearFilter;
  return planT;
}
const loadImg = (u) =>
  new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = u;
  });
const dataTex = (img, mip) => {
  const t = new T3.Texture(img);
  t.colorSpace = T3.NoColorSpace;
  t.flipY = false;
  t.generateMipmaps = mip;
  t.minFilter = mip ? T3.LinearMipmapLinearFilter : T3.LinearFilter;
  t.magFilter = T3.LinearFilter;
  t.needsUpdate = true;
  return t;
};
function setup(flameImg, smokeImg) {
  R = new T3.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true;
  R.shadowMap.type = T3.PCFSoftShadowMap;
  scene = new T3.Scene();
  const sky = (...k) => {
    const v = document.createElement('canvas');
    v.width = 2;
    v.height = 256;
    const c = v.getContext('2d'),
      g = c.createLinearGradient(0, 0, 0, 256);
    k.forEach((q, i) => g.addColorStop(i / (k.length - 1), q));
    c.fillStyle = g;
    c.fillRect(0, 0, 2, 256);
    const t = new T3.CanvasTexture(v);
    t.colorSpace = T3.SRGBColorSpace;
    return t;
  };
  skyD = sky('#7b8fae', '#d9a878', '#8a5548');
  skyN = sky('#171329', '#3b2440', '#6a3338');
  skyS = sky('#6fb4e0', '#bfe0ee', '#2b86a8');
  scene.background = skyD;
  cam = new T3.PerspectiveCamera(18, 1, 20, 900);
  hemi = new T3.HemisphereLight('#d9e2ff', '#8a7350', 1.15);
  scene.add(hemi);
  sun = new T3.DirectionalLight('#ffd9a4', 2.6);
  sun.position.set(30, 0, 48).addScaledVector(SUN, 90);
  sun.target.position.set(30, 0, 48);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -54, right: 54, top: 52, bottom: -52, near: 20, far: 175 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.12;
  scene.add(sun, sun.target);
  bedT = halfTex();
  wetT = halfTex();
  fireT = halfTex(90, 144);
  glowT = halfTex(45, 72);
  const nt = (mats.noise = noise = noiseTex()),
    geo = gridGeo();
  // ground
  mats.landMap = { value: null };
  mats.plan = { value: planTex() };
  mats.land = new T3.MeshLambertMaterial({ color: '#fff' });
  mats.land.onBeforeCompile = (s) => {
    lit(s);
    blow(s);
    Object.assign(s.uniforms, {
      uBed: { value: bedT },
      uWet: { value: wetT },
      uFire: { value: fireT },
      uPlan: mats.plan,
      uMap: mats.landMap,
      uN: { value: nt },
    });
    s.vertexShader =
      BED +
      'varying vec2 vP;varying float vY;\n' +
      s.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          'vec2 P=position.xz;float e=.34;vec3 objectNormal=normalize(vec3(bedY(P-vec2(e,0.))-bedY(P+vec2(e,0.)),2.*e,bedY(P-vec2(0.,e))-bedY(P+vec2(0.,e))));',
        )
        .replace('#include <begin_vertex>', 'vY=bedY(position.xz);vec3 transformed=vec3(position.x,vY,position.z);vP=position.xz;');
    s.fragmentShader =
      'uniform sampler2D uBed,uWet,uMap,uN,uFire,uPlan;varying vec2 vP;varying float vY;vec3 emb=vec3(0.);\n' +
      GLOW +
      BLOW +
      WET +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `vec2 uv=vP/vec2(60.,96.);vec4 b=texture2D(uBed,uv);vec3 g=texture2D(uMap,uv).rgb;vec3 n=texture2D(uN,vP*.23).rgb,n2=texture2D(uN,vP*.71).rgb;g*=.86+.28*n.r;
   float cut=smoothstep(.03,.11,abs(b.g)+(n2.g-.5)*.05);vec3 soil=mix(vec3(.20,.105,.055),vec3(.36,.21,.115),n2.b);g=mix(g,soil,cut);
   vec4 f=texture2D(uFire,uv+(n.rg-.5)*.012);float ch=smoothstep(.18,.55,f.g+(n2.r-.5)*.35)*(1.-cut);vec3 coal=mix(vec3(.016,.014,.014),vec3(.075,.066,.062),n2.g);coal=mix(coal,vec3(.34,.32,.30),smoothstep(.70,.95,n2.b)*.55);g=mix(g,coal,ch);
   float hot=clamp(f.r*1.6,0.,1.);float speck=smoothstep(.60,.86,n2.b*.6+n.g*.4+.10*sin(uTime*2.+n.r*20.));emb=vec3(1.9,.42,.05)*(hot*(.25+1.2*speck)+ch*(1.-smoothstep(.75,1.,f.g))*speck*.5);
   float mw=clamp(-f.a*1.35,0.,1.)*(1.-cut)*(1.-ch);g=mix(g,vec3(.46,.37,.17)*(.8+.4*n2.r),mw*.62);g=mix(g,g*vec3(1.6,.30,.24)+vec3(.22,.02,.01),clamp(f.a,0.,1.)*.75);float grassy=smoothstep(.10,.24,max(g.r,g.g)-g.b)*(1.-cut)*(1.-ch);g*=1.+grassy*(gustAt(vP+(n.rg-.5)*5.)-.28)*.62;float wet=max(smoothstep(-.32,-.03,texture2D(uWet,uv).r-b.r),clamp(f.b+(n2.r-.5)*.25*step(.03,f.b),0.,1.));float gl=smoothstep(.70,.80,n2.g*.62+n.b*.30+.13*sin(uTime*1.7+n2.r*25.+vP.x*.6));g=wetten(g,wet,gl,uLens);g=mix(g,g*vec3(1.12,1.02,.86)+vec3(.03,.015,0.),uLens*(1.-wet)*(1.-ch)*.6);vec4 pl=texture2D(uPlan,uv);g=mix(g,pl.rgb,pl.a*.8);emb+=pl.rgb*pl.a*.16;diffuseColor.rgb*=g;`,
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=emb+diffuseColor.rgb*fireLight(vec3(vP.x,vY,vP.y),vec3(0.))*1.25;');
  };
  terrain = new T3.Mesh(geo, mats.land);
  terrain.receiveShadow = true;
  terrain.frustumCulled = false;
  edge = skirt();
  scene.add(terrain, edge);
  // run-off water
  mats.water = new T3.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uBed: { value: bedT },
      uW: { value: wetT },
      uN: { value: nt },
      uT: T_,
      uSun: { value: SUN },
      uCam: { value: new T3.Vector3() },
      uGlow: { value: glowT },
    },
    vertexShader: `uniform sampler2D uW;varying vec2 vP;varying vec3 vW;void main(){vP=position.xz;vec3 p=vec3(position.x,texture2D(uW,vP/vec2(60.,96.)).r+.02,position.z);vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform sampler2D uBed,uW,uN,uGlow;uniform float uT;uniform vec3 uSun,uCam;varying vec2 vP;varying vec3 vW;void main(){vec2 k=vec2(60.,96.),uv=vP/k;vec4 w=texture2D(uW,uv);float d=vW.y-.02-texture2D(uBed,uv).r;if(d<.006)discard;vec2 vel=w.gb;float p0=fract(uT),p1=fract(uT+.5),m=abs(p0*2.-1.);vec2 a=(vP-vel*(p0-.5))*.16,b=(vP-vel*(p1-.5))*.16+.37;vec3 n=mix(texture2D(uN,a).rgb,texture2D(uN,b).rgb,m);vec3 N=normalize(vec3((n.r-.5)*.7,1.,(n.g-.5)*.7)),V=normalize(uCam-vW),H=normalize(V+uSun);vec3 c=mix(vec3(.20,.42,.50),vec3(.05,.22,.32),1.-exp(-d*3.));c+=vec3(1.,.9,.75)*pow(max(dot(N,H),0.),70.)*.9+vec3(1.,.4,.1)*texture2D(uGlow,uv).r*.35;float f=smoothstep(.45,.85,n.b*.6+w.a*.7);c=mix(c,vec3(.9,.95,.97),f*.8);gl_FragColor=vec4(c,smoothstep(.006,.05,d)*(.62+.3*f));
 #include <colorspace_fragment>
 }`,
  });
  water = runoff = new T3.Mesh(geo, mats.water);
  water.frustumCulled = false;
  water.renderOrder = 2;
  scene.add(water);
  // houses: every piece is placed by the physics and carries its own char, heat and wetness
  const pt = (w) => {
    const t = new T3.DataTexture(new Float32Array(1024 * w * 4), 1024, w, T3.RGBAFormat, T3.FloatType);
    t.magFilter = t.minFilter = T3.NearestFilter;
    t.needsUpdate = true;
    return t;
  };
  pieceT = pt(2);
  burnT = pt(1);
  const PV = `uniform highp sampler2D uP,uB;attribute float aI;vec3 qr(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}\n`,
    mv = 'int ii=int(aI+.5);vec4 pq=texelFetch(uP,ivec2(ii,1),0),pp=texelFetch(uP,ivec2(ii,0),0);';
  mats.town = new T3.MeshLambertMaterial({ color: '#fff' });
  mats.town.onBeforeCompile = (s) => {
    lit(s);
    s.uniforms.uP = { value: pieceT };
    s.uniforms.uB = { value: burnT };
    s.uniforms.uN = { value: nt };
    s.vertexShader =
      PV +
      'attribute vec4 aS;attribute vec3 aC;varying vec4 vS,vB;varying vec3 vC,vWp;\n' +
      s.vertexShader
        .replace('#include <beginnormal_vertex>', mv + 'vec3 objectNormal=qr(pq,normal);')
        .replace('#include <begin_vertex>', 'vec3 transformed=qr(pq,position)+pp.xyz;vS=aS;vC=aC;vB=texelFetch(uB,ivec2(ii,0),0);vWp=transformed;');
    s.fragmentShader =
      WET +
      'uniform sampler2D uN;varying vec4 vS,vB;varying vec3 vC,vWp;vec3 em2=vec3(0.);float h1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}\n' +
      GLOW +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `{vec2 u=vS.xy;float k=vS.z,face=vS.w;vec3 c=vC;float win=0.;
   if(face<.5){c=k<1.5?mix(vC,vec3(.62,.42,.24),.75):vec3(.50,.36,.24);if(k>1.5&&k<2.5)c=vec3(.62,.24,.15);}
   else if(k>2.5){float row=u.y*2.3;float o=step(.5,fract(row*.5))*.5;vec2 q=vec2(u.x*1.7+o,row);c*=.86+.24*h1(floor(q));c*=1.-.36*smoothstep(.72,1.,fract(row));if(face<1.5)c=vec3(.52,.36,.22);}
   else{if(face<1.5)c=mix(c,vec3(.93,.88,.78),.6);else{
     if(k>1.5){float row=u.y*4.;vec2 q=vec2(u.x*1.9+step(.5,fract(row*.5))*.5,row);c*=.84+.26*h1(floor(q));}else if(k<.5)c*=1.-.13*smoothstep(.80,1.,fract(u.y*2.6));
     vec2 w=vec2(abs(fract(u.x/2.35+.5)-.5)*2.35,mod(u.y,2.75)-1.55);float wn=max(w.x-.44,abs(w.y)-.56);if(u.y<8.2&&abs(u.x)>.75){if(wn<.13)c=vec3(.97,.95,.89);if(wn<0.){win=1.;c=mix(vec3(.16,.30,.38),vec3(.50,.72,.80),smoothstep(-.6,.6,w.y+w.x*.6));if(min(w.x,abs(w.y))<.045){c=vec3(.97,.95,.89);win=.0;}}}
     float dr=max(abs(u.x)-.52,u.y-2.05);if(vS.w>2.5&&dr<.12){c=vec3(.97,.95,.89);if(dr<0.)c=vec3(.42,.24,.18);win=0.;}
     c*=.80+.20*smoothstep(0.,.7,u.y);}}
   vec3 n=texture2D(uN,u*.21+vC.xy).rgb,n2=texture2D(uN,u*.6).rgb;float bn=vB.r*1.35+vB.g*.42;float ch=smoothstep(.0,.30,bn-.55*n.r-.20*n2.g+.06);vec3 coal=mix(vec3(.012),vec3(.07,.06,.055),n2.g);c=mix(c,coal,ch*.97);
   float rim=smoothstep(.0,.12,bn-.55*n.r-.20*n2.g+.10)*(1.-smoothstep(.12,.42,bn-.55*n.r-.20*n2.g+.06));em2=vec3(2.6,.60,.06)*(rim*vB.g*1.1+ch*vB.g*smoothstep(.62,.9,n2.b)*.9);em2+=win*vB.a*vec3(2.4,.85,.16)*(.75+.35*sin(uTime*13.+vC.x*40.+u.x*3.))*(1.-ch*.4);
   float gl=smoothstep(.70,.80,n2.g*.6+n.b*.3+.13*sin(uTime*1.9+u.y*3.+n.r*20.));diffuseColor.rgb=wetten(diffuseColor.rgb*c,clamp(vB.b,0.,1.)*(1.-ch*.4)*.8,gl,0.);}`,
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=em2+diffuseColor.rgb*fireLight(vWp,vec3(0.));');
  };
  mats.depth = new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking });
  mats.depth.onBeforeCompile = (s) => {
    s.uniforms.uP = { value: pieceT };
    s.vertexShader = PV + s.vertexShader.replace('#include <begin_vertex>', mv + 'vec3 transformed=qr(pq,position)+pp.xyz;');
  };
  // flames: filmed from a real burning-gas simulation, one loop per flame, each at its own moment
  const quad = (n, a) => {
    const g = new T3.InstancedBufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, s] of a) {
      const b = new T3.InstancedBufferAttribute(new Float32Array(n * s), s);
      b.setUsage(T3.DynamicDrawUsage);
      g.setAttribute(k, b);
    }
    g.instanceCount = 0;
    return g;
  };
  flames = new T3.Mesh(
    quad(900, [
      ['aA', 4],
      ['aB', 4],
    ]),
    new T3.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T3.CustomBlending,
      blendSrc: T3.OneFactor,
      blendDst: T3.OneMinusSrcAlphaFactor,
      uniforms: { uF: { value: dataTex(flameImg, true) }, uT: T_, uW: W_, uLens: LENS_, uCam: { value: new T3.Vector3() } },
      vertexShader: `attribute vec4 aA,aB;uniform float uT;uniform vec3 uW,uCam;varying vec2 a0,a1;varying float mx,vy,vk;varying vec2 q;vec2 cell(float f){f=mod(f,48.);return vec2(mod(f,8.),floor(f/8.));}
  void main(){float H=aA.w/.66,big=step(.5,aB.w);float U=uW.y;float lean=(1.25*sqrt(U*U/(9.8*max(aA.w,.6))))*(aB.w>.5?.30:.42);vec3 b=aA.xyz,V=normalize(uCam-b),side=normalize(cross(vec3(0.,1.,0.),V)),cu=cross(V,side);vec3 up=normalize(vec3(uW.x*lean,1.,uW.z*lean)+cu*.9);vec3 r=normalize(cross(up,V));float y=position.y;float bend=y*y*.35+y*.65;vec3 p=b+r*position.x*max(aB.x/.62,H*.42)+vec3(0.,1.,0.)*H*y*up.y+vec3(up.x,0.,up.z)*H*mix(y,bend,.5)+V*.4;
  float t=uT*(26.+8.*fract(aB.y*7.))/max(1.,sqrt(aA.w*.35))+aB.y*48.;float f=floor(t);mx=t-f;float row=big*6.;vec2 u=vec2(aB.y>.5?position.x+.5:.5-position.x,.90-.90*y);u.x=clamp(u.x,.012,.988);a0=(cell(f)+vec2(0.,row)+u)/vec2(8.,12.);a1=(cell(f+1.)+vec2(0.,row)+u)/vec2(8.,12.);vy=y;vk=aB.z;q=vec2(position.x*2.,y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);vec4 nr=projectionMatrix*viewMatrix*vec4(p+V*(aB.w>1.5?6.:aB.w>.5?2.5:1.2),1.);gl_Position.z=nr.z/nr.w*gl_Position.w;}`,
      fragmentShader: `uniform sampler2D uF;uniform float uLens;varying vec2 a0,a1;varying float mx,vy,vk;varying vec2 q;void main(){vec3 s=mix(texture2D(uF,a0).rgb,texture2D(uF,a1).rgb,mx);float e=s.r*s.r;float t=s.g;float ft=smoothstep(0.,.20,vy-.10*q.x*q.x);e*=ft;float a=s.b*.55*ft;if(e+a<.006)discard;float k=clamp((t-.34)*1.7+e*.35,0.,1.);vec3 c=mix(vec3(1.,.13,.012),vec3(1.,.43,.055),smoothstep(0.,.55,k));c=mix(c,vec3(1.,.80,.34),smoothstep(.50,1.,k));c*=e*1.55;c+=vec3(1.,.66,.26)*smoothstep(.70,1.,e)*.28;if(vk>8.)c=mix(vec3(.02,.20,1.),mix(vec3(.10,.55,1.),vec3(.80,.97,1.),smoothstep(.55,1.,k)),smoothstep(0.,.6,k))*e*1.7;gl_FragColor=vec4(pow(c,vec3(.80)),clamp(a+e*.62,0.,1.))*(1.-uLens*(.30+.45*smoothstep(.12,.6,vy)));}`,
    }),
  );
  flames.frustumCulled = false;
  flames.renderOrder = 5;
  scene.add(flames);
  smoke = new T3.Mesh(
    quad(340, [
      ['aA', 4],
      ['aB', 4],
      ['aC', 4],
    ]),
    new T3.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uF: { value: dataTex(smokeImg, true) }, uThin: { value: 1 } }, // uThin: how much of the smoke is drawn; less while the player sprays
      vertexShader: `attribute vec4 aA,aB,aC;varying vec2 u;varying vec4 k;varying float al;void main(){vec4 p=viewMatrix*vec4(aA.xyz,1.);float c=cos(aB.x),s=sin(aB.x);vec2 o=(position.xy-vec2(0.,.5))*aA.w;p.xy+=vec2(o.x*c-o.y*s,o.x*s+o.y*c);u=vec2((aB.y+position.x+.5)*.25,1.-position.y);k=aC;al=aB.z;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform sampler2D uF;uniform float uThin;varying vec2 u;varying vec4 k;varying float al;void main(){vec3 s=texture2D(uF,u).rgb;float a=s.g*al*uThin;if(a<.004)discard;vec3 c=k.rgb*(.38+.95*s.r)+vec3(1.,.34,.06)*k.a*(1.-s.r*.55);gl_FragColor=vec4(c,a);
 #include <colorspace_fragment>
 }`,
    }),
  );
  smoke.frustumCulled = false;
  smoke.renderOrder = 4;
  scene.add(smoke);
  const pts = (n, add) => {
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aK', new T3.BufferAttribute(new Float32Array(n * 4), 4));
    const m = new T3.Points(
      g,
      new T3.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: add ? T3.AdditiveBlending : T3.NormalBlending,
        uniforms: { uS: { value: 1 }, uLens: LENS_ },
        vertexShader:
          'attribute vec4 aK;uniform float uS;varying vec4 k;void main(){k=vec4(aK.rgb,aK.a<0.?.42:.85);vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=max(abs(aK.a)*uS/-p.z,1.5);}',
        fragmentShader:
          'uniform float uLens;varying vec4 k;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;gl_FragColor=vec4(k.rgb,k.a*smoothstep(1.,.2,r)*(1.-.72*uLens));}',
      }),
    );
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  spray = pts(8200);
  spray.renderOrder = 7;
  sparks = pts(700, true);
  sparks.renderOrder = 8;
  marks = new T3.InstancedMesh(
    new T3.CircleGeometry(0.5, 16).rotateX(-Math.PI / 2),
    new T3.MeshBasicMaterial({ color: '#fff', depthTest: false, transparent: true, opacity: 0.92 }),
    400,
  );
  marks.count = 0;
  marks.renderOrder = 4;
  marks.frustumCulled = false;
  scene.add(marks);
  reachRing = flatRing(0.985, 1, '#bfe6ff', 0.75);
  heatRing = flatRing(0.8, 1, '#ff3b1f', 0.95);
  dropRing = flatRing(0.8, 1, '#8fdcff', 0.95);
  goalRing = flatRing(0.62, 1, '#ffffff', 0.95);
  for (const g of [reachRing, heatRing, dropRing, goalRing]) {
    g.visible = false;
    scene.add(g);
  }
  // grass blades and bushes; they shrink and blacken as their patch of ground burns
  const bl = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + 0.4,
      x = Math.cos(a) * 0.13 * (i % 3),
      z = Math.sin(a) * 0.13 * (i % 3),
      w = 0.055,
      dx = Math.cos(a * 1.7) * w,
      dz = Math.sin(a * 1.7) * w,
      l = 0.7 + (0.3 * ((i * 7) % 5)) / 4,
      tx = x + Math.cos(a) * 0.22,
      tz = z + Math.sin(a) * 0.22;
    bl.push(x - dx, 0, z - dz, x + dx, 0, z + dz, tx, l, tz);
  }
  const tg = new T3.BufferGeometry();
  tg.setAttribute('position', new T3.Float32BufferAttribute(bl, 3));
  tg.setAttribute(
    'normal',
    new T3.Float32BufferAttribute(
      bl.map((_, i) => (i % 3 == 1 ? 1 : 0)),
      3,
    ),
  );
  const plant = (sway, shr) => (s) => {
    s.uniforms.uFire = { value: fireT };
    s.uniforms.uPlan = mats.plan;
    blow(s);
    s.vertexShader =
      'uniform sampler2D uFire,uPlan;varying vec4 vPl;uniform float uTime;varying float vCh,vGu,vWt,vGl;\n' +
      BLOW +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 transformed=position;vec4 o4=instanceMatrix*vec4(0.,0.,0.,1.);vec4 fv=texture2D(uFire,o4.xz/vec2(60.,96.));vPl=texture2D(uPlan,o4.xz/vec2(60.,96.));vCh=max(clamp(fv.g*1.5,0.,1.),clamp(fv.r*2.,0.,1.));vWt=clamp(fv.b,0.,1.);vGl=smoothstep(.93,1.,sin(uTime*1.5+o4.x*7.3+o4.z*5.1));float live=(1.-${shr}*smoothstep(.25,.95,fv.g))*(1.-smoothstep(.35,.8,-fv.a));transformed.y*=live*(1.-.30*vWt);transformed.xz*=mix(1.,live,.4);vGu=gustAt(o4.xz);float sw=${sway}*max(position.y,0.)*live*uW.y*(.03+.24*vGu)*(1.+.22*sin(uTime*8.+o4.x*2.3+o4.z*1.7));transformed+=lean(instanceMatrix,uW.xz*sw);transformed.y*=1.-min(.45,sw*.28);`,
      );
    s.fragmentShader =
      'varying float vCh,vGu,vWt,vGl;varying vec4 vPl;uniform float uLens;\n' +
      WET +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.015,.014),vCh);diffuseColor.rgb=wetten(diffuseColor.rgb,vWt,vGl,uLens);diffuseColor.rgb=mix(diffuseColor.rgb,vPl.rgb,vPl.a*.8);diffuseColor.rgb*=1.+(vGu-.3)*' +
            (sway == '1.' ? '.75' : '.3') +
            ';',
        )
        .replace(
          '#include <normal_fragment_begin>',
          sway == '1.' ? '#include <normal_fragment_begin>\nnormal=normalize(vNormal);' : '#include <normal_fragment_begin>',
        );
  };
  tufts = new T3.InstancedMesh(tg, lamGlow({ color: '#fff', side: T3.DoubleSide }, plant('1.', '.88')), 8200);
  const bg = blob(new T3.IcosahedronGeometry(1, 1), 3, 0.3);
  bushes = new T3.InstancedMesh(bg, lamGlow({ color: '#fff' }, plant('.3', '.62')), 420);
  for (const m of [tufts, bushes]) {
    m.frustumCulled = false;
    m.receiveShadow = true;
    scene.add(m);
  }
  bushes.castShadow = true;
  buildBase();
}
function blob(g, sd, a) {
  const pa = g.attributes.position,
    r = rng(sd),
    seen = {};
  for (let i = 0; i < pa.count; i++) {
    const k = [pa.getX(i), pa.getY(i), pa.getZ(i)].map((v) => v.toFixed(3)).join();
    const s = (seen[k] ??= 1 - a / 2 + r() * a);
    pa.setXYZ(i, pa.getX(i) * s, pa.getY(i) * s, pa.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}
// ---------- models ----------
const lam = (c, o) => lamGlow({ color: c, ...o });
function mesh(g, m) {
  const q = new T3.Mesh(g, m);
  q.castShadow = q.receiveShadow = true;
  return q;
}
const box = (G, w, h, d, x, y, z, c, o) => {
    const m = mesh(new T3.BoxGeometry(w, h, d), typeof c == 'string' ? lam(c, o) : c);
    m.position.set(x, y, z);
    G.add(m);
    return m;
  },
  cyl = (G, a, b, h, x, y, z, c, n = 12) => {
    const m = mesh(new T3.CylinderGeometry(a, b, h, n), lam(c));
    m.position.set(x, y, z);
    G.add(m);
    return m;
  };
function wheels(G, x, zs, r) {
  for (const s of [-x, x])
    for (const z of zs) {
      const w = cyl(G, r, r, 0.34, s, r, z, '#25201f', 14);
      w.rotation.z = Math.PI / 2;
      const h = cyl(G, r * 0.45, r * 0.45, 0.36, s, r, z, '#d8d2c8', 10);
      h.rotation.z = Math.PI / 2;
    }
}
function truckModel() {
  const G = new T3.Group();
  box(G, 2.1, 1.15, 3.7, 0, 1.25, 0.95, '#d02a1c');
  box(G, 2.1, 1.7, 1.7, 0, 1.52, -1.85, '#d02a1c');
  box(G, 2.14, 0.62, 0.9, 0, 1.95, -2.32, '#bfe3f0');
  box(G, 2.16, 0.22, 5.5, 0, 0.98, 0, '#fff3df');
  box(G, 1.7, 0.16, 3.4, 0, 1.92, 1, '#8d8680');
  box(G, 0.5, 0.14, 3.9, -0.5, 2.2, 0.7, '#d9d4ca');
  box(G, 0.5, 0.14, 3.9, 0.5, 2.2, 0.7, '#d9d4ca');
  G.blue = box(G, 0.5, 0.24, 0.4, -0.55, 2.5, -1.8, new T3.MeshBasicMaterial({ color: '#3f7bff' }));
  G.redl = box(G, 0.5, 0.24, 0.4, 0.55, 2.5, -1.8, new T3.MeshBasicMaterial({ color: '#ff4436' }));
  const g = new T3.Group();
  const n = cyl(g, 0.1, 0.16, 1.2, 0, 0.35, -0.35, '#e8b93a');
  n.rotation.x = -0.9;
  cyl(g, 0.25, 0.3, 0.4, 0, 0, 0, '#6d6662');
  g.position.set(0, 2.25, 0.3);
  G.add(g);
  G.gun = g;
  wheels(G, 0.98, [-1.75, 1.75], 0.48);
  return G;
}
function fireman(coat = '#e8b024', hat = '#d02a1c') {
  const G = new T3.Group();
  cyl(G, 0.26, 0.32, 0.85, 0, 0.62, 0, coat, 8);
  box(G, 0.62, 0.1, 0.62, 0, 0.62, 0, '#fff6c9');
  const h = mesh(new T3.SphereGeometry(0.24, 10, 8), lam('#e9b48c'));
  h.position.y = 1.2;
  G.add(h);
  cyl(G, 0.1, 0.42, 0.24, 0, 1.38, 0, hat, 10);
  const t = new T3.Group();
  const s = cyl(t, 0.05, 0.05, 1.2, 0, 0.2, -0.35, '#8a5a32', 6);
  s.rotation.x = 0.7;
  box(t, 0.34, 0.08, 0.36, 0, -0.22, -0.75, '#8d9296');
  t.position.set(0.3, 0.7, 0);
  G.add(t);
  G.arm = t;
  return G;
}
const lights = (G, y, z) => {
    G.blue = box(G, 0.45, 0.24, 0.36, -0.5, y, z, new T3.MeshBasicMaterial({ color: '#3f7bff' }));
    G.redl = box(G, 0.45, 0.24, 0.36, 0.5, y, z, new T3.MeshBasicMaterial({ color: '#ff4436' }));
  },
  gun = (G, y, z) => {
    const g = new T3.Group(),
      n = cyl(g, 0.1, 0.16, 1.2, 0, 0.35, -0.35, '#e8b93a');
    n.rotation.x = -0.9;
    cyl(g, 0.25, 0.3, 0.4, 0, 0, 0, '#6d6662');
    g.position.set(0, y, z);
    G.add(g);
    G.gun = g;
  };
function brushModel() {
  const G = new T3.Group();
  box(G, 1.9, 0.5, 4, 0, 0.95, 0, '#2f6d3a');
  box(G, 1.85, 1.15, 1.35, 0, 1.6, -0.75, '#2f6d3a');
  box(G, 1.9, 0.55, 0.9, 0, 1.8, -0.85, '#bfe3f0');
  box(G, 1.85, 0.55, 1, 0, 1.2, -1.85, '#2f6d3a');
  box(G, 1.7, 0.95, 1.8, 0, 1.6, 1, '#fff3df');
  box(G, 1.94, 0.14, 3.6, 0, 1.02, 0, '#ffd23a');
  lights(G, 2.3, -0.7);
  gun(G, 2.1, 0.9);
  wheels(G, 0.95, [-1.45, 1.45], 0.58);
  return G;
}
function tenderModel() {
  const G = new T3.Group();
  box(G, 2, 0.35, 6, 0, 0.95, 0.2, '#3a3533');
  const t = cyl(G, 1.05, 1.05, 4.1, 0, 2, 1.05, '#3f8fd0', 16);
  t.rotation.x = Math.PI / 2;
  for (const z of [-0.6, 1, 2.6]) {
    const h = cyl(G, 1.09, 1.09, 0.16, 0, 2, z, '#fff3df', 16);
    h.rotation.x = Math.PI / 2;
  }
  box(G, 2.05, 1.7, 1.5, 0, 1.75, -2.1, '#d02a1c');
  box(G, 2.09, 0.62, 0.8, 0, 2.05, -2.45, '#bfe3f0');
  lights(G, 2.75, -2.1);
  wheels(G, 0.98, [-2, 1.4, 2.5], 0.5);
  return G;
}
function tagSprite(n, c) {
  const k = document.createElement('canvas');
  k.width = k.height = 64;
  const x = k.getContext('2d');
  x.fillStyle = c;
  x.beginPath();
  x.arc(32, 32, 29, 0, 7);
  x.fill();
  x.lineWidth = 5;
  x.strokeStyle = '#2a1a16';
  x.stroke();
  x.fillStyle = '#2a1a16';
  x.font = '900 42px Nunito,sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(n, 32, 35);
  const t = new T3.CanvasTexture(k);
  t.colorSpace = T3.SRGBColorSpace;
  const q = new T3.Sprite(new T3.SpriteMaterial({ map: t, depthTest: false, depthWrite: false }));
  q.renderOrder = 12;
  return q;
}
function chuteModel(c) {
  const G = new T3.Group(),
    m = mesh(new T3.SphereGeometry(2.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), lam(c));
  m.scale.y = 0.62;
  m.position.y = 0.4;
  G.add(m);
  for (const [x, z] of [
    [1.7, 1],
    [-1.7, 1],
    [1.7, -1],
    [-1.7, -1],
  ]) {
    const l = cyl(G, 0.03, 0.03, 3.4, x * 0.5, -1.05, z * 0.5, '#fff3df', 4);
    l.rotation.z = -x * 0.29;
    l.rotation.x = z * 0.29;
  }
  return G;
}
const flatRing = (a, b, c, o) => {
  const m = new T3.Mesh(
    new T3.RingGeometry(a, b, 72).rotateX(-Math.PI / 2),
    new T3.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false }),
  );
  m.renderOrder = 9;
  m.frustumCulled = false;
  return m;
};
// a wildland fire shelter: a silver tent just big enough for one person
function shelterModel() {
  const G = new T3.Group(),
    g = new T3.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    m = mesh(g, lam('#dfe6ea', { emissive: '#5b6468' }));
  m.scale.set(0.46, 0.44, 1.05);
  G.add(m);
  box(G, 0.05, 0.05, 1.9, 0, 0.43, 0, '#aab4b9');
  return G;
}
function dozerModel() {
  const G = new T3.Group(),
    y = '#f2b01e',
    k = '#2b2725';
  for (const s of [-0.95, 0.95]) {
    box(G, 0.5, 0.7, 3.2, s, 0.42, 0.1, k);
    box(G, 0.52, 0.3, 2.5, s, 0.42, 0.1, '#4b4541');
  }
  box(G, 1.35, 0.8, 2.7, 0, 1.05, 0.1, y);
  box(G, 1.25, 0.55, 1.3, 0, 1.55, -0.55, y);
  box(G, 1.3, 1.1, 1.15, 0, 2, 0.75, y);
  box(G, 1.34, 0.62, 1.19, 0, 2.1, 0.75, '#bfe3f0');
  box(G, 1.5, 0.14, 1.4, 0, 2.62, 0.75, y);
  cyl(G, 0.07, 0.07, 0.8, 0.35, 2.1, -0.8, k, 8);
  const b = box(G, 3.1, 1.05, 0.22, 0, 0.62, -2.05, '#d8d2c8');
  b.rotation.x = 0.16;
  for (const s of [-0.95, 0.95]) box(G, 0.16, 0.18, 1.5, s, 0.6, -1.35, y);
  G.blade = b;
  return G;
}
function heliModel() {
  const G = new T3.Group(),
    b = mesh(new T3.SphereGeometry(1.35, 18, 14), lam('#d02a1c'));
  b.scale.set(1, 0.98, 1.5);
  G.add(b);
  const w = mesh(new T3.SphereGeometry(1.1, 16, 12), lam('#a9dcf0'));
  w.scale.set(1, 0.9, 1);
  w.position.set(0, 0.12, -1.05);
  G.add(w);
  box(G, 0.42, 0.42, 3.4, 0, 0.35, 3, '#d02a1c');
  box(G, 0.16, 1.3, 0.8, 0, 0.9, 4.5, '#fff3df');
  cyl(G, 0.12, 0.12, 0.7, 0, 1.6, 0, '#4a4542');
  for (const s of [-0.85, 0.85]) {
    box(G, 0.13, 0.13, 3, s, -1.6, 0, '#3a3533');
    box(G, 0.1, 0.7, 0.1, s * 0.85, -1.25, -0.7, '#3a3533');
    box(G, 0.1, 0.7, 0.1, s * 0.85, -1.25, 0.7, '#3a3533');
  }
  const r = new T3.Group();
  for (let i = 0; i < 2; i++) {
    const q = box(r, 8.4, 0.07, 0.4, 0, 0, 0, '#2f2a29');
    q.rotation.y = (i * Math.PI) / 2;
  }
  r.position.y = 1.98;
  G.add(r);
  G.rotor = r;
  const k = new T3.Group();
  box(k, 0.04, 3, 0.04, 0, -1.2, 0, '#3a3533');
  const bk = cyl(k, 0.95, 0.7, 1.3, 0, -3.1, 0, '#f07f1a', 14);
  bk.name = 'b';
  k.position.y = -1;
  G.add(k);
  G.bucket = k;
  return G;
}
function planeModel() {
  const G = new T3.Group();
  const b = cyl(G, 0.85, 0.45, 7.5, 0, 0, 0, '#fff3df', 14);
  b.rotation.x = -Math.PI / 2;
  const n = mesh(new T3.SphereGeometry(0.86, 14, 10), lam('#d02a1c'));
  n.position.z = -3.75;
  G.add(n);
  box(G, 11, 0.2, 1.7, 0, 0.45, -0.6, '#d02a1c');
  box(G, 3.8, 0.16, 1, 0, 0.4, 3.3, '#d02a1c');
  box(G, 0.16, 1.6, 1.1, 0, 1.1, 3.4, '#d02a1c');
  box(G, 1, 0.5, 1.1, 0, 0.75, -2.4, '#a9dcf0');
  G.props = [];
  for (const s of [-2.6, 2.6]) {
    const e = cyl(G, 0.38, 0.3, 1.7, s, 0.3, -1.6, '#8d8680');
    e.rotation.x = -Math.PI / 2;
    const p = box(G, 2.1, 0.2, 0.06, s, 0.3, -2.6, '#2f2a29');
    G.props.push(p);
  }
  return G;
}
function carModel(c) {
  const G = new T3.Group();
  box(G, 1.8, 0.62, 3.8, 0, -0.12, 0, c);
  box(G, 1.55, 0.58, 1.9, 0, 0.44, -0.15, '#dff1f5');
  box(G, 1.6, 0.12, 1.8, 0, 0.76, -0.15, c);
  wheels(G, 0.85, [-1.2, 1.2], 0.36);
  for (const q of G.children.slice(3)) q.position.y -= 0.74;
  return G;
}
function gasModel() {
  const G = new T3.Group();
  const b = cyl(G, 0.62, 0.62, 2.1, 0, 0, 0, '#f3efe6', 16);
  b.rotation.z = Math.PI / 2;
  for (const s of [-1.05, 1.05]) {
    const e = mesh(new T3.SphereGeometry(0.62, 14, 10), lam('#f3efe6'));
    e.position.x = s;
    G.add(e);
    box(G, 0.2, 0.6, 0.9, s * 0.7, -0.6, 0, '#6d6662');
  }
  box(G, 0.9, 0.55, 0.04, 0, 0.05, 0.63, '#d02a1c');
  return G;
}
const WALL = ['#ecdcbc', '#e3bfae', '#bccfd6', '#ccd6b2', '#efe0c4', '#d9c6d8'],
  RF = ['#a84430', '#6b7682', '#96633a', '#9c3b2e', '#5d6d7c', '#8a5a3c'];
function pineGeo() {
  const g = new T3.BufferGeometry(),
    p = [],
    n = [],
    c = [];
  for (const [y, r, h] of [
    [-0.7, 1.05, 1.35],
    [0.05, 0.86, 1.25],
    [0.75, 0.62, 1.2],
  ]) {
    const k = new T3.ConeGeometry(r, h, 9, 1, true).toNonIndexed(),
      a = k.attributes.position,
      m = k.attributes.normal;
    for (let i = 0; i < a.count; i++) {
      const j = 0.88 + 0.24 * Math.abs(Math.sin(i * 12.9 + y * 7));
      p.push(a.getX(i) * j, a.getY(i) + y + 0.3, a.getZ(i) * j);
      n.push(m.getX(i), m.getY(i), m.getZ(i));
      const s = a.getY(i) > 0 ? 1.15 : 0.72;
      c.push(s, s, s);
    }
  }
  g.setAttribute('position', new T3.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T3.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new T3.Float32BufferAttribute(c, 3));
  return g;
}
function leafGeo() {
  const p = [],
    n = [],
    c = [];
  for (const [x, y, z, s] of [
    [0, 0.35, 0, 1.05],
    [0.42, 0.95, 0.2, 0.72],
    [-0.42, 0.85, -0.25, 0.68],
  ]) {
    const k = blob(new T3.IcosahedronGeometry(s, 2), (y * 9) | 0, 0.26),
      a = k.attributes.position,
      m = k.attributes.normal;
    for (let i = 0; i < a.count; i++) {
      p.push(a.getX(i) + x, a.getY(i) + y, a.getZ(i) + z);
      n.push(m.getX(i), m.getY(i), m.getZ(i));
      const q = 0.78 + 0.34 * ((a.getY(i) / s) * 0.5 + 0.5);
      c.push(q, q, q);
    }
  }
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T3.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new T3.Float32BufferAttribute(c, 3));
  return g;
}
let PINE, LEAF, treeBurn;
function buildMeshes() {
  if (town) {
    scene.remove(town);
    town.geometry.dispose();
  }
  for (const g of dyn) {
    scene.remove(g.o);
    g.o.traverse((o) => (o.geometry && o.geometry.dispose(), o.material && o.material.dispose()));
  }
  for (const t of trees) {
    scene.remove(t.m);
    t.m.dispose();
  }
  dyn = [];
  trees = [];
  const n = E.pieceCount(),
    pos = [],
    nor = [],
    ai = [],
    as = [],
    ac = [],
    col = new T3.Color(),
    bs = L.b;
  for (let i = 0; i < n; i++) {
    const o = Array.from(F32(E.pieceShape(i), 64)),
      k = o[0] | 0,
      part = o[2] | 0,
      bl = o[3] | 0,
      th = o[4] / 2,
      N = [o[5], o[6], o[7]],
      C = [o[8], o[9], o[10]],
      b = bs[bl],
      roof = part >= 4,
      P = [];
    for (let j = 0; j < k; j++) P.push([o[11 + j * 3], o[12 + j * 3], o[13 + j * 3]]);
    const tp = b[0];
    col.set(
      b.boat
        ? roof
          ? ['#f0a93a', '#3f8fd0', '#d8573f', '#52a878'][(bl + L.seed) % 4]
          : '#f4efe2'
        : roof
        ? tp == 2
          ? '#8c9390'
          : RF[(bl * 5 + L.seed + (bl >> 2)) % 6]
        : tp == 1
          ? '#a85138'
          : tp == 3
            ? '#b9866a'
            : tp == 4
              ? '#9c3f30'
              : WALL[(bl * 5 + L.seed) % 6],
    );
    const kind = roof ? 3 : tp == 1 ? 2 : tp == 2 ? 1 : 0;
    const uv = (p) => {
      const x = C[0] + p[0],
        y = C[1] + p[1],
        z = C[2] + p[2];
      return roof ? (tp == 2 ? [x, z] : [x, Math.hypot(y, z)]) : part < 2 ? [x, y] : [z, y];
    };
    const put = (p, nn, face) => {
      pos.push(...p);
      nor.push(...nn);
      ai.push(i);
      const u = uv(p);
      as.push(u[0], u[1], kind, face);
      ac.push(col.r, col.g, col.b);
    };
    const M = [-N[0], -N[1], -N[2]],
      A = P.map((p) => p.map((q, r) => q + N[r] * th)),
      D = P.map((p) => p.map((q, r) => q - N[r] * th));
    const door = part == 0 && !roof ? 3 : 2;
    for (let j = 1; j + 1 < k; j++) {
      put(A[0], N, door);
      put(A[j], N, door);
      put(A[j + 1], N, door);
      put(D[0], M, 1);
      put(D[j + 1], M, 1);
      put(D[j], M, 1);
    }
    for (let j = 0; j < k; j++) {
      const q = (j + 1) % k,
        e = P[q].map((v, r) => v - P[j][r]);
      const s = [e[1] * N[2] - e[2] * N[1], e[2] * N[0] - e[0] * N[2], e[0] * N[1] - e[1] * N[0]],
        l = Math.hypot(...s) || 1,
        ns = s.map((v) => v / l),
        f = roof ? 2 : 0;
      put(A[j], ns, f);
      put(D[j], ns, f);
      put(D[q], ns, f);
      put(A[j], ns, f);
      put(D[q], ns, f);
      put(A[q], ns, f);
    }
  }
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
  g.setAttribute('aI', new T3.Float32BufferAttribute(ai, 1));
  g.setAttribute('aS', new T3.Float32BufferAttribute(as, 4));
  g.setAttribute('aC', new T3.Float32BufferAttribute(ac, 3));
  town = mesh(g, mats.town);
  town.customDepthMaterial = mats.depth;
  town.frustumCulled = false;
  scene.add(town);
  // trees
  PINE ??= pineGeo();
  LEAF ??= leafGeo();
  const r = rng(L.seed + 9),
    M = new T3.Matrix4(),
    Q = new T3.Quaternion(),
    V = new T3.Vector3(),
    U = new T3.Vector3(),
    UP = new T3.Vector3(0, 1, 0),
    ps = Array.from(F32(E.propState(), E.propCount() * 10));
  const leafM = (mats.leaf ??= lamGlow({ color: '#fff', vertexColors: true }, (s) => {
    blow(s);
    s.vertexShader =
      'attribute vec2 aF;varying vec2 vF;varying vec3 vO;uniform float uTime;\n' +
      BLOW +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position;vF=aF;vO=position;float sh=smoothstep(.75,.12,aF.x);transformed.xz*=1.-.55*sh;transformed.y-=.12*sh;vec4 o4=instanceMatrix*vec4(0.,0.,0.,1.);float gu=gustAt(o4.xz),hy=max(position.y+.7,0.);float sw=(1.-.6*sh)*uW.y*hy*(.014+.068*gu)*(1.+.40*sin(uTime*3.1+o4.x*1.9+o4.z)+.16*sin(uTime*9.+position.x*7.+position.z*5.+o4.x));transformed+=lean(instanceMatrix,uW.xz*sw);transformed.x+=.02*uW.y*gu*sin(uTime*11.+position.y*9.+position.z*8.);',
      );
    s.fragmentShader =
      'varying vec2 vF;varying vec3 vO;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nfloat hh=fract(sin(dot(floor(vO*5.),vec3(12.9,78.2,37.7)))*43758.5);if(hh>vF.x*1.5+.12)discard;float bb=clamp((1.-vF.x)*2.2,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.022,.018),bb);',
      );
    s.fragmentShader = s.fragmentShader.replace(
      'totalEmissiveRadiance+=',
      'totalEmissiveRadiance+=vec3(1.6,.42,.05)*vF.y*hh*.8;totalEmissiveRadiance+=',
    );
  }));
  leafM.side = T3.DoubleSide;
  const barkM = (mats.bark ??= lamGlow({ color: '#fff' }));
  for (const pine of [0, 1]) {
    const t = L.trees.filter((q) => q[2] == pine);
    if (!t.length) continue;
    const ge = (pine ? PINE : LEAF).clone(),
      fa = new T3.InstancedBufferAttribute(new Float32Array(t.length * 2).fill(1), 2);
    ge.setAttribute('aF', fa);
    const m = new T3.InstancedMesh(ge, leafM, t.length),
      tr = new T3.InstancedMesh(new T3.CylinderGeometry(0.07, 0.2, pine ? 3 : 1.9, 6), barkM, t.length);
    t.forEach((q, i) => {
      const o = q[4] * 10,
        s = q[3];
      Q.setFromAxisAngle(UP, r() * 6);
      const w = pine ? 1 : 1.05 + r() * 0.25;
      q.loc = [(pine ? 0.15 : 0.05) * s, s * w, s * (pine ? 1.25 : 1), Q.clone(), (pine ? 0.1 : -0.55) * s, s];
      M.compose(V.set(ps[o], ps[o + 1] + (pine ? 0.15 * s : 0.05 * s), ps[o + 2]), Q, U.set(s * w, s * (pine ? 1.25 : 1), s * w));
      m.setMatrixAt(i, M);
      M.compose(V.set(ps[o], ps[o + 1] + (pine ? 0.1 : -0.55) * s, ps[o + 2]), Q, U.set(s, s, s));
      tr.setMatrixAt(i, M);
      m.setColorAt(i, col.set(pine ? ['#2f5f3a', '#386b3c', '#29563a'][i % 3] : ['#6f9a3c', '#86a544', '#5d8f40', '#a89a3a'][i % 4]));
      tr.setColorAt(i, col.set('#6b4a30'));
    });
    for (const q of [m, tr]) {
      q.castShadow = q.receiveShadow = true;
      q.frustumCulled = false;
      scene.add(q);
    }
    trees.push({ m, t, fa, tr }, { m: tr, t, bark: 1 });
  }
  const pn = E.propCount();
  for (let i = 0; i < pn; i++) {
    const k = ps[i * 10 + 7];
    if (!k) continue;
    const m = k == 5 ? gasModel() : carModel(['#c8462f', '#3f7fae', '#e0ab3a', '#efe9dc', '#5c8f5a'][i % 5]);
    scene.add(m);
    dyn.push({ i, o: m, k });
  }
  // grass and bushes stand on what the engine says grows there
  const fm = U8(E.fuelMap(), 90 * 144),
    q = rng(L.seed * 3 + 1);
  let a = 0,
    b = 0;
  for (let i = 0; i < 60000 && a < 8200; i++) {
    const x = q() * 59 + 0.5,
      z = q() * 95 + 0.5,
      t = fm[Math.min(143, (z * 1.5) | 0) * 90 + Math.min(89, (x * 1.5) | 0)];
    if (L.water) break;
    if (t != 2 && t != 5 && !(t == 4 && q() < 0.15) && !(t == 3 && q() < 0.4)) continue;
    if (t == 5 && q() < 0.45) continue;
    const h = t == 2 ? 0.85 + q() * 0.6 : t == 5 ? 0.42 + q() * 0.3 : 0.35;
    Q.setFromAxisAngle(UP, q() * 6);
    M.compose(V.set(x, E.groundAt(x, z) - 0.03, z), Q, U.set(0.8 + h * 0.5, h, 0.8 + h * 0.5));
    tufts.setMatrixAt(a, M);
    col.set(L.place == 'forest' && (t == 2 || t == 5) ? ['#8f9a50', '#a3a55a', '#7e8c48'][i % 3] : t == 2 ? ['#e0bf68', '#d3ab55', '#ecd083'][i % 3] : t == 5 ? ['#b5b25a', '#c2b566', '#9fa650'][i % 3] : '#93884a');
    tufts.setColorAt(a++, col);
  }
  tufts.count = a;
  for (let i = 0; i < 5000 && b < 420; i++) {
    const x = q() * 58 + 1,
      z = q() * 94 + 1,
      t = fm[Math.min(143, (z * 1.5) | 0) * 90 + Math.min(89, (x * 1.5) | 0)];
    if (t != 3) continue;
    const s = 0.45 + q() * 0.55;
    Q.setFromAxisAngle(UP, q() * 6);
    M.compose(V.set(x, E.groundAt(x, z) + s * 0.35, z), Q, U.set(s * 1.15, s * 0.8, s * 1.15));
    bushes.setMatrixAt(b, M);
    bushes.setColorAt(b++, col.set(['#6f7a38', '#7d8440', '#5e6d36'][i % 3]));
  }
  bushes.count = b;
  for (const m of [tufts, bushes]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}
// ---------- the station: it grows as you buy ----------
let bp = {};
function buildBase() {
  base = new T3.Scene();
  base.background = skyD;
  const h = new T3.HemisphereLight('#dfe6ff', '#8a7350', 1.25),
    s = new T3.DirectionalLight('#ffe0b0', 2.7);
  s.position.set(-24, 30, 26);
  s.castShadow = true;
  s.shadow.mapSize.set(1024, 1024);
  Object.assign(s.shadow.camera, { left: -26, right: 26, top: 22, bottom: -22, near: 5, far: 90 });
  s.shadow.normalBias = 0.08;
  base.add(h, s);
  const P = (c, o) => new T3.MeshLambertMaterial({ color: c, ...o }),
    G = (n, f) => {
      const g = new T3.Group();
      f(g);
      g.traverse((m) => {
        if (m.material && m.material.onBeforeCompile && m.material.isMeshLambertMaterial) m.material = P(m.material.color);
      });
      base.add(g);
      bp[n] = g;
      return g;
    };
  G('land', (g) => {
    const a = cyl(g, 24, 25.5, 2, 0, -1, 0, '#9a9a52', 48);
    a.scale.z = 0.72;
    const p = box(g, 17, 0.1, 10, 0, 0.03, 6, '#6b6461');
    box(g, 3.4, 0.12, 14, 0, 0.04, 12, '#5b5552');
    for (let i = 0; i < 26; i++) {
      const t = (i / 26) * 6.28,
        x = Math.cos(t) * (20 + (i % 3) * 1.3),
        z = Math.sin(t) * (13.6 + (i % 2)) * 0.98;
      if (z > 4 && Math.abs(x) < 18) continue;
      const s = 0.9 + ((i * 7) % 5) * 0.16;
      const m = mesh(i % 2 ? (PINE ??= pineGeo()) : (LEAF ??= leafGeo()), P(i % 2 ? '#386b3c' : '#7d9c40', { vertexColors: true }));
      m.scale.setScalar(s * 1.35);
      m.position.set(x, 1.5 * s, z);
      g.add(m);
      cyl(g, 0.12, 0.2, 1.6 * s, x, 0.6 * s, z, '#6b4a30', 6);
    }
  });
  G('shed', (g) => {
    box(g, 5, 3, 4.4, -5, 1.5, -1, '#9c4a32');
    const r = box(g, 5.8, 0.3, 3, -5, 3.6, 0.2, '#6b7682');
    r.rotation.x = 0.5;
    const q = box(g, 5.8, 0.3, 3, -5, 3.6, -2.2, '#6b7682');
    q.rotation.x = -0.5;
    box(g, 2, 2.1, 0.1, -5, 1.05, 1.25, '#5d4030');
    for (let i = 0; i < 4; i++) {
      const s = cyl(g, 0.06, 0.06, 1.8, -3 + i * 0.35, 0.9, 1.5, '#8a5a32', 6);
      s.rotation.x = -0.2;
      box(g, 0.32, 0.4, 0.06, -3 + i * 0.35, 0.25, 1.72, '#a7adb1');
    }
  });
  const bay = (g, x, c) => {
    box(g, 5.4, 5, 7, x, 2.5, -1.6, c);
    box(g, 5.8, 0.5, 7.4, x, 5.1, -1.6, '#f0e4cd');
    const d = box(g, 3.8, 3.4, 0.12, x, 1.75, 1.95, '#3a2622');
    for (let i = 0; i < 4; i++) box(g, 3.7, 0.08, 0.16, x, 3.3 - i * 0.42, 1.98, '#d8cdbb');
  };
  G('one', (g) => {
    bay(g, 0.6, '#b23a28');
    box(g, 3.4, 0.8, 0.2, 0.6, 4.35, 2, '#fff3df');
  });
  G('two', (g) => bay(g, 6.2, '#b23a28'));
  G('up', (g) => {
    box(g, 10.6, 3, 6, 3.4, 6.8, -2, '#c04a34');
    box(g, 11, 0.45, 6.4, 3.4, 8.5, -2, '#f0e4cd');
    for (let i = 0; i < 5; i++) box(g, 1.2, 1.4, 0.1, -0.8 + i * 2.1, 6.9, 1.05, '#bfe3f0');
    cyl(g, 0.08, 0.08, 5, 8.2, 11, -3, '#d8d2c8', 6);
    box(g, 1.8, 1.1, 0.06, 7.2, 12.8, -3, '#ffb81c');
  });
  for (let k = 1; k < 4; k++)
    G('tank' + k, (g) => {
      const x = -11.5,
        H = 3 + k * 1.3,
        R = 1.2 + k * 0.45;
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        cyl(g, 0.13, 0.13, H, x + a * R * 0.62, H / 2, -3 + b * R * 0.62, '#8d8680', 6);
      cyl(g, R, R, 1.6 + k * 0.7, x, H + 0.8 + k * 0.35, -3, '#4d93b8', 18);
      const c = mesh(new T3.ConeGeometry(R * 1.12, 1.1, 18), P('#d8d2c8'));
      c.position.set(x, H + 2.1 + k * 0.7, -3);
      g.add(c);
    });
  for (let k = 1; k < 3; k++)
    G('tower' + k, (g) => {
      const x = -16,
        H = 6 + k * 3;
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const q = cyl(g, 0.14, 0.18, H, x + a * 0.95, H / 2, 1 + b * 0.95, '#8a5a32', 6);
        q.rotation.z = a * 0.05;
        q.rotation.x = -b * 0.05;
      }
      for (let i = 1; i < H / 2; i++) box(g, 2, 0.12, 2, x, i * 2, 1, '#a8733f');
      box(g, 2.8, 1.5, 2.8, x, H + 0.8, 1, '#d9a35c');
      box(g, 2.9, 0.7, 2.9, x, H + 1.1, 1, '#bfe3f0');
      const r = mesh(new T3.ConeGeometry(2.6, 1.3, 4), P('#c8261b'));
      r.rotation.y = Math.PI / 4;
      r.position.set(x, H + 2.2, 1);
      g.add(r);
    });
  G('heli', (g) => {
    const p = cyl(g, 3.6, 3.8, 0.4, 13.8, 0.2, 1.5, '#6b6461', 28);
    const q = cyl(g, 3, 3, 0.42, 13.8, 0.215, 1.5, '#7b7370', 28);
    box(g, 0.5, 0.05, 2.6, 12.9, 0.45, 1.5, '#fff');
    box(g, 0.5, 0.05, 2.6, 14.7, 0.45, 1.5, '#fff');
    box(g, 1.6, 0.05, 0.5, 13.8, 0.45, 1.5, '#fff');
  });
  G('dozer', (g) => {
    const d = dozerModel();
    d.position.set(11.6, 0.1, 7.6);
    d.rotation.y = 2.5;
    d.scale.setScalar(1.1);
    g.add(d);
  });
  G('saw', (g) => {
    for (let i = 0; i < 5; i++) {
      const l = cyl(g, 0.34, 0.34, 2.6, -9.2 + (i % 3) * 0.72 + (i > 2 ? 0.36 : 0), i > 2 ? 0.95 : 0.36, 2.4, '#8a5a32', 10);
      l.rotation.x = Math.PI / 2;
      const e = cyl(g, 0.29, 0.29, 2.64, l.position.x, l.position.y, 2.4, '#dcb888', 10);
      e.rotation.x = Math.PI / 2;
    }
  });
  G('truck', (g) => {
    const t = truckModel();
    t.position.set(0.6, 0.1, 5.2);
    t.rotation.y = Math.PI;
    g.add(t);
    t.scale.setScalar(1.15);
  });
  G('truck2', (g) => {
    const t = truckModel();
    t.position.set(6.2, 0.1, 4.8);
    t.rotation.y = Math.PI;
    t.scale.setScalar(1.3);
    g.add(t);
  });
  G('chop', (g) => {
    const h = heliModel();
    h.position.set(13.8, 2.15, 1.2);
    h.rotation.y = 2.6;
    h.bucket.visible = false;
    h.scale.setScalar(0.9);
    g.add(h);
    g.r = h.rotor;
  });
  G('plane', (g) => {
    box(g, 4, 0.08, 13, -10.6, 0.05, 7, '#6b6461');
    const h = planeModel();
    h.position.set(-10.6, 1.25, 7);
    h.rotation.y = 2.75;
    h.scale.setScalar(0.86);
    g.add(h);
    wheels(g, 0.0, [], 0.4);
  });
  for (let k = 1; k < 5; k++)
    G('crew' + k, (g) => {
      const f = fireman();
      f.scale.setScalar(1.25);
      f.position.set(-6.5 + k * 1.5, 0.08, 3.6 + (k % 2) * 0.9);
      f.rotation.y = Math.PI + 0.3 - k * 0.15;
      g.add(f);
      bp['f' + k] = f;
    });
  // ---------- what each rank brings ----------
  const ball = (g, r, x, y, z, c, sy = 1) => {
      const m = mesh(new T3.SphereGeometry(r, 14, 10), P(c));
      m.position.set(x, y, z);
      m.scale.y = sy;
      g.add(m);
      return m;
    },
    animal = (g, x, z, k, c, c2, turn) => {
      const a = new T3.Group();
      box(a, 0.62, 0.55, 1.25, 0, 0.75, 0, c);
      box(a, 0.55, 0.55, 0.55, 0, 1.25, -0.75, c);
      box(a, 0.3, 0.24, 0.3, 0, 1.12, -1.1, c2);
      for (const i of [-1, 1]) {
        box(a, 0.14, 0.34, 0.12, i * 0.24, 1.6, -0.68, c2);
        for (const j of [-0.45, 0.45]) box(a, 0.16, 0.5, 0.16, i * 0.2, 0.25, j, c);
      }
      a.tail = box(a, 0.12, 0.6, 0.12, 0, 1.2, 0.66, c2);
      a.position.set(x, 0.08, z);
      a.rotation.y = turn;
      a.scale.setScalar(k);
      g.add(a);
      g.animal = a;
      return a;
    };
  G('flag', (g) => {
    cyl(g, 0.09, 0.09, 7, -8.6, 3.5, 5.4, '#e8e2d8', 8);
    g.flag = box(g, 2.2, 1.3, 0.07, -7.4, 6.2, 5.4, '#d02a1c');
    ball(g, 0.2, -8.6, 7.1, 5.4, '#ffb81c');
  });
  G('dog', (g) => {
    const d = animal(g, 2.6, 9.4, 1.15, '#ffffff', '#1d1a1a', 2.5);
    for (const [x, y, z] of [[0.32, 0.8, 0.2], [0.32, 0.9, -0.3], [-0.32, 0.75, 0.3], [0.1, 1.04, 0.3], [-0.12, 1.04, -0.1], [0.28, 1.3, -0.7]]) box(d, 0.1, 0.17, 0.17, x, y, z, '#1d1a1a');
    box(d, 0.6, 0.12, 0.6, 0, 1.02, -0.62, '#d02a1c');
  });
  G('flowers', (g) => {
    for (const s of [-1, 1]) {
      box(g, 5, 0.4, 1, s * 5, 0.2, 11.2, '#8a5a32');
      for (let i = 0; i < 9; i++) ball(g, 0.3, s * 5 - 2.1 + i * 0.52, 0.65 + (i % 2) * 0.14, 11.2 + ((i % 3) - 1) * 0.24, ['#ff5a7a', '#ffd23a', '#ffffff', '#c06bff'][i % 4]);
    }
  });
  G('bell', (g) => {
    for (const x of [-0.8, 0.8]) box(g, 0.2, 2.6, 0.2, -2.6 + x, 1.3, 8.6, '#7a4a2a');
    box(g, 2.2, 0.24, 0.3, -2.6, 2.7, 8.6, '#7a4a2a');
    cyl(g, 0.25, 0.62, 0.9, -2.6, 2.05, 8.6, '#ffb81c', 14);
  });
  G('table', (g) => {
    box(g, 2.6, 0.14, 1.1, -6, 0.95, 8.4, '#c98a4a');
    for (const z of [-0.9, 0.9]) box(g, 2.6, 0.12, 0.4, -6, 0.5, 8.4 + z, '#a86e38');
    for (const x of [-0.9, 0.9]) box(g, 0.15, 0.9, 1.7, -6 + x, 0.45, 8.4, '#8a5a32');
    ball(g, 0.3, -6.4, 1.15, 8.4, '#7ac143', 0.8);
  });
  G('puppy', (g) => animal(g, 4.1, 10.1, 0.62, '#d9a05a', '#7a4a2a', -0.7));
  G('hoop', (g) => {
    cyl(g, 0.12, 0.12, 4, 8.6, 2, 9.6, '#59606b', 8);
    box(g, 1.9, 1.3, 0.1, 8.6, 4.1, 9.7, '#ffffff');
    const r = mesh(new T3.TorusGeometry(0.42, 0.06, 6, 18), P('#ff6a1a'));
    r.rotation.x = Math.PI / 2;
    r.position.set(8.6, 3.7, 10.2);
    g.add(r);
    ball(g, 0.34, 7.6, 0.38, 10.4, '#ff8a2a');
  });
  G('apples', (g) => {
    cyl(g, 0.22, 0.34, 2.4, 9.6, 1.2, 6.4, '#6b4a30', 8);
    ball(g, 1.7, 9.6, 3.4, 6.4, '#5d9a3a', 0.9);
    for (let i = 0; i < 9; i++) ball(g, 0.2, 9.6 + Math.cos(i * 2.4) * 1.5, 3.1 + ((i * 5) % 9) * 0.12, 6.4 + Math.abs(Math.sin(i * 2.4)) * 1.4, '#e0301e');
  });
  G('fountain', (g) => {
    cyl(g, 1.7, 1.8, 0.5, 5.7, 0.25, 8.2, '#d8cdbb', 24);
    cyl(g, 1.45, 1.45, 0.1, 5.7, 0.5, 8.2, '#4ab4ea', 24);
    cyl(g, 0.2, 0.3, 1.4, 5.7, 0.9, 8.2, '#d8cdbb', 10);
    g.jet = ball(g, 0.5, 5.7, 1.9, 8.2, '#c9efff', 1.3);
  });
  G('lights', (g) => {
    for (const x of [-8.2, 8.2]) cyl(g, 0.08, 0.08, 4.6, x, 2.3, 7.2, '#59606b', 6);
    for (let i = 0; i <= 16; i++) {
      const k = i / 16;
      ball(g, 0.19, -8.2 + 16.4 * k, 4.6 - Math.sin(k * Math.PI) * 0.9, 7.2, ['#ff5a4a', '#ffd23a', '#5fe08a', '#6cc8ff'][i % 4]);
    }
  });
  G('cat', (g) => animal(g, -6, 9.9, 0.55, '#5b5560', '#e8e2e8', 1.2));
  G('swing', (g) => {
    for (const x of [-1.2, 1.2]) box(g, 0.16, 3.2, 0.16, -9.8 + x, 1.6, 10.4, '#d02a1c');
    box(g, 2.8, 0.16, 0.16, -9.8, 3.2, 10.4, '#d02a1c');
    for (const x of [-0.4, 0.4]) box(g, 0.05, 2.3, 0.05, -9.8 + x, 2, 10.4, '#3a2a30');
    box(g, 1, 0.1, 0.4, -9.8, 0.85, 10.4, '#ffd23a');
  });
  G('pond', (g) => {
    const w = cyl(g, 2.4, 2.4, 0.1, 9.4, 0.06, 12, '#3f9bd0', 26);
    w.scale.z = 0.55;
    for (const [x, z] of [[8.6, 12], [9.8, 12.3], [10.4, 11.7]]) {
      ball(g, 0.3, x, 0.3, z, '#ffd23a', 0.75);
      ball(g, 0.18, x - 0.2, 0.62, z, '#ffd23a');
      box(g, 0.16, 0.08, 0.1, x - 0.42, 0.6, z, '#ff8a2a');
    }
  });
  G('old', (g) => {
    box(g, 3, 0.35, 1.5, -4.2, 0.9, 6.6, '#8f2219');
    cyl(g, 0.7, 0.8, 1.7, -4.8, 1.9, 6.6, '#d9a520', 16);
    cyl(g, 0.24, 0.3, 0.9, -4.8, 3.1, 6.6, '#d9a520', 12);
    for (const [x, r] of [[-5.3, 0.75], [-3, 0.55]])
      for (const z of [-0.85, 0.85]) {
        const w = mesh(new T3.TorusGeometry(r, 0.1, 6, 20), P('#ffd23a'));
        w.position.set(x, r + 0.1, 6.6 + z);
        g.add(w);
      }
  });
  G('house', (g) => {
    cyl(g, 0.5, 0.7, 4.4, -13.2, 2.2, 2, '#6b4a30', 10);
    ball(g, 2.5, -13.2, 6.7, 1.4, '#4f8a38', 0.8);
    box(g, 2.6, 1.9, 2.2, -13.2, 4.6, 2.6, '#c98a4a');
    box(g, 3, 0.3, 2.7, -13.2, 5.7, 2.6, '#b23a28');
    box(g, 0.7, 1.1, 0.1, -13.2, 4.4, 3.75, '#5d4030');
  });
  G('slide', (g) => {
    box(g, 1.2, 3.4, 1.2, 13, 1.7, 7.4, '#ffb81c');
    const r = box(g, 1, 0.16, 4.6, 13, 1.9, 9.9, '#3fa7ff');
    r.rotation.x = 0.72;
    cyl(g, 1.3, 1.3, 0.35, 13, 0.18, 12.2, '#6cc8ff', 20);
  });
  G('balloon', (g) => {
    ball(g, 2.3, 0, 0, 0, '#ff6a3a', 1.12);
    for (const a of [0, 1.05, 2.1]) {
      const b = mesh(new T3.TorusGeometry(2.33, 0.13, 6, 30), P('#ffd23a'));
      b.rotation.y = a;
      b.scale.y = 1.12;
      g.add(b);
    }
    box(g, 0.95, 0.8, 0.95, 0, -3.9, 0, '#8a5a32');
    for (const x of [-0.4, 0.4]) box(g, 0.05, 1.5, 0.05, x, -2.9, 0, '#3a2a30');
    g.position.set(-6.5, 11.5, -3);
  });
  G('statue', (g) => {
    box(g, 1.7, 0.9, 1.7, 0, 0.45, 9.2, '#d8cdbb');
    const f = fireman('#ffc52a', '#ffc52a');
    f.traverse((o) => o.isMesh && (o.material = P('#ffc52a')));
    f.scale.setScalar(1.7);
    f.position.set(0, 0.9, 9.2);
    f.rotation.y = Math.PI;
    g.add(f);
  });
  G('rainbow', (g) => {
    ['#e8432e', '#ff9a2a', '#ffd83a', '#5fc14a', '#3fa7ff', '#8a5ad0'].forEach((c, i) => {
      const m = mesh(new T3.TorusGeometry(15.5 - i * 0.62, 0.32, 6, 48, Math.PI), new T3.MeshBasicMaterial({ color: c }));
      m.position.set(0, -1, -12);
      m.castShadow = m.receiveShadow = false;
      g.add(m);
    });
  });
}
// the small things at the station that move
function baseTick(t) {
  if (!bp.flag) return;
  bp.flag.flag.rotation.y = Math.sin(t * 2.2) * 0.22;
  for (const k of ['dog', 'puppy', 'cat']) bp[k].animal.tail.rotation.z = Math.sin(t * (k == 'cat' ? 2 : 11)) * 0.5;
  bp.puppy.animal.position.y = 0.08 + Math.abs(Math.sin(t * 5)) * 0.3;
  bp.fountain.jet.scale.y = 1.3 + Math.sin(t * 9) * 0.25;
  bp.balloon.position.y = 11.5 + Math.sin(t * 0.7) * 0.5;
}
function showBase() {
  const rank = rankOf(S.xp);
  RANKS.forEach((r, i) => r[1] && (bp[r[1]].visible = i < rank));
  const n = {},
    m = {};
  for (const b of S.bays)
    if (b) {
      n[b.t] = (n[b.t] || 0) + 1;
      m[b.t] = Math.max(m[b.t] || 0, b.l);
    }
  const T0 = (n.engine || 0) + (n.brush || 0) + (n.tender || 0),
    g = {
      truck: T0 ? (T0 > 1 ? 3 : 1) : 0,
      heli: m.heli,
      plane: m.plane,
      dozer: m.dozer,
      saw: S.kit.saw,
      tower: S.kit.tower,
      tank: n.tender ? Math.min(3, m.tender) : 0,
      crew: Math.min(4, 1 + S.crews.length),
    },
    v = (k, on) => {
      bp[k].visible = !!on;
    },
    T = g.truck || 0;
  v('one', T);
  v('truck', T);
  v('two', T > 2);
  v('truck2', T > 2);
  v('up', T > 1 || g.tower);
  for (let k = 1; k < 4; k++) v('tank' + k, (g.tank || 0) == k);
  for (let k = 1; k < 3; k++) v('tower' + k, (g.tower || 0) == k);
  v('heli', g.heli);
  v('chop', g.heli);
  v('plane', g.plane);
  v('dozer', g.dozer);
  v('saw', g.saw);
  for (let k = 1; k < 5; k++) v('crew' + k, k <= (g.crew || 1));
  bp.up.position.x = T > 2 ? 0 : -2.8;
  bp.up.scale.x = T > 2 ? 1 : 0.52;
  bp.up.position.x = T > 2 ? 0 : -1.15;
}
// ---------- camera: one still view that shows the whole call ----------
const view = { pitch: 1.0, tx: 30, tz: 50 };
let dist = 200,
  cw = 0,
  ch = 0,
  qual = 1;
let TOP = 76,
  BOT = 158;
function size() {
  const w = innerWidth,
    h = innerHeight;
  if (w != cw || h != ch) {
    cw = w;
    ch = h;
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * qual);
    R.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    return true;
  }
}
const place = (tx, tz) => {
  const d = dist,
    c = Math.cos(view.pitch);
  cam.position.set(tx, Math.sin(view.pitch) * d + 2, tz + c * d);
  cam.lookAt(tx, 2, tz);
  cam.updateMatrixWorld();
};
function frame() {
  if (size()) fit();
  place(view.tx, view.tz);
  const s = (R.getPixelRatio() * ch) / (2 * Math.tan((cam.fov * Math.PI) / 360));
  spray.material.uniforms.uS.value = sparks.material.uniforms.uS.value = s;
}
// the zoom bubble: the same scene through a longer lens, drawn first into a corner of the canvas, copied, and shown in a circle above the finger
let bubT = null,
  bubM = null,
  bubS = null,
  bubC = null,
  bubN = 0;
const BUB = { on: 0, x: 0, y: 0, r: 80, zoom: 2.3, wet: 0, hot: 0 };
function bubble(P, side) {
  // P: the spot the water lands on. side: how many canvas pixels to draw
  if (!bubM) {
    bubM = new T3.Mesh(
      new T3.PlaneGeometry(2, 2),
      new T3.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { uF: { value: null }, uC: { value: new T3.Vector4() }, uV: { value: new T3.Vector2() }, uK: { value: new T3.Vector4() } },
        vertexShader:
          'uniform vec4 uC;uniform vec2 uV;varying vec2 q;void main(){q=position.xy*1.16;vec2 p=uC.xy+q*uC.z*vec2(1.,-1.);gl_Position=vec4(p.x/uV.x*2.-1.,1.-p.y/uV.y*2.,0.,1.);}',
        // the rim fills with blue as the ground under the water gets soaked, and is orange while it burns
        fragmentShader: `uniform sampler2D uF;uniform vec4 uC,uK;varying vec2 q;void main(){float r=length(q),px=1./uC.z;if(r>1.15)discard;vec3 c=texture2D(uF,q*.5+.5).rgb;float a=1.;
 float an=atan(q.x,q.y)/6.28318;an=an<0.?an+1.:an;vec3 rim=mix(vec3(.17,.11,.17),mix(vec3(.20,.62,1.),vec3(.55,1.,.95),step(.97,uK.x)),step(an,uK.x));rim=mix(rim,vec3(1.,.42,.08),uK.y*step(uK.x,an));
 c=mix(c,rim,smoothstep(1.-9.*px,1.-7.5*px,r));c=mix(c,vec3(1.),smoothstep(1.-1.5*px,1.,r));a=1.-smoothstep(1.+1.*px,1.+2.5*px,r);float sh=.35*(1.-smoothstep(1.,1.14,r));gl_FragColor=vec4(c*a,a+sh*(1.-a));}`,
        blending: T3.CustomBlending,
        blendSrc: T3.OneFactor,
        blendDst: T3.OneMinusSrcAlphaFactor,
      }),
    );
    bubM.frustumCulled = false;
    bubS = new T3.Scene();
    bubS.add(bubM);
    bubC = new T3.PerspectiveCamera(10, 1, 20, 900);
  }
  const px = R.getPixelRatio(),
    cv = R.domElement;
  side = Math.min(side, cv.width, cv.height);
  if (!bubT || bubT.image.width != side) {
    if (bubT) bubT.dispose();
    bubT = new T3.FramebufferTexture(side, side);
    bubT.minFilter = bubT.magFilter = T3.LinearFilter;
    bubM.material.uniforms.uF.value = bubT;
    bubN = 0;
  }
  if (bubN++ % 2) return; // every other frame is enough
  bubC.position.copy(cam.position);
  bubC.lookAt(P[0], P[1] + 0.6, P[2]);
  bubC.fov = (Math.atan((Math.tan((cam.fov * Math.PI) / 360) * (BUB.r * 2)) / BUB.zoom / ch) * 360) / Math.PI;
  bubC.updateProjectionMatrix();
  bubC.updateMatrixWorld();
  const uS = spray.material.uniforms.uS,
    s0 = uS.value,
    sh = R.shadowMap.autoUpdate,
    s = side / px;
  uS.value = sparks.material.uniforms.uS.value = side / (2 * Math.tan((bubC.fov * Math.PI) / 360));
  LENS_.value = 1;
  R.shadowMap.autoUpdate = false;
  smoke.visible = false;
  R.setViewport(0, 0, s, s);
  R.setScissor(0, 0, s, s);
  R.setScissorTest(true);
  R.render(scene, bubC);
  R.copyFramebufferToTexture(new T3.Vector2(0, 0), bubT);
  R.setScissorTest(false);
  R.setViewport(0, 0, cw, ch);
  smoke.visible = true;
  R.shadowMap.autoUpdate = sh;
  LENS_.value = 0;
  uS.value = sparks.material.uniforms.uS.value = s0;
}
function showBubble() {
  const u = bubM.material.uniforms,
    k = BUB.on,
    e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); // pops out with a little overshoot
  u.uC.value.set(BUB.x, BUB.y, BUB.r * Math.max(0.01, e), 0);
  u.uV.value.set(cw, ch);
  u.uK.value.set(BUB.wet, BUB.hot, 0, 0);
  R.autoClear = false;
  R.render(bubS, bubC);
  R.autoClear = true;
}
function fit() {
  const [X0, Z0, X1, Z1] = L.area,
    mx0 = (X0 + X1) / 2,
    t = (TOP / innerHeight) * 2,
    b = (BOT / innerHeight) * 2;
  let lo = 30,
    hi = 900;
  const c = new T3.PerspectiveCamera(cam.fov, cam.aspect, 1, 1200),
    v = new T3.Vector3();
  const tryAt = (d, tz) => {
    c.position.set(mx0, Math.sin(view.pitch) * d + 2, tz + Math.cos(view.pitch) * d);
    c.lookAt(mx0, 2, tz);
    c.updateMatrixWorld();
    let mx = 0,
      ty = -9,
      by = 9;
    for (const [x, y, z] of [
      [X0, 3, Z0],
      [X1, 3, Z0],
      [X0, 1.5, Z1],
      [X1, 1.5, Z1],
      [mx0, -1, Z1],
    ]) {
      v.set(x, y, z).project(c);
      mx = Math.max(mx, Math.abs(v.x));
      ty = Math.max(ty, v.y);
      by = Math.min(by, v.y);
    }
    return { mx, ty, by };
  };
  let tz = 50;
  for (let i = 0; i < 34; i++) {
    const d = (lo + hi) / 2;
    let a = 20,
      z = 80;
    for (let j = 0; j < 18; j++) {
      tz = (a + z) / 2;
      const q = tryAt(d, tz);
      1 - t - q.ty > q.by + 1 - b ? (a = tz) : (z = tz);
    }
    const q = tryAt(d, tz);
    q.mx <= 1.005 && q.ty <= 1 - t && q.by >= -1 + b ? (hi = d) : (lo = d);
  }
  dist = hi;
  view.tx = mx0;
  view.tz = tz;
}
const V2 = new T3.Vector3(),
  proj = (x, y, z) => {
    V2.set(x, y, z).project(cam);
    return [((V2.x + 1) / 2) * cw, ((1 - V2.y) / 2) * ch];
  };
// where a screen point meets a level plane, used for sliding and for the little map
const PL = new T3.Raycaster(),
  flat = (x, y) => {
    PL.setFromCamera(new T3.Vector2((x / cw) * 2 - 1, 1 - (y / ch) * 2), cam);
    const o = PL.ray.origin,
      d = PL.ray.direction,
      t = (3 - o.y) / d.y;
    return [o.x + d.x * t, o.z + d.z * t];
  };
const bcam = () => {
  const p = cw / ch,
    h = $('shop').offsetHeight || ch * 0.5,
    vis = Math.max(0.3, 1 - h / ch);
  const d =
    1.45 *
    Math.max(58, 46 / Math.max(0.45, p * 1.0)) *
    (vis < 0.45 ? 1.12 : 1) *
    (S.kit.tower || S.bays.some((b) => b && ['heli', 'plane', 'dozer'].includes(b.t))
      ? 1.62
      : S.kit.saw || S.bays.some((b) => b && b.t == 'tender')
        ? 1.2
        : 1);
  cam.clearViewOffset();
  cam.setViewOffset(cw, ch, 0, h * 0.5 - ch * 0.03, cw, ch);
  cam.position.set(Math.sin(time * 0.06) * 4 + 3, d * 0.42, d * 0.92);
  cam.lookAt(0, 2.8, 1);
  cam.updateMatrixWorld();
};
