// Draw-call diet.
//
// Every untextured thing in the world (props, people, stalls, palms…) shares ONE
// material. Per-part colour, shine and glow live in vertex attributes instead, so:
//   • static scenery is merged into a few big chunks  (batchStatics)
//   • repeated props are drawn with instancing        (InstanceSystem)
//   • people/cars/critters are one mesh per moving part (bakeInPlace)
import * as THREE from 'three';

export const uTime = { value: 0 };

/** Standard material + vertex attribute aFx = (glow, sway, roughness, tintMask). */
function makeToyMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aFx;\nvarying vec2 vFx;\nuniform float uTime;')
      .replace('#include <color_vertex>', `
        vFx = aFx.xz;
        vColor = vec4( color, 1.0 );
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, aFx.w );
        #endif`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = position;
        if ( aFx.y > 0.0 ) {
          float ph = position.x * 0.35 + position.z * 0.27;
          transformed.x += ( sin( uTime * 1.5 + ph ) + 0.4 * sin( uTime * 3.7 + ph * 2.0 ) ) * aFx.y * 0.42;
          transformed.z += cos( uTime * 1.2 + ph ) * aFx.y * 0.26;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFx;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max( 0.12, vFx.y );')
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += diffuseColor.rgb * vFx.x * 1.6;
        float rim = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
        totalEmissiveRadiance += diffuseColor.rgb * rim * rim * rim * 0.32;`);
  };
  return mat;
}
export const toyMaterial = makeToyMaterial();

const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _nm = new THREE.Matrix3();
const _inv = new THREE.Matrix4();

class GeoBuilder {
  constructor(withUv = false) {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.fx = [];
    this.uv = withUv ? [] : null;
    this.idx = [];
    this.n = 0;
    this.cast = false;
  }

  add(geo, matrix, color, fx) {
    const p = geo.attributes.position;
    const nr = geo.attributes.normal;
    const vc = geo.attributes.color;
    const bf = geo.attributes.aFx; // already-baked geometry keeps its own look
    const uv = geo.attributes.uv;
    _nm.getNormalMatrix(matrix);
    const flip = matrix.determinant() < 0;
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      this.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(nr, i).applyMatrix3(_nm).normalize();
      this.nor.push(_v.x, _v.y, _v.z);
      if (this.uv) {
        this.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      } else {
        const k = vc ? 1 : 0;
        this.col.push(
          color.r * (k ? vc.getX(i) : 1),
          color.g * (k ? vc.getY(i) : 1),
          color.b * (k ? vc.getZ(i) : 1)
        );
        if (bf) this.fx.push(bf.getX(i) * 255, bf.getY(i) * 255, bf.getZ(i) * 255, bf.getW(i) * 255);
        else this.fx.push(fx[0] * 255, fx[1] * 255, fx[2] * 255, fx[3] * 255);
      }
    }
    const ix = geo.index;
    const count = ix ? ix.count : p.count;
    for (let i = 0; i < count; i += 3) {
      const a = ix ? ix.getX(i) : i;
      const b = ix ? ix.getX(i + 1) : i + 1;
      const c = ix ? ix.getX(i + 2) : i + 2;
      if (flip) this.idx.push(this.n + a, this.n + c, this.n + b);
      else this.idx.push(this.n + a, this.n + b, this.n + c);
    }
    this.n += p.count;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    if (this.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    } else {
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
      g.setAttribute('aFx', new THREE.BufferAttribute(new Uint8Array(this.fx), 4, true));
    }
    g.setIndex(this.n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    g.computeBoundingSphere();
    return g;
  }
}

function glowOf(mat) {
  if (mat.isMeshBasicMaterial) return 0.6;
  if (!mat.emissive) return 0;
  const lum = Math.max(mat.emissive.r, mat.emissive.g, mat.emissive.b) * mat.emissiveIntensity;
  return Math.min(1, lum * 0.55);
}

function colorOf(mat) {
  return mat.color ?? new THREE.Color(1, 1, 1);
}

/**
 * Merge every visible mesh under `root` into one geometry in root-local space.
 * opts.colors  {materialName|nodeName: hex}  recolour parts
 * opts.tint    [materialName]                parts that follow the instance colour
 * opts.skip    (obj) => bool                 leave a subtree out
 */
export function bakeGeometry(root, opts = {}) {
  const b = new GeoBuilder();
  root.updateMatrixWorld(true);
  _inv.copy(root.matrixWorld).invert();
  const inv = _inv.clone();
  const visit = (o) => {
    if (o !== root && (!o.visible || opts.skip?.(o))) return;
    if (o.isMesh && !Array.isArray(o.material)) {
      const mat = o.material;
      const override = opts.colors?.[o.name] ?? opts.colors?.[mat.name];
      const color = override !== undefined ? new THREE.Color(override) : colorOf(mat);
      const tint = opts.tint?.includes(mat.name) ? 1 : 0;
      b.add(o.geometry, _m.multiplyMatrices(inv, o.matrixWorld), tint ? new THREE.Color(1, 1, 1) : color, [
        opts.glow?.[mat.name] ?? glowOf(mat), 0, mat.roughness ?? 0.6, tint,
      ]);
    }
    for (const c of o.children) visit(c);
  };
  visit(root);
  return b.build();
}

/**
 * Collapse a model in place: each named pivot in `pivots` (and the root) ends up
 * holding exactly one merged mesh. Empty sockets survive, all other nodes go.
 */
export function bakeInPlace(root, pivots = [], opts = {}) {
  const pivotSet = new Set(pivots.map((n) => root.getObjectByName(n)).filter(Boolean));
  const keep = new Set((opts.keep ?? []).map((n) => root.getObjectByName(n)).filter(Boolean));
  const roots = [root, ...pivotSet];
  root.updateMatrixWorld(true);
  const baked = roots.map((r) =>
    bakeGeometry(r, { ...opts, skip: (o) => pivotSet.has(o) || keep.has(o) })
  );
  // Which nodes must survive: pivots, kept sockets and their ancestors
  const needed = new Set();
  for (const p of [...pivotSet, ...keep]) for (let o = p; o; o = o.parent) needed.add(o);
  const prune = (o) => {
    for (const c of [...o.children]) {
      if (needed.has(c)) prune(c);
      else if (!keep.has(o)) c.removeFromParent();
    }
  };
  prune(root);
  roots.forEach((r, i) => {
    if (!baked[i].index.count) return;
    const m = new THREE.Mesh(baked[i], toyMaterial);
    m.castShadow = true;
    m.receiveShadow = opts.receive ?? true;
    r.add(m);
  });
  return root;
}

/** Merge all non-dynamic scenery into spatial chunks. Anything under userData.dyn is left alone. */
export function batchStatics(scene, cell = 46) {
  scene.updateMatrixWorld(true);
  const buckets = new Map();
  const remove = [];
  const center = new THREE.Vector3();
  const visit = (o) => {
    if (o.userData.dyn || !o.visible) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.material.transparent) {
      const mat = o.material;
      const textured = Boolean(mat.map);
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      center.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const key = `${Math.floor(center.x / cell)},${Math.floor(center.z / cell)},${textured ? mat.uuid : 'toy'}`;
      let bk = buckets.get(key);
      if (!bk) buckets.set(key, (bk = { b: new GeoBuilder(textured), mat: textured ? mat : toyMaterial }));
      bk.b.add(o.geometry, o.matrixWorld, colorOf(mat), [glowOf(mat), 0, mat.roughness ?? 0.6, 0]);
      bk.b.cast ||= o.castShadow;
      remove.push(o);
    }
    for (const c of o.children) visit(c);
  };
  for (const c of scene.children) visit(c);
  for (const o of remove) o.removeFromParent();
  for (const { b, mat } of buckets.values()) {
    const m = new THREE.Mesh(b.build(), mat);
    m.castShadow = b.cast;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    scene.add(m);
  }
  // Drop now-empty groups
  for (const g of [...scene.children]) {
    if (g.isGroup && !g.userData.dyn && !g.children.length) g.removeFromParent();
  }
  return buckets.size;
}

const _frustum = new THREE.Frustum();
const _pv = new THREE.Matrix4();
const _sphere = new THREE.Sphere();

/** Draws thousands of props with one call per kind; far or off-screen ones cost nothing. */
export class InstanceSystem {
  constructor(scene) {
    this.scene = scene;
    this.kinds = new Map();
  }

  define(kind, geometry, { range = 80, shadow = true, material = toyMaterial, radius = 1.2, tinted = false } = {}) {
    this.kinds.set(kind, { geometry, range, shadow, material, radius, tinted, objs: [], mesh: null, cap: 0 });
  }

  add(kind, obj, color = null) {
    const k = this.kinds.get(kind);
    obj.userData.color = color === null ? null : new THREE.Color(color);
    k.objs.push(obj);
    return obj;
  }

  remove(kind, obj) {
    const list = this.kinds.get(kind).objs;
    const i = list.indexOf(obj);
    if (i >= 0) {
      list[i] = list[list.length - 1];
      list.pop();
    }
  }

  grow(k) {
    if (k.mesh) {
      k.mesh.removeFromParent();
      k.mesh.dispose();
    }
    k.cap = Math.max(16, Math.ceil(k.objs.length * 1.3));
    k.mesh = new THREE.InstancedMesh(k.geometry, k.material, k.cap);
    k.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (k.tinted) k.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    k.mesh.castShadow = k.shadow;
    k.mesh.receiveShadow = k.shadow;
    k.mesh.frustumCulled = false;
    this.scene.add(k.mesh);
  }

  update(camera, focus) {
    camera.updateMatrixWorld();
    _frustum.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const k of this.kinds.values()) {
      if (k.objs.length > k.cap) this.grow(k);
      if (!k.mesh) continue;
      const arr = k.mesh.instanceMatrix.array;
      const col = k.tinted ? k.mesh.instanceColor.array : null;
      const r2 = k.range * k.range;
      let n = 0;
      for (const o of k.objs) {
        if (!o.visible) continue;
        const dx = o.position.x - focus.x;
        const dz = o.position.z - focus.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > r2) continue;
        // Near things are always drawn so their shadows never pop
        if (d2 > 196) {
          _sphere.center.copy(o.position);
          _sphere.radius = k.radius * o.scale.y;
          if (!_frustum.intersectsSphere(_sphere)) continue;
        }
        o.updateMatrix();
        o.matrix.toArray(arr, n * 16);
        if (col) {
          const c = o.userData.color;
          col[n * 3] = c ? c.r : 1;
          col[n * 3 + 1] = c ? c.g : 1;
          col[n * 3 + 2] = c ? c.b : 1;
        }
        n++;
      }
      k.mesh.count = n;
      k.mesh.visible = n > 0;
      if (n) {
        const im = k.mesh.instanceMatrix;
        im.clearUpdateRanges();
        im.addUpdateRange(0, n * 16);
        im.needsUpdate = true;
        if (col) {
          const ic = k.mesh.instanceColor;
          ic.clearUpdateRanges();
          ic.addUpdateRange(0, n * 3);
          ic.needsUpdate = true;
        }
      }
    }
  }
}

/** All stall signs share one texture so they batch into a single draw per chunk. */
export class SignAtlas {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 2048;
    this.canvas.height = 1024;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.mat = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.5 });
    this.wood = new THREE.MeshStandardMaterial({ color: 0x5e3920, roughness: 0.7 });
    this.box = new THREE.BoxGeometry(2.5, 0.56, 0.1);
    this.count = 0;
    this.seen = new Map();
  }

  make(text, bg, fg) {
    const key = text + bg + fg;
    let slot = this.seen.get(key);
    if (slot === undefined) {
      slot = this.count++;
      this.seen.set(key, slot);
      const { ctx } = this;
      const x = (slot % 4) * 512;
      const y = Math.floor(slot / 4) * 128;
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, 512, 128);
      ctx.strokeStyle = '#5e3920';
      ctx.lineWidth = 12;
      ctx.strokeRect(x + 6, y + 6, 500, 116);
      ctx.fillStyle = fg;
      let px = 66;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      do ctx.font = `${px}px LilitaOne, sans-serif`;
      while (ctx.measureText(text).width > 455 && (px -= 3) > 20);
      ctx.fillText(text, x + 256, y + 68);
      this.tex.needsUpdate = true;
    }
    const u0 = (slot % 4) / 4;
    const v1 = 1 - Math.floor(slot / 4) / 8;
    const face = new THREE.PlaneGeometry(2.5, 0.56);
    const uv = face.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, u0 + uv.getX(i) / 4, v1 - (1 - uv.getY(i)) / 8);
    const sign = new THREE.Mesh(this.box, this.wood);
    sign.castShadow = true;
    const front = new THREE.Mesh(face, this.mat);
    front.position.z = 0.055;
    sign.add(front);
    return sign;
  }
}

/** Build one baked geometry from a list of primitive parts. */
export function kit(parts) {
  const g = new THREE.Group();
  for (const [geo, color, pos = [0, 0, 0], o = {}] of parts) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.6 });
    if (o.glow) {
      mat.emissive.set(color);
      mat.emissiveIntensity = o.glow;
    }
    mat.name = o.tint ? 'tint' : '';
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    if (o.rot) m.rotation.set(...o.rot);
    if (o.scale) m.scale.set(...o.scale);
    g.add(m);
  }
  return bakeGeometry(g, { tint: ['tint'] });
}
