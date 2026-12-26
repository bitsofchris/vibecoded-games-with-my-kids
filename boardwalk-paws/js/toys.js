import * as THREE from 'three';
import { bakeGeometry, kit, toyMaterial } from './batch.js';
import { CONFETTI } from './fx.js';
import { getExpandedTerrainY } from './world_expansion.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const T = THREE;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function emojiSprite(emoji, size = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = '92px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(emoji, 64, 70);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  s.scale.setScalar(size);
  return s;
}

// [x, z] → [x, z], how high the arc goes
const CANNONS = [
  [22, 3.6, 12, -62, 24],
  [-70, 3.4, -160, -18, 34],
  [70, 3.4, 140, -8, 26],
  [0, 30.4, 40, 38, 18],
  [-30, -62, -110, -52, 28],
  [14, -111, 0, -176, 26],
  [-104, -46, -40, 9.4, 30],
  [132, -14, 36, -1, 28],
  [12, -172, 0, 27, 60],
  [-168, -34, -135, -112, 26],
  [100, -118, 30, -90, 28],
];

const POWERS = {
  giant: { emoji: '🦖', color: 0xff4d5e, time: 16 },
  zoom: { emoji: '⚡', color: 0xffd23f, time: 10 },
  float: { emoji: '🪶', color: 0x7ad7ff, time: 16 },
};
const POWER_SPOTS = [
  ['giant', -8, -1.5], ['zoom', 36, 2.5], ['float', -40, 1], ['float', 2, 22], ['giant', 26, -70], ['zoom', -32, -98], ['giant', -20, -21], ['zoom', -95, -22], ['float', -150, -92],
  ['giant', -112, -122], ['float', 118, -30], ['giant', 146, -28], ['zoom', 120, -100], ['giant', -14, -168], ['float', 20, -190], ['zoom', 6, 9.5],
];
const BALLOON_SPOTS = [
  [-12, 4.6], [13, 4.6], [-46, 4.4], [44, -1.5], [-66, -2], [66, 0], [5.5, 29], [-24, -58], [24, -58], [-38, -104], [38, -106], [6, -140], [-100, -14], [-118, -48], [-158, -8], [-150, -128], [126, -2], [148, -40], [168, -14], [-18, -160], [18, -204],
];

/** Everything that was not in the first version of the town: cannons, power bubbles, balloons, bowling, fireworks, dancing, a UFO and a very big duck. */
export class Toys {
  constructor(world, player, models, emit) {
    this.w = world;
    this.player = player;
    this.emit = emit;
    this.fx = world.fx;
    this.power = { giant: 0, zoom: 0, float: 0 };
    this.time = 0;
    this.shows = [];
    this.stompTimer = 0;
    this.buildCannons();
    this.buildBubbles();
    this.buildBalloons();
    this.buildPins();
    this.buildRockets();
    this.buildBoombox();
    this.buildUfo();
    this.buildDuck(models);
  }

  mesh(geo, x, y, z, range = 110) {
    const m = new T.Mesh(geo, toyMaterial);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    m.userData.dyn = true;
    this.w.scene.add(m);
    this.w.cullables.push({ obj: m, range });
    return m;
  }

  ground(x, z) {
    return this.w.getFloorYAt(x, z, 1);
  }

  // ---------- cannons ----------
  buildCannons() {
    const barrel = kit([
      [new T.CylinderGeometry(0.62, 0.8, 2.5, 20, 1, true).translate(0, 0.75, 0), 0xe63950, [0, 0, 0], { rough: 0.35 }],
      [new T.CylinderGeometry(0.5, 0.5, 2.4, 20).translate(0, 0.7, 0), 0x2b2140, [0, 0, 0]],
      [new T.TorusGeometry(0.66, 0.13, 10, 24).rotateX(Math.PI / 2), 0xffd447, [0, 2.0, 0], { rough: 0.25 }],
      [new T.TorusGeometry(0.77, 0.09, 8, 24).rotateX(Math.PI / 2), 0xffffff, [0, 0.9, 0], { rough: 0.3 }],
      [new T.SphereGeometry(0.8, 20, 12), 0xe63950, [0, -0.45, 0], { rough: 0.35 }],
      [new T.CylinderGeometry(0.04, 0.04, 0.5, 6), 0xfff2c4, [0, -0.9, -0.62], { rot: [0.8, 0, 0] }],
    ]);
    const cart = kit([
      [new T.BoxGeometry(0.22, 0.8, 1.7), 0x2ec4b6, [-0.86, 0.75, 0], { rough: 0.5 }],
      [new T.BoxGeometry(0.22, 0.8, 1.7), 0x2ec4b6, [0.86, 0.75, 0], { rough: 0.5 }],
      ...[-1.04, 1.04].flatMap((x) => [
        [new T.CylinderGeometry(0.56, 0.56, 0.16, 18).rotateZ(Math.PI / 2), 0xffb703, [x, 0.56, 0.1], { rough: 0.5 }],
        [new T.CylinderGeometry(0.2, 0.2, 0.2, 12).rotateZ(Math.PI / 2), 0xffffff, [x, 0.56, 0.1], { rough: 0.4 }],
      ]),
      [new T.CylinderGeometry(1.9, 1.9, 0.05, 28), 0xffe27a, [0, 0.03, 0], { rough: 0.8 }],
      [new T.CylinderGeometry(1.6, 1.6, 0.06, 28), 0xff6b81, [0, 0.035, 0], { rough: 0.8 }],
    ]);
    this.cannons = CANNONS.map(([x, z, tx, tz, height]) => {
      const y = this.ground(x, z);
      const yaw = Math.atan2(tx - x, tz - z);
      const base = this.mesh(cart, x, y, z, 130);
      base.rotation.y = yaw;
      const tube = this.mesh(barrel, x, y + 1.15, z, 130);
      tube.rotation.set(0.62, yaw, 0, 'YXZ');
      this.w.addStaticCylinder(x, y + 1.1, z, 1.1, 0.8);
      const icon = emojiSprite('💥', 1.1);
      icon.position.set(x, y + 4.1, z);
      icon.userData.dyn = true;
      this.w.scene.add(icon);
      this.w.cullables.push({ obj: icon, range: 45 });
      return { pos: V(x, y, z), to: V(tx, this.ground(tx, tz), tz), yaw, tube, icon, height, fuse: 0, cool: 0, kick: 0 };
    });
  }

  updateCannons(dt) {
    const p = this.player;
    for (const c of this.cannons) {
      c.cool = Math.max(0, c.cool - dt);
      c.icon.position.y = c.pos.y + 4.1 + Math.sin(this.time * 3) * 0.15;
      if (c.kick > 0) {
        c.kick = Math.max(0, c.kick - dt * 2.2);
        c.tube.scale.y = 1 + Math.sin(c.kick * 12) * 0.22 * c.kick;
      }
      if (c.fuse > 0) {
        c.fuse -= dt;
        const s = 1 + Math.sin(this.time * 45) * 0.05;
        c.tube.scale.set(s, 2 - s, s);
        if (Math.random() < 0.5) this.fx.burst(V(c.pos.x - Math.sin(c.yaw) * 0.8, c.pos.y + 0.5, c.pos.z - Math.cos(c.yaw) * 0.8), 0xffe66d, 1, 2);
        p.pos.set(c.pos.x, c.pos.y + 1.0, c.pos.z);
        p.prev.copy(p.pos);
        p.group.visible = false;
        if (c.fuse <= 0) this.fire(c);
        continue;
      }
      if (c.cool <= 0 && !p.car && !p.flight && !p.lift && Math.abs(p.pos.y - c.pos.y) < 2.4 && flat(p.pos, c.pos) < 1.35 + p.size * 0.2) {
        c.fuse = 0.85;
        p.lift = V(c.pos.x, c.pos.y + 1, c.pos.z);
        this.emit('sound', c.pos, 'fuse');
      }
    }
  }

  fire(c) {
    const p = this.player;
    p.lift = null;
    p.group.visible = true;
    c.cool = 3;
    c.kick = 1;
    c.tube.scale.set(1, 1, 1);
    const from = c.pos.clone().add(V(Math.sin(c.yaw) * 1.3, 2.6, Math.cos(c.yaw) * 1.3));
    const dist = flat(from, c.to);
    p.flight = { from, to: c.to.clone().add(V(0, 0.5, 0)), t: 0, time: 1.5 + dist / 55 + c.height / 60, height: c.height };
    p.pos.copy(from);
    p.prev.copy(from);
    this.fx.dust(from, 14, 2.4);
    this.fx.confetti(from, 40, 9);
    this.emit('cannon', from);
  }

  // ---------- power bubbles ----------
  buildBubbles() {
    const geo = new T.SphereGeometry(0.75, 20, 14);
    this.bubbles = POWER_SPOTS.map(([type, x, z], i) => {
      const P = POWERS[type];
      const g = new T.Group();
      const mat = (P.mat ??= new T.MeshStandardMaterial({ color: P.color, emissive: P.color, emissiveIntensity: 0.35, transparent: true, opacity: 0.42, roughness: 0.08, depthWrite: false }));
      const ball = new T.Mesh(geo, mat);
      const s = emojiSprite(P.emoji, 1.05);
      s.renderOrder = 3;
      g.add(ball, s);
      const y = this.ground(x, z) + 1.0;
      g.position.set(x, y, z);
      g.userData.dyn = true;
      this.w.scene.add(g);
      const b = { type, g, ball, y, x, z, off: 0, phase: i };
      return b;
    });
  }

  updateBubbles(dt) {
    const p = this.player;
    for (const b of this.bubbles) {
      const d = Math.hypot(b.x - p.pos.x, b.z - p.pos.z);
      if (b.off > 0) {
        b.off -= dt;
        b.g.visible = false;
        continue;
      }
      b.g.visible = d < 85;
      if (!b.g.visible) continue;
      b.g.position.y = b.y + Math.sin(this.time * 2 + b.phase) * 0.16;
      const s = 1 + Math.sin(this.time * 3.1 + b.phase) * 0.05;
      b.ball.scale.set(s, 2 - s, s);
      if (d < 1.15 + p.size * 0.4 && Math.abs(p.pos.y + 0.5 * p.size - b.g.position.y) < 1.6 + p.size * 0.3 && !p.flight && !p.lift) {
        b.off = 26;
        this.fx.burst(b.g.position, POWERS[b.type].color, 18, 5);
        this.fx.ring(b.x, b.y - 0.9, b.z, 0.4, 3.4, 0.5, POWERS[b.type].color, 0.8);
        if (p.car && b.type !== 'zoom') this.emit('hopout', p.pos);
        this.givePower(b.type);
      }
    }
  }

  givePower(type, time = POWERS[type].time) {
    this.power[type] = time;
    if (type === 'giant') this.player.sizeGoal = 3;
    if (type === 'zoom') this.player.boost = 1.7;
    if (type === 'float') this.player.floaty = true;
    this.emit(type, this.player.pos);
  }

  updatePowers(dt) {
    const p = this.player;
    for (const k in this.power) {
      if (this.power[k] <= 0) continue;
      this.power[k] -= dt;
      if (this.power[k] > 0) continue;
      this.power[k] = 0;
      if (k === 'giant') {
        p.sizeGoal = 1;
        this.fx.dust(p.pos, 16, 3);
        this.emit('sound', p.pos, 'shrink');
      }
      if (k === 'zoom') p.boost = 1;
      if (k === 'float') p.floaty = false;
    }
    // Giant feet make everything nearby jump
    if (p.size > 1.8 && p.grounded && p.speed > 2) {
      this.stompTimer -= dt;
      if (this.stompTimer <= 0) {
        this.stompTimer = 0.34;
        this.stomp(0.8);
      }
    }
  }

  stomp(power) {
    const p = this.player;
    this.fx.dust(p.pos, 5, 2);
    this.fx.ring(p.pos.x, p.pos.y + 0.06, p.pos.z, 0.5, 3 + power * 2, 0.4, 0xffffff, 0.4);
    this.w.applyAreaImpulse(p.pos.clone().add(V(0, 0.4, 0)), p.forward(), 2.6 + power * 2, 9 * power, 5 * power, false);
    this.emit('stomp', p.pos, power);
  }

  // ---------- balloons ----------
  buildBalloons() {
    const geo = kit([
      [new T.SphereGeometry(0.42, 16, 12), 0xffffff, [0, 0, 0], { rough: 0.12, scale: [1, 1.18, 1], tint: 1, glow: 0.12 }],
      [new T.ConeGeometry(0.09, 0.12, 8), 0xffffff, [0, -0.52, 0], { tint: 1 }],
      [new T.CylinderGeometry(0.012, 0.012, 1.7, 4), 0xffffff, [0, -1.4, 0]],
    ]);
    this.w.inst.define('balloon', geo, { range: 95, radius: 2, tinted: true });
    this.balloons = [];
    BALLOON_SPOTS.forEach(([x, z], i) => {
      const y = this.ground(x, z);
      for (let k = 0; k < 3; k++) {
        const o = new T.Object3D();
        const a = k * 2.1 + i;
        o.position.set(x + Math.cos(a) * 0.55, y + 2.05 + k * 0.45, z + Math.sin(a) * 0.55);
        const color = CONFETTI[(i + k * 2) % CONFETTI.length];
        this.w.inst.add('balloon', o, color);
        this.balloons.push({ o, home: o.position.clone(), color, off: 0, phase: a });
      }
    });
  }

  popBalloon(b) {
    b.off = 45;
    b.o.visible = false;
    this.fx.burst(b.o.position, b.color, 12, 5);
    this.fx.confetti(b.o.position, 8, 4);
    this.w.mischief('balloon', b.o.position);
  }

  updateBalloons(dt) {
    const p = this.player;
    const cy = p.pos.y + 0.5 * p.size;
    const r = 0.95 + p.size * 0.35 + (p.car ? 1.2 : 0);
    for (const b of this.balloons) {
      if (b.off > 0) {
        b.off -= dt;
        if (b.off <= 0) {
          if (flat(b.home, p.pos) < 18) b.off = 5;
          else b.o.visible = true;
        }
        continue;
      }
      const d = flat(b.home, p.pos);
      if (d > 95) continue;
      b.o.position.set(b.home.x + Math.sin(this.time * 1.1 + b.phase) * 0.12, b.home.y + Math.sin(this.time * 1.7 + b.phase) * 0.08, b.home.z);
      b.o.rotation.z = Math.sin(this.time * 1.1 + b.phase) * 0.12;
      if (d < r && Math.abs(b.o.position.y - cy) < r + 0.25) this.popBalloon(b);
    }
    for (const prop of this.w.props) {
      if (prop.thrown <= 0) continue;
      for (const b of this.balloons) if (b.off <= 0 && b.o.position.distanceToSquared(prop.mesh.position) < 0.8) this.popBalloon(b);
    }
  }

  /** Pounces and barks pop balloons too. */
  shock(pos, radius) {
    for (const b of this.balloons) if (b.off <= 0 && b.o.position.distanceTo(pos) < radius) this.popBalloon(b);
    for (const r of this.rockets) if (r.cool <= 0 && r.pos.distanceTo(pos) < radius + 0.6) this.lightRocket(r);
  }

  // ---------- bowling ----------
  buildPins() {
    this.pins = [];
    const { RAPIER } = this.w;
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k <= row; k++) {
        const col = RAPIER.ColliderDesc.cylinder(0.75, 0.2).setFriction(0.4).setRestitution(0.3);
        this.pins.push(this.w.createDynamicProp('pin', col, 56 + row * 0.75, 0.6 + 0.76, 1.5 + (k - row / 2) * 0.8, 0, 0.35, 0.5, 0.6));
      }
    }
    this.pinPos = V(57, 0.6, 1.5);
    this.pinTimer = 0;
    this.w.spawnBeachBall(46, 1.3, 1.5);
  }

  updatePins(dt) {
    if (this.pinTimer > 0) {
      this.pinTimer -= dt;
      const down = this.pins.filter((p) => p.tipped).length;
      if (down === this.pins.length && !this.struck) {
        this.struck = true;
        this.pinTimer = 3.5;
        this.fx.confetti(this.pinPos.clone().setY(2.5), 80, 9);
        this.w.spill(this.pinPos.clone().setY(1.6), 6, 5);
        this.w.mischief('strike', this.pinPos.clone().setY(2.4));
      }
      if (this.pinTimer <= 0) {
        for (const p of this.pins) if (!p.held) this.w.resetProp(p);
        this.struck = false;
      }
    }
    else if (this.pins.some((p) => p.tipped)) this.pinTimer = 9;
  }

  // ---------- fireworks ----------
  buildRockets() {
    const geo = kit([
      [new T.BoxGeometry(1.5, 0.7, 1.0), 0x7b4dff, [0, 0.35, 0], { rough: 0.6 }],
      [new T.BoxGeometry(1.56, 0.16, 1.06), 0xffd447, [0, 0.62, 0]],
      ...[-0.45, 0, 0.45].flatMap((x, i) => [
        [new T.CylinderGeometry(0.15, 0.15, 0.95, 12), [0xff5d57, 0xffffff, 0x18b7b4][i], [x, 1.0, 0], { rough: 0.4 }],
        [new T.ConeGeometry(0.2, 0.36, 12), [0xffd447, 0xff5d57, 0xff7eb9][i], [x, 1.62, 0], { rough: 0.4 }],
      ]),
    ]);
    this.rockets = [[-6.6, 30.4], [34, -60], [-162, -4], [-70, 9.4], [20, -168], [136, 4]].map(([x, z]) => {
      const y = this.ground(x, z);
      const m = this.mesh(geo, x, y, z);
      this.w.addStaticBox(x, y + 0.6, z, 0.72, 0.6, 0.48);
      return { pos: V(x, y, z), mesh: m, cool: 0 };
    });
  }

  lightRocket(r) {
    if (r.cool > 0) return;
    r.cool = 9;
    for (let i = 0; i < 8; i++) this.shows.push({ t: 0.15 + i * 0.5, r, i, up: false });
    this.emit('firework', r.pos);
  }

  updateRockets(dt) {
    for (const r of this.rockets) {
      if (r.cool > 0) {
        r.cool -= dt;
        r.mesh.rotation.z = r.cool > 5 ? Math.sin(this.time * 40) * 0.03 : 0;
      }
    }
    for (let i = this.shows.length - 1; i >= 0; i--) {
      const s = this.shows[i];
      s.t -= dt;
      if (!s.up && s.t <= 0) {
        s.up = true;
        s.t = 0.62;
        s.from = s.r.pos.clone().add(V(((s.i % 3) - 1) * 0.45, 1.8, 0));
        const f = this.player.forward();
        s.to = s.from.clone().add(V(f.x * 24 + (Math.random() - 0.5) * 18, 6 + Math.random() * 4, f.z * 24 + (Math.random() - 0.5) * 18));
        this.fx.dust(s.from, 4, 1.4);
        this.emit('sound', s.from, 'whistle');
      } else if (s.up) {
        const k = 1 - Math.max(0, s.t) / 0.62;
        this.fx.burst(s.from.clone().lerp(s.to, k), 0xffe9a0, 2, 1);
        if (s.t <= 0) {
          this.shows.splice(i, 1);
          this.fx.firework(s.to, CONFETTI[s.i % CONFETTI.length]);
          this.emit('sound', s.to, 'firework');
        }
      }
    }
  }

  // ---------- dance party ----------
  buildBoombox() {
    const geo = kit([
      [new T.BoxGeometry(2.3, 1.15, 0.7), 0x2b2140, [0, 0.72, 0], { rough: 0.35 }],
      [new T.BoxGeometry(2.36, 0.1, 0.76), 0xff5fa2, [0, 1.3, 0], { glow: 0.3 }],
      [new T.BoxGeometry(2.36, 0.1, 0.76), 0xff5fa2, [0, 0.17, 0], { glow: 0.3 }],
      ...[-0.68, 0.68].flatMap((x) => [
        [new T.CylinderGeometry(0.42, 0.42, 0.08, 24).rotateX(Math.PI / 2), 0xd8e2ea, [x, 0.72, 0.36], { rough: 0.25 }],
        [new T.CylinderGeometry(0.33, 0.33, 0.1, 24).rotateX(Math.PI / 2), 0x18b7b4, [x, 0.72, 0.37], { glow: 0.4 }],
        [new T.SphereGeometry(0.13, 12, 8), 0xffd447, [x, 0.72, 0.42], { glow: 0.5 }],
      ]),
      [new T.BoxGeometry(0.5, 0.3, 0.06), 0x9dffcb, [0, 0.9, 0.36], { glow: 0.7 }],
      ...[0xff5d57, 0xffd447, 0x70e000].map((c, i) => [new T.BoxGeometry(0.12, 0.12, 0.08), c, [-0.17 + i * 0.17, 0.58, 0.37], { glow: 0.6 }]),
      [new T.TorusGeometry(0.62, 0.06, 8, 20, Math.PI), 0xd8e2ea, [0, 1.33, 0], { rough: 0.25 }],
    ]);
    this.boxes = [[11.5, -3.6], [-20, -100]].map(([x, z]) => {
      const y = this.ground(x, z);
      const m = this.mesh(geo, x, y, z);
      this.w.addStaticBox(x, y + 0.7, z, 1.15, 0.7, 0.36);
      return { pos: V(x, y, z), mesh: m };
    });
    this.noteTimer = 0;
  }

  startParty(box) {
    this.w.partyTimer = 14;
    this.w.partyPos.copy(box.pos);
    this.partyBox = box;
    this.fx.confetti(box.pos.clone().add(V(0, 2, 0)), 70, 8);
    this.emit('party', box.pos);
  }

  updateParty(dt) {
    const b = this.partyBox;
    if (!b) return;
    const on = this.w.partyTimer > 0;
    const beat = on ? Math.abs(Math.sin(this.time * 8.8)) : 0;
    b.mesh.scale.set(1 + beat * 0.06, 1 + beat * 0.13, 1 + beat * 0.06);
    if (!on) {
      this.partyBox = null;
      this.emit('partyend', b.pos);
      return;
    }
    this.noteTimer -= dt;
    if (this.noteTimer <= 0) {
      this.noteTimer = 0.36;
      const c = CONFETTI[(Math.random() * 7) | 0];
      this.fx.ring(b.pos.x, b.pos.y + 0.05, b.pos.z, 0.6, 9, 0.9, c, 0.3);
      this.fx.burst(b.pos.clone().add(V((Math.random() - 0.5) * 8, 2.6, (Math.random() - 0.5) * 5)), c, 8, 3.4);
    }
  }

  // ---------- UFO ----------
  buildUfo() {
    this.ufo = V(-165, getExpandedTerrainY(-165, -60), -60);
    this.saucer = this.mesh(kit([
      [new T.SphereGeometry(3.4, 32, 12), 0xb9c6e8, [0, 0, 0], { rough: 0.2, scale: [1, 0.26, 1] }],
      [new T.TorusGeometry(3.15, 0.22, 8, 36).rotateX(Math.PI / 2), 0x7b4dff, [0, 0, 0], { rough: 0.3, glow: 0.3 }],
      [new T.SphereGeometry(1.45, 24, 12, 0, TAU, 0, Math.PI / 2), 0x9dffcb, [0, 0.62, 0], { glow: 0.45, rough: 0.1 }],
      ...Array.from({ length: 10 }, (_, i) => [new T.SphereGeometry(0.22, 10, 8), CONFETTI[i % 7], [Math.cos(i * 0.628) * 2.65, -0.48, Math.sin(i * 0.628) * 2.65], { glow: 1 }]),
      [new T.CylinderGeometry(1.1, 1.3, 0.3, 24), 0x3df08a, [0, -0.85, 0], { glow: 0.9 }],
    ]), this.ufo.x, this.ufo.y + 9, this.ufo.z, 190);
    this.beam = new T.Mesh(
      new T.CylinderGeometry(1.1, 2.7, 8.4, 28, 1, true),
      new T.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.26, side: T.DoubleSide, depthWrite: false })
    );
    this.beam.position.set(this.ufo.x, this.ufo.y + 4.2, this.ufo.z);
    this.beam.userData.dyn = true;
    this.w.scene.add(this.beam);
    this.w.cullables.push({ obj: this.beam, range: 190 });
    this.ufoState = 0;
    this.ufoCool = 0;
  }

  updateUfo(dt) {
    const p = this.player;
    this.saucer.rotation.y += dt * (this.ufoState > 0 ? 6 : 1.2);
    this.saucer.position.y = this.ufo.y + 9 + Math.sin(this.time * 1.4) * 0.4;
    this.beam.material.opacity = 0.24 + Math.sin(this.time * 5) * 0.07;
    this.ufoCool = Math.max(0, this.ufoCool - dt);
    if (this.ufoState > 0) {
      this.ufoState -= dt;
      if (Math.random() < 0.4) this.fx.burst(p.pos, 0x7dffb0, 2, 2);
      if (this.ufoState <= 0) {
        p.lift = null;
        this.ufoCool = 6;
        // Dropped from the sky somewhere silly, floating down like a feather
        const spots = [[-135, -112], [-40, -90], [0, 9], [60, -70], [-60, 2]];
        const [x, z] = spots[(Math.random() * spots.length) | 0];
        this.emit('ufo', p.pos.clone());
        p.teleport(x, this.ground(x, z) + 34, z);
        this.givePower('float', 14);
        this.fx.confetti(p.pos, 60, 8);
      }
    } else if (this.ufoCool <= 0 && !p.car && !p.flight && !p.lift && flat(p.pos, this.ufo) < 2.7 && p.pos.y < this.ufo.y + 6) {
      this.ufoState = 2.4;
      p.lift = this.ufo.clone().add(V(0, 7.3, 0));
      this.emit('sound', p.pos, 'ufo');
    }
  }

  // ---------- the duck ----------
  buildDuck(models) {
    const node = models.hats.getObjectByName('hat_ducky');
    const geo = bakeGeometry(node);
    geo.computeBoundingBox();
    const k = 5.4 / (geo.boundingBox.max.y - geo.boundingBox.min.y);
    this.duckLift = -geo.boundingBox.min.y * k - 1.0;
    this.duckPos = V(42, -0.15, 42);
    this.duck = this.mesh(geo, 42, 0, 42, 230);
    this.duck.scale.setScalar(k);
    this.duckScale = k;
    this.duckBoing = 0;
    this.duckCool = 0;
  }

  updateDuck(dt) {
    const p = this.player;
    this.duckBoing = Math.max(0, this.duckBoing - dt * 1.4);
    this.duckCool = Math.max(0, this.duckCool - dt);
    const w = Math.sin(this.duckBoing * 16) * this.duckBoing * 0.22;
    this.duck.scale.set(this.duckScale * (1 - w * 0.6), this.duckScale * (1 + w), this.duckScale * (1 - w * 0.6));
    this.duck.position.y = this.duckPos.y + this.duckLift + Math.sin(this.time * 1.3) * 0.16;
    this.duck.rotation.set(Math.sin(this.time * 0.9) * 0.05, Math.sin(this.time * 0.25) * 0.5 + Math.PI, Math.sin(this.time * 1.1) * 0.06);
    if (this.duckCool <= 0 && !p.flight && !p.lift && flat(p.pos, this.duckPos) < 2.9 && p.pos.y < 5) {
      this.duckCool = 0.9;
      this.duckBoing = 1;
      const away = p.pos.clone().sub(this.duckPos).setY(0).normalize();
      p.launch(17);
      p.vx = away.x * 5;
      p.vz = away.z * 5;
      this.w.spawnWaterSplash(p.pos, 1.8);
      this.w.spill(this.duckPos.clone().setY(4.5), 4, 7);
      this.w.mischief('duck', p.pos.clone().setY(3));
    }
  }

  update(dt) {
    this.time += dt;
    this.updateCannons(dt);
    this.updateBubbles(dt);
    this.updatePowers(dt);
    this.updateBalloons(dt);
    this.updatePins(dt);
    this.updateRockets(dt);
    this.updateParty(dt);
    this.updateUfo(dt);
    this.updateDuck(dt);
  }
}

/** The world's stretchiest tongue. Lick a thing to grab it, press again to throw it. */
export class Tongue {
  constructor(world, player, emit) {
    this.w = world;
    this.player = player;
    this.emit = emit;
    this.held = null;
    this.target = null;
    this.reach = 0; // 0 = in the mouth, 1 = at the target
    this.dir = 0;
    this.scan = 0;
    this.end = V(0, 0, 0);
    const geo = kit([[new T.CylinderGeometry(0.075, 0.095, 1, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5), 0xff6f91, [0, 0, 0], { rough: 0.25 }]]);
    const tip = kit([[new T.SphereGeometry(0.16, 12, 10), 0xff5c86, [0, 0, 0], { rough: 0.2, scale: [1, 0.6, 1.2] }]]);
    this.strip = new T.Mesh(geo, toyMaterial);
    this.tip = new T.Mesh(tip, toyMaterial);
    for (const m of [this.strip, this.tip]) {
      m.userData.dyn = true;
      m.castShadow = true;
      m.visible = false;
      m.frustumCulled = false;
      world.scene.add(m);
    }
    this.marker = new T.Mesh(new T.TorusGeometry(0.62, 0.07, 6, 28).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff7eb9, transparent: true, opacity: 0.9 }));
    this.marker.userData.dyn = true;
    this.marker.visible = false;
    world.scene.add(this.marker);
  }

  at(t) {
    return t.prop ? t.prop.mesh.position : t.vis.pos;
  }

  findTarget() {
    const p = this.player;
    const f = p.forward();
    const range = 3.9 + p.size;
    let best = null;
    let bestScore = 1e9;
    const consider = (pos, bias, make) => {
      const dx = pos.x - p.pos.x;
      const dz = pos.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > range || Math.abs(pos.y - p.pos.y) > 2.4 + p.size) return;
      const face = d < 0.5 ? 1 : (dx * f.x + dz * f.z) / d;
      if (face < 0.1) return;
      const score = d + (1 - face) * 3.2 + bias;
      if (score < bestScore) {
        bestScore = score;
        best = make();
      }
    };
    for (const prop of this.w.props) if (!prop.held) consider(prop.mesh.position, prop.kind === 'soda_can' ? 0.8 : 0, () => ({ prop }));
    for (const vis of this.w.visitors) if (vis.state !== 'held' && vis.state !== 'knocked') consider(vis.pos, 0.7, () => ({ vis }));
    return best;
  }

  /** The grab button. */
  press() {
    if (this.held) return this.throwIt();
    if (this.dir) return;
    this.target = this.findTarget();
    this.dir = 1;
    this.reach = 0;
    this.player.chomp = 1;
    this.emit('sound', this.player.pos, 'slurp');
    const f = this.player.forward();
    this.end.copy(this.player.pos).addScaledVector(f, 3 + this.player.size);
    this.end.y += 0.5;
  }

  take(t) {
    this.held = t;
    const { RAPIER } = this.w;
    if (t.prop) {
      t.prop.held = true;
      t.prop.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
      t.prop.collider.setEnabled(false);
    } else {
      t.vis.state = 'held';
      this.emit('react', t.vis, '😱');
    }
    this.emit('grab', this.at(t));
  }

  release(vel, spin) {
    const t = this.held;
    this.held = null;
    if (!t) return;
    const { RAPIER } = this.w;
    if (t.prop) {
      const { body, collider, mesh } = t.prop;
      t.prop.held = false;
      t.prop.thrown = 2.2;
      body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
      body.setTranslation(mesh.position, true);
      collider.setEnabled(true);
      body.setLinvel(vel, true);
      body.setAngvel({ x: spin * Math.cos(this.player.yaw), y: 2, z: -spin * Math.sin(this.player.yaw) }, true);
    } else {
      t.vis.pos.copy(t.vis.group.position);
      this.w.flingVisitor(t.vis, vel);
    }
    return t;
  }

  throwIt() {
    const p = this.player;
    const f = p.forward();
    const pow = 14 + Math.min(8, p.speed * 0.7) + (p.size - 1) * 5;
    const at = this.at(this.held).clone();
    const t = this.release(V(f.x * pow, 5.2 + (p.size - 1) * 2, f.z * pow), 9);
    p.chomp = 1;
    this.dir = -1;
    this.end.copy(at);
    this.reach = 1;
    this.w.fx.burst(at, 0xffffff, 8, 4);
    this.emit('throw', at, t.vis ? 'visitor' : t.prop.kind);
  }

  drop() {
    if (this.held) this.release(V(0, 1, 0), 0);
    this.dir = 0;
    this.reach = 0;
  }

  /** Fixed step: carry whatever we hold. */
  update(dt) {
    const p = this.player;
    this.scan -= dt;
    if (this.scan <= 0) {
      this.scan = 0.12;
      this.look = this.held || this.dir || p.car || p.flight || p.lift ? null : this.findTarget();
    }
    if (this.held && (p.car || p.lift || p.flight)) this.drop();
    if (this.dir > 0) {
      this.reach = Math.min(1, this.reach + dt * 9);
      if (this.target) this.end.copy(this.at(this.target)).y += this.target.vis ? 0.9 : 0.1;
      if (this.reach >= 1) {
        if (this.target && !(this.target.vis?.state === 'knocked')) {
          this.take(this.target);
          this.dir = 0;
        } else this.dir = -1;
        this.target = null;
      }
    } else if (this.dir < 0) {
      this.reach = Math.max(0, this.reach - dt * 7);
      if (this.reach <= 0) this.dir = 0;
    }
    if (this.held) {
      const f = p.forward();
      const far = (this.held.vis ? 1.5 : 1.35) * (0.6 + p.size * 0.4);
      const bob = Math.sin(p.animClock * 9) * 0.07;
      const goal = _g.set(p.pos.x + f.x * far, p.pos.y + (0.62 + bob) * p.size + (this.held.prop?.kind === 'umbrella' ? 0.8 : 0.1), p.pos.z + f.z * far);
      const k = 1 - Math.exp(-15 * dt);
      if (this.held.prop) {
        const { mesh, body } = this.held.prop;
        mesh.position.lerp(goal, k);
        mesh.rotation.y += (p.yaw - mesh.rotation.y) * 0.1;
        body.setNextKinematicTranslation(mesh.position);
        this.end.copy(mesh.position);
      } else {
        const v = this.held.vis;
        goal.y -= 0.35;
        v.pos.lerp(goal, k);
        v.group.position.copy(v.pos);
        v.group.rotation.set(-0.5 + bob * 3, p.yaw + Math.PI, bob * 4, 'YXZ');
        this.end.copy(v.pos).y += 0.75;
      }
      this.reach = 1;
    }
  }

  /** Per frame: draw the tongue. */
  render(time) {
    const show = this.held || this.reach > 0.02;
    this.strip.visible = this.tip.visible = Boolean(show);
    if (show) {
      const a = this.player.mouth(_a);
      const b = _g.copy(a).lerp(this.end, this.reach);
      this.strip.position.copy(a);
      this.strip.lookAt(b);
      const s = Math.sqrt(this.player.size);
      this.strip.scale.set(s, s * 0.6, Math.max(0.01, a.distanceTo(b)));
      this.tip.position.copy(b);
      this.tip.quaternion.copy(this.strip.quaternion);
      this.tip.scale.setScalar(s);
    }
    this.marker.visible = Boolean(this.look);
    if (this.look) {
      const t = this.at(this.look);
      this.marker.position.set(t.x, t.y + (this.look.vis ? 2.1 : 0.9) + Math.sin(time * 6) * 0.08, t.z);
      this.marker.scale.setScalar(this.look.vis ? 0.75 : 0.62);
      this.marker.rotation.y = time * 2;
    }
  }
}
const _g = new THREE.Vector3();
const _a = new THREE.Vector3();
