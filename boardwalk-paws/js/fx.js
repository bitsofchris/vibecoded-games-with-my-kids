// Pooled effects: particles, confetti, tumbling chunks, rings, puddles and the
// zoomies rainbow. Everything is instanced, so a huge mess is still ~6 draw calls.
import * as THREE from 'three';
import { toyMaterial } from './batch.js';

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const _c = new THREE.Color();
const _o = new THREE.Object3D();

class Pool {
  constructor(scene, geo, mat, cap, { lit = false } = {}) {
    this.cap = cap;
    this.next = 0;
    this.items = Array.from({ length: cap }, () => ({
      life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, s: 1, g: 12, drag: 0, floor: -99, grow: 0,
    }));
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < cap; i++) {
      this.mesh.setMatrixAt(i, HIDDEN);
      this.mesh.setColorAt(i, _c.set(0xffffff));
    }
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = lit;
    this.mesh.visible = false;
    this.live = 0;
    scene.add(this.mesh);
  }

  spawn(color) {
    const i = this.next;
    this.next = (i + 1) % this.cap;
    this.mesh.setColorAt(i, _c.set(color));
    this.mesh.instanceColor.needsUpdate = true;
    const p = this.items[i];
    p.rx = p.ry = p.rz = p.wx = p.wy = p.wz = p.drag = p.grow = 0;
    p.floor = -99;
    return p;
  }

  update(dt) {
    let live = 0;
    for (let i = 0; i < this.cap; i++) {
      const p = this.items[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        this.mesh.setMatrixAt(i, HIDDEN);
        live++; // one more upload to hide it
        continue;
      }
      live++;
      p.vy -= p.g * dt;
      if (p.drag) {
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        p.vz *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < p.floor) {
        p.y = p.floor;
        if (p.vy < -1.4) {
          p.vy *= -0.42;
          p.vx *= 0.65;
          p.vz *= 0.65;
        } else {
          p.vx = p.vy = p.vz = 0;
          p.wx *= 0.8;
          p.wy *= 0.8;
          p.wz *= 0.8;
        }
      }
      p.rx += p.wx * dt;
      p.ry += p.wy * dt;
      p.rz += p.wz * dt;
      const t = p.life / p.max;
      _o.position.set(p.x, p.y, p.z);
      _o.rotation.set(p.rx, p.ry, p.rz);
      _o.scale.setScalar(p.s * (p.grow ? 1 + (1 - t) * p.grow : 1) * Math.min(1, t * 2.4));
      _o.updateMatrix();
      this.mesh.setMatrixAt(i, _o.matrix);
    }
    this.mesh.visible = live > 0;
    if (live) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export const CONFETTI = [0xff5d57, 0xffd447, 0x18b7b4, 0xff7eb9, 0x70e000, 0x9b5de5, 0x00bbf9];
const pick = (a) => a[(Math.random() * a.length) | 0];

export class Fx {
  constructor(scene) {
    this.scene = scene;
    this.dots = new Pool(scene, new THREE.IcosahedronGeometry(0.1, 1), new THREE.MeshBasicMaterial(), 420);
    this.flakes = new Pool(
      scene, new THREE.PlaneGeometry(0.2, 0.13), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 320
    );
    const chunk = new THREE.IcosahedronGeometry(0.15, 0);
    const n = chunk.attributes.position.count;
    chunk.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const fx = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) fx.set([0, 0, 120, 255], i * 4);
    chunk.setAttribute('aFx', new THREE.BufferAttribute(fx, 4, true));
    this.chunks = new Pool(scene, chunk, toyMaterial, 180, { lit: true });

    // Expanding rings & flat puddles (transparent, small pools)
    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.8, 1, 36).rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.visible = false;
      m.userData.dyn = true;
      scene.add(m);
      this.rings.push({ m, age: 1, max: 1, a: 0, b: 1, o: 1 });
    }
    this.ringNext = 0;
    this.puddles = [];
    this.puddleNext = 0;
    this.puddleGeo = new THREE.CircleGeometry(0.5, 18).rotateX(-Math.PI / 2);

    this.buildRainbow();
  }

  burst(pos, color, count = 10, speed = 4.2) {
    for (let i = 0; i < count; i++) {
      const p = this.dots.spawn(color);
      const a = Math.random() * 6.283;
      const v = (0.4 + Math.random() * 0.8) * speed;
      p.x = pos.x;
      p.y = pos.y;
      p.z = pos.z;
      p.vx = Math.cos(a) * v;
      p.vy = 1.8 + Math.random() * speed;
      p.vz = Math.sin(a) * v;
      p.g = 12;
      p.s = 0.7 + Math.random() * 0.9;
      p.life = p.max = 0.5 + Math.random() * 0.35;
    }
  }

  /** Cartoon dust puffs that swell and vanish. */
  dust(pos, count = 4, size = 1, color = 0xfff3d6) {
    for (let i = 0; i < count; i++) {
      const p = this.dots.spawn(color);
      const a = Math.random() * 6.283;
      p.x = pos.x + Math.cos(a) * 0.2 * size;
      p.y = pos.y + 0.12;
      p.z = pos.z + Math.sin(a) * 0.2 * size;
      p.vx = Math.cos(a) * 1.5 * size;
      p.vy = 0.5 + Math.random();
      p.vz = Math.sin(a) * 1.5 * size;
      p.g = -0.6;
      p.drag = 3;
      p.s = (0.9 + Math.random()) * size;
      p.grow = 1.2;
      p.life = p.max = 0.32 + Math.random() * 0.22;
    }
  }

  confetti(pos, count = 40, speed = 7) {
    for (let i = 0; i < count; i++) {
      const p = this.flakes.spawn(pick(CONFETTI));
      const a = Math.random() * 6.283;
      const v = Math.random() * speed * 0.7;
      p.x = pos.x;
      p.y = pos.y;
      p.z = pos.z;
      p.vx = Math.cos(a) * v;
      p.vy = speed * (0.6 + Math.random() * 0.8);
      p.vz = Math.sin(a) * v;
      p.g = 9;
      p.drag = 1.7;
      p.wx = (Math.random() - 0.5) * 22;
      p.wy = (Math.random() - 0.5) * 22;
      p.s = 0.9 + Math.random() * 0.8;
      p.life = p.max = 1.4 + Math.random() * 1.2;
    }
  }

  chunk(pos, color, vx, vy, vz, size, floor) {
    const p = this.chunks.spawn(color);
    p.x = pos.x;
    p.y = pos.y;
    p.z = pos.z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.g = 16;
    p.wx = (Math.random() - 0.5) * 16;
    p.wy = (Math.random() - 0.5) * 16;
    p.wz = (Math.random() - 0.5) * 16;
    p.s = size;
    p.floor = floor;
    p.life = p.max = 1.5 + Math.random() * 0.8;
  }

  firework(pos, color) {
    const alt = pick(CONFETTI);
    for (let i = 0; i < 60; i++) {
      const p = this.dots.spawn(i % 4 ? color : alt);
      const u = Math.random() * 2 - 1;
      const a = Math.random() * 6.283;
      const r = Math.sqrt(1 - u * u);
      const v = 11 + Math.random() * 3;
      p.x = pos.x;
      p.y = pos.y;
      p.z = pos.z;
      p.vx = Math.cos(a) * r * v;
      p.vy = u * v;
      p.vz = Math.sin(a) * r * v;
      p.g = 4;
      p.drag = 1.9;
      p.s = 2.4;
      p.life = p.max = 1.2 + Math.random() * 0.5;
    }
  }

  ring(x, y, z, from, to, time = 0.5, color = 0xffffff, opacity = 0.75) {
    const r = this.rings[this.ringNext];
    this.ringNext = (this.ringNext + 1) % this.rings.length;
    r.m.position.set(x, y, z);
    r.m.material.color.set(color);
    r.m.visible = true;
    r.age = 0;
    r.max = time;
    r.a = from;
    r.b = to;
    r.o = opacity;
  }

  puddle(x, y, z, color) {
    let m = this.puddles[this.puddleNext];
    if (!m) {
      m = new THREE.Mesh(
        this.puddleGeo,
        new THREE.MeshStandardMaterial({ roughness: 0.15, transparent: true, opacity: 0.8, depthWrite: false })
      );
      m.userData.dyn = true;
      this.puddles[this.puddleNext] = m;
      this.scene.add(m);
    }
    this.puddleNext = (this.puddleNext + 1) % 14;
    m.material.color.set(color);
    m.position.set(x, y, z);
    m.scale.set(0.8 + Math.random() * 0.6, 1, 0.8 + Math.random() * 0.6);
    m.visible = true;
  }

  buildRainbow() {
    this.trailN = 26;
    const bands = [0xff4d4d, 0xff9f1c, 0xffe14d, 0x4ade5b, 0x35b8ff, 0xa66bff];
    this.bandN = bands.length;
    const verts = this.trailN * (bands.length * 2);
    const pos = new Float32Array(verts * 3);
    const col = new Float32Array(verts * 3);
    const idx = [];
    for (let i = 0; i < this.trailN; i++) {
      for (let b = 0; b < bands.length; b++) {
        _c.set(bands[b]);
        for (let e = 0; e < 2; e++) {
          const v = (i * bands.length * 2 + b * 2 + e) * 3;
          col[v] = _c.r;
          col[v + 1] = _c.g;
          col[v + 2] = _c.b;
        }
        if (i < this.trailN - 1) {
          const q = i * bands.length * 2 + b * 2;
          const r = q + bands.length * 2;
          idx.push(q, q + 1, r, q + 1, r + 1, r);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    this.rainbow = new THREE.Mesh(
      g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.rainbow.frustumCulled = false;
    this.rainbow.visible = false;
    this.rainbow.userData.dyn = true;
    this.scene.add(this.rainbow);
    this.trail = [];
    this.trailT = 0;
  }

  updateRainbow(dt, on, pos, yaw, size) {
    this.trailT -= dt;
    if (on) {
      const head = { x: pos.x, y: pos.y + 0.1, z: pos.z, rx: Math.cos(yaw), rz: -Math.sin(yaw), s: size };
      if (this.trailT <= 0 || !this.trail.length) {
        this.trailT = 0.03;
        this.trail.unshift(head);
        if (this.trail.length > this.trailN) this.trail.pop();
      } else this.trail[0] = head;
    } else if (this.trail.length && this.trailT <= 0) {
      this.trailT = 0.02;
      this.trail.pop();
    }
    this.rainbow.visible = this.trail.length > 1;
    if (!this.rainbow.visible) return;
    const arr = this.rainbow.geometry.attributes.position.array;
    let v = 0;
    for (let i = 0; i < this.trailN; i++) {
      const t = this.trail[Math.min(i, this.trail.length - 1)];
      const taper = 1 - i / this.trailN;
      for (let b = 0; b < this.bandN; b++) {
        for (let e = 0; e < 2; e++) {
          // stacked like a real rainbow: standing up, curling with the run
          const h = ((b + e) / this.bandN) * 0.75 * t.s;
          arr[v++] = t.x;
          arr[v++] = t.y + (0.75 * t.s - h) * taper + (1 - taper) * 0.3 + Math.sin(i * 0.6 - this.clock * 9) * 0.07;
          arr[v++] = t.z;
        }
      }
    }
    this.rainbow.geometry.attributes.position.needsUpdate = true;
  }

  clock = 0;

  update(dt) {
    this.clock += dt;
    this.dots.update(dt);
    this.flakes.update(dt);
    this.chunks.update(dt);
    for (const r of this.rings) {
      if (!r.m.visible) continue;
      r.age += dt;
      const k = r.age / r.max;
      if (k >= 1) {
        r.m.visible = false;
        continue;
      }
      r.m.scale.setScalar(r.a + (r.b - r.a) * (1 - (1 - k) * (1 - k)));
      r.m.material.opacity = (1 - k) * r.o;
    }
  }
}
