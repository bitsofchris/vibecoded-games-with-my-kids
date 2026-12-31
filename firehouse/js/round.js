let AUTO = self.AUTO_ || 0.25;
const HAND = 0.8; // how fast a hose held by the player empties the tank (stronger nozzles do not use more)
const HIT = self.HIT_ || 0.45; // a target the player picked gets more care // what a unit working on its own gets out of the same water, next to a player aiming it
const LOSE = self.LOSE_ || 74; // seconds until a house is lost when nobody sprays it, at full fire
// the streak lasts `keep` seconds without a new flame; `need` points bring turbo: stronger water that does not run down
const TURBO = (self.TURBO = { keep: 8, need: 10, sec: 6, power: 1.5 });
const KNOCK = self.KNOCK_ || 8; // seconds a first crew needs to put out the biggest flames of one window
const SOAK = self.SOAK_ || 95; // kg of water from the others (crews on their own, trucks, helicopters) that do the same
const GRIP = self.GRIP_ || [0.48, 0.26]; // how much of the player's water does its work on the ground, crew and truck: lower = slower to soak and to put out
const BIG = self.BIG_ || 0.8; // how much tall flames hold the player's water back
const CREW = self.CREW_ || 0.65; // a crew's hose in the player's hands, next to what a truck gives for the same flow
const BREW = 4; // seconds of warning before more fire comes up at the edge
self.Round = class {
  constructor(E, C, st) {
    if (self.AUTO_) AUTO = self.AUTO_;
    if (typeof C == 'number') C = LEVELS[C];
    const H0 = C.h || 0;
    this.E = E;
    this.kit = st.kit || {};
    // the player's own hose: counts whenever the player sprays by hand, whichever unit holds the hose
    {
      const m = st.me || {},
        l = (k) => m[k] || 0;
      this.me = {
        mul: HERO.power.mul[l('power')] * HERO.wide.mul[l('wide')],
        spread: HERO.wide.spread[l('wide')],
        reach: HERO.reach.mul[l('reach')],
        kg: HERO.blast.kg[l('blast')],
        size: HERO.blast.size[l('blast')],
        cool: HERO.blast.cool[l('blast')],
        wait: 0,
        shot: null,
      };
    }
    this.C = { ...C };
    const lv = (this.lv = (k) => this.kit[k] || 0);
    {
      const t = lv('tower');
      this.C.early = GEAR.tower.size[t];
      if (t) {
        this.C.embers = Math.round((C.embers || 0) * (1 - t * 0.35));
        let k = t;
        const w = Math.min(k, C.waves || 0);
        this.C.waves = (C.waves || 0) - w;
        k -= w;
        if (C.later) this.C.later = C.later.slice(k);
      }
    }
    this.L = buildCall(E, this.C);
    const L = this.L,
      A = (this.A = L.area);
    this.t = 0;
    this.ft = 0;
    this.city = L.city;
    this.prep = this.prep0 = L.front.length ? GEAR.tower.prep[lv('tower')] - Math.min(9, Math.max(0, H0 - 7) * 0.7) : 0;
    this.counted = L.b.map((b, i) => i).filter((i) => !L.b[i].own);
    this.boom = 0;
    this.tanks0 = L.gasAt.length;
    this.trap = 0;
    this.saves = 0;
    this.outAt = 0;
    this.lit = false;
    this.safe = L.b.map(() => false);
    this.boxed = false;
    this.bonus = 0;
    this.bonus0 = Math.round((L.b.reduce((a, b) => a + (b.own ? 0 : kindOf(b).pay), 0) * 0.35) / 5) * 5;
    this.folk = L.folk.map((f) => ({ ...f, st: 'in', p: 0, air: 1, air0: C.air || (f.home === undefined ? 30 : 46) }));
    // broken gas pipes: { i = the building they feed, x, z = the wheel, called = the player asked for it, st = 'in' while the gas is on }
    this.valves = (L.valves || []).map((v) => ({ ...v, valve: true, st: 'in', p: 0, called: false, by: null }));
    this.early = this.ready = 0;
    E.probeClear();
    this.probed = false;
    E.knockReset();
    for (const O of L.opts) for (let i = 0; i < O.front.length; i += Math.ceil(O.front.length / 16)) E.probe(O.front[i][0], O.front[i][1]);
    {
      const q = ((C.roll ?? Math.random()) * 97.3) % 1;
      this.late = this.prep0 * (q * 0.34 - 0.2);
      this.prep = this.prep0 + this.late;
      this.seen = false;
      this.seeAt = 4 + lv('tower') * 5;
    }
    this.todo = [...L.front];
    {
      const G = !L.front.length ? 0 : ([0, 0, 0, 1, 1, 2, 2, 3, 3][H0 | 0] ?? Math.min(6, 3 + ((H0 - 8) >> 2))) + (H0 ? SURGE : 0),
        W = L.opts.length ? L.opts[L.pick].wind : this.C.wind,
        l = Math.hypot(W[0], W[1]);
      for (let g = 1; g <= G; g++)
        for (const f of L.front) {
          const x = f[0] + (W[0] / l) * g * 1.1,
            z = f[1] + (W[1] / l) * g * 1.1;
          this.todo.push([x, z, f[2] + g * (self.GAP_ || 9) - BREW, f[3], g]);
        }
      this.todo.sort((a, b) => a[2] - b[2]);
      this.surges = G;
    }
    {
      const m = E.exposed();
      this.free = L.b.map((b) => !((m >> b[6]) & 1));
    }
    this.on = this.over = false;
    this.quiet = 0;
    this.fee = 0;
    this.state = L.b.map((b) => (b.own ? 2 : 0));
    this.shift = [...(this.C.shift || [])];
    E.hold(lv('foam') ? 2.5 : 1);
    E.pace((C.pace || 1.6 + H0 * (self.PC_ ?? 0.1)) * (self.PF || 1));
    this.soap = lv('foam') ? 1.7 : 1;
    this.wk = 1 / (1 + H0 * (self.WK_ ?? 0.27));
    this.hk = (self.HB_ ?? 0.85) / (1 + H0 * (self.HK_ ?? 0.9)); // the same for the player's own hose: it fades faster, and hose gear buys it back
    {
      const town = L.city || C.kind == 'house';
      E.townFire(town ? 6.2 : 12.9, town ? C.heat || 38 + H0 * (self.HT_ ?? 1.6) : C.town ? 30 : 0);
      E.roofEmbers(self.RG_ ? self.RG_(H0) : L.city ? 1 + H0 * 0.14 : H0 < 2 ? 1 : 1.4 + H0 * 0.24);
      this.rooms = town ? [150 * Math.sqrt(this.wk), (0.043 - H0 * (self.CP_ ?? 0.0013)) * (lv('foam') ? 1.45 : 1), 0.32] : [110, 0.14, 1];
      E.rooms(...this.rooms);
      this.jets = L.b.map(() => null); // for each building that burns inside: the flames that come out of its windows and roof
      this.into = -1;
      this.char = L.b.map(() => 0); // how far each of them has burnt down, the way it should look
      this.popped = null;
    }
    // the streak: every flame the player's own hose puts out counts, and enough of them bring TURBO
    this.run_ = { n: 0, t: 0, best: 0, fill: 0, turbo: 0, hot: new Map() };
    this.saws = !!lv('saw');
    this.ringed = L.b.map(() => false);
    this.targets = [];
    this.spots = [];
    // embers carried ahead of the fire: small new fires, mostly where nobody is standing
    this.rnd = rng(this.C.seed + 977);
    this.waves = [];
    for (let i = 0; i < (this.C.waves || 0); i++) {
      const sd = (this.C.seed + i) % 2 ? -1 : 1,
        x = sd < 0 ? A[0] + 1.6 : A[2] - 1.6,
        H = A[3] - A[1],
        P = [];
      for (let z = A[1] + H * (0.22 + i * 0.16); z < A[1] + H * (0.62 + i * 0.16); z += 1.3)
        if (E.cellFuel(x, z) > 0.05 && !L.b.some((b) => Math.hypot(b[1] - x, b[2] - z) < 9)) P.push([x, z]);
      if (P.length > 5) this.waves.push({ t: 24 + i * 26, p: P, side: sd, warn: 8, on: false });
    }
    this.later = (this.C.later || []).slice();
    this.smoke = null;
    this.jumps = [];
    this.land = [];
    this.brew = []; // places at the edge where more fire is about to come up: the player sees it coming
    this.warm = [];
    for (let i = 0, t = 9 + this.rnd() * 5; i < (this.C.embers || 0); i++) {
      this.jumps.push(t);
      t += (this.C.gap || 12) * (0.7 + this.rnd() * 0.6);
    }
    // everyone who came along: each unit keeps its own water, its own digging allowance and its own assignment
    const mz = L.b.reduce((a, b) => a + b[2], 0) / L.b.length,
      z0 = Math.min(A[3] - 5, mz + 4);
    let nt = 0,
      nc = 0;
    this.units = [];
    const count = {},
      seen = {},
      all = [...(st.crews || []).map((t, k) => t && { t, l: st.train || 1, no: k + 1 }), ...(st.bays || [])];
    if (L.water) all.push({ t: 'fireboat', l: Math.min(3, 1 + (((this.C.h || 0) / 8) | 0)) }); // waits at the pier, comes on top of the units that were sent
    for (const b of all) if (b) count[b.t] = (count[b.t] || 0) + 1;
    let men = 0;
    all.forEach((b, i) => {
      if (!b) return;
      const d = UNITS[b.t],
        l = b.l - 1,
        at = (k) => (Array.isArray(d[k]) ? d[k][Math.min(l, d[k].length - 1)] : d[k]),
        id = 'u' + i;
      seen[b.t] = (seen[b.t] || 0) + 1;
      const u = {
        id,
        bay: i,
        no: b.no ? ++men : 0,
        type: b.t,
        l: b.l,
        kind: d.kind,
        name: d.short + (count[b.t] > 1 ? ' ' + seen[b.t] : ''),
        post: null,
        think: Math.random() * 0.3,
      };
      if (d.kind == 'truck') {
        const z = this.city ? A[3] - 3 - nt++ * 6 : Math.max(A[1] + 16, Math.min(A[3] - 2, z0 - nt++ * 6.4));
        Object.assign(u, {
          x: L.rx(z),
          z,
          yaw: Math.PI,
          flow: at('flow') || 0,
          reach: at('reach') || 0,
          cap: at('cap'),
          water: at('cap'),
          off: !!d.off || !!L.wild,
          boat: !!d.boat,
          v: at('v') * (L.wild && !d.off ? 0.45 : 1),
          tender: b.t == 'tender',
          way: [],
          hot: 0,
          st: 'ok',
          aim: null,
        });
        if (d.boat) {
          // on the side of the first fire, clear of the boats
          const b = L.b.find((b) => b.own) || L.b[0],
            s = Math.sign(b[1] - 30);
          u.z = Math.min(A[3] - 5, b[2] + b.hull[1] / 2 + 4);
          u.x = 30 + s * 16.5;
          nt--;
        }
      } else if (d.kind == 'crew' || d.kind == 'dozer') {
        const k = nc++,
          z = this.city ? A[3] - 6 : Math.max(A[1] + 16, Math.min(A[3] - 2, z0 + 2 - ((k / 3) | 0) * 2.5)),
          q = this.outside([L.rx(z) + [2.8, -2.8, 4.8][k % 3], z], 1);
        Object.assign(u, {
          x: q[0],
          z: q[1],
          yaw: 0,
          v: at('v'),
          half: at('half'),
          tol: at('tol'),
          dig0: (L.noDig && !L.front.length) || this.city ? 0 : Math.round(at('dig') * (lv('saw') ? GEAR.saw.more[lv('saw') - 1] : 1)),
          dug: 0,
          flow: at('flow') || 0,
          cap: at('cap') || 1,
          water: at('cap') || 0,
          reach: at('reach') || 0,
          self: at('self') || 0,
          jump: !!d.jump,
          cut: lv('saw') ? GEAR.saw.time[lv('saw') - 1] : 0,
          jobs: [],
          way: null,
          st: d.jump ? 'plane' : 'ok',
          heat: 0,
          t: 0,
          dig: false,
          saw: 0,
          idle: 0,
        });
      } else
        Object.assign(u, {
          kg: at('kg') || 900,
          cool: at('cool'),
          len: at('len'),
          size: at('size') || 1,
          wait: this.prep + (d.kind == 'heli' ? 5 : 1),
          run: null,
        });
      this.units.push(u);
      this[id] = u;
    });
    this.ground = this.units.filter((u) => u.kind != 'heli' && u.kind != 'plane');
    this.air = this.units.filter((u) => u.cool);
    this.crews = this.units.filter((u) => u.kind == 'crew');
    this.trucks = this.units.filter((u) => u.kind == 'truck');
  }
  start() {
    this.on = true;
    if (!this.prep0) this.lit = true;
  }
  // ---------- assignments: guard a home, hold a spot, or (no post) work wherever they are needed most ----------
  // an order counts from this very moment: whatever the unit was doing for itself is dropped
  send(id, p) {
    const u = this[id];
    if (!u || u.st == 'lost' || u.st == 'down' || u.kind == 'plane') return false;
    if (u.cool) {
      u.post = p;
      u.think = 0;
      return true;
    }
    u.cmd = null;
    const go = p && this.lit;
    u.post = p && { ...p };
    u.think = 0;
    u.idle = 0;
    u.still = false;
    u.soak = 0;
    u.mark = null;
    u.finger = false;
    if (u.kind == 'truck') {
      u.aim = null;
      u.pre = false;
      u.goT = null;
      u.way = [];
      u.back = 0;
      u.fillGo = false;
      if (p) {
        u.cmd = { k: 'go' };
        this.obey(u);
      }
      return true;
    }
    if (u.st == 'plane') {
      const s = p ? this.stand(u) : null;
      if (s) this.jumpTo(u, s[0], s[1]);
      return true;
    }
    if (u.st != 'ok') return true;
    u.jobs = [];
    u.at = false;
    u.way = null;
    u.run = false;
    u.saw = 0;
    u.filling = false;
    if (go) {
      u.cmd = { k: 'go' };
      this.obey(u);
    }
    return true;
  }
  // "spray that": a flame, a glowing spot, a burning building or a hot tank. They stay on it until it is out
  attack(id, t) {
    const u = this[id];
    if (!u || !u.flow || u.kind == 'plane') return false;
    if (!this.send(id, { x: t.x, z: t.z })) return false;
    u.cmd = { k: 'hit', x: t.x, z: t.z, y: t.y, i: t.k == 2 ? t.i : undefined, tank: t.k == 3, miss: 0 };
    if (t.k == 2) u.post = { home: t.i };
    if (u.st != 'ok') return true;
    u.jobs = [];
    u.way = u.kind == 'truck' ? [] : null;
    this.obey(u);
    return true;
  }
  // carry out the order now, whatever was going on
  obey(u) {
    const c = u.cmd;
    if (!c) return;
    if (c.k == 'go') {
      const s = this.stand(u);
      if (!s) {
        u.cmd = null;
        return;
      }
      if (u.kind == 'truck') {
        c.to = this.drive(u, s[0], s[1]);
        if (!c.to) u.cmd = null;
        return;
      }
      const j = this.order(u.id, 'go', [s]);
      if (j) j.auto = j.cmd = true;
      return;
    }
    const d = Math.hypot(c.x - u.x, c.z - u.z);
    if (u.kind == 'truck') {
      u.aim = [c.x, c.y, c.z];
      u.mark = [c.x, c.z];
      if (d > u.reach * 0.92) this.near2(u, c.x, c.z);
      return;
    }
    if (d > u.reach * 1.15) {
      const k = (u.reach * 0.7) / d,
        q = this.outside([c.x + (u.x - c.x) * k, c.z + (u.z - c.z) * k], 1),
        j = this.order(u.id, 'go', [q]);
      if (j) j.auto = j.cmd = j.near = true;
      return;
    }
    this.fight(u, c);
  }
  // what is left of the thing they were pointed at?
  mark(u) {
    const c = u.cmd;
    let b = null,
      bs = c.i !== undefined ? 1 : 4.6;
    for (const t of this.targets) {
      const d = c.i !== undefined ? (t.k == 2 && t.i == c.i ? 0 : 9) : t.k == 2 ? 99 : Math.hypot(t.x - c.x, t.z - c.z) + (t.k ? 0 : 1.5);
      if (d < bs) (bs = d), (b = t);
    }
    if (b) {
      c.miss = 0;
      return b;
    }
    if ((this.eye | 0) != c.eye) {
      c.eye = this.eye | 0;
      c.miss++;
    }
    return c.miss > 40 ? null : c;
  }
  jumpTo(u, x, z) {
    const q = this.outside([Math.max(this.A[0] + 1, Math.min(this.A[2] - 1, x)), Math.max(this.A[1] + 1, Math.min(this.A[3] - 1, z))], 1.4);
    u.st = 'fly';
    u.t = 0;
    u.x = q[0];
    u.z = q[1];
  }
  // where a unit waits at its post: on the side of the home the fire comes from
  stand(u) {
    const P = u.post;
    if (!P) return null;
    const same = (o) =>
        o.post && (P.home !== undefined ? o.post.home == P.home : o.post.home === undefined && Math.hypot(o.post.x - P.x, o.post.z - P.z) < 1.5),
      k = this.ground.filter(same).indexOf(u),
      W = this.C.wind,
      l = Math.hypot(W[0], W[1]),
      wx = W[0] / l,
      wz = W[1] / l,
      m = u.kind == 'truck' ? 2 : 1;
    if (P.home === undefined) {
      const a = k * 2.4,
        q = k ? 1.4 + k * 0.55 : 0;
      return this.outside([P.x + Math.cos(a) * q, P.z + Math.sin(a) * q], m);
    }
    const b0 = this.L.b[P.home],
      b = b0.boat ? [b0[0], b0[1], b0[2] + b0[4] / 2 + 1] : b0; // a boat: near the windows at its back
    if (this.city && u.kind != 'truck') {
      const s = b[1] > 30 ? 1 : -1;
      return [30 + s * (2.2 - (k >> 1) * 0.9), Math.max(this.A[1] + 1, Math.min(this.A[3] - 1, b[2] + (k % 2 ? 1 : -1) * ((k + 1) >> 1) * 2.1))];
    }
    if (u.boat) return [b[1] + Math.sign(b[1] - 30) * (b0.hull[0] / 2 + 3), b[2] + 1];
    if (this.city) return [30, b[2] + ((k + 1) >> 1) * (k % 2 ? 1 : -1) * 5];
    const side = (k % 2 ? 1 : -1) * ((k + 1) >> 1) * 2.7;
    // the house itself burns: in front of it, where the flames come out and where the player sees them
    if (this.state[P.home] == 2)
      return this.outside([Math.max(this.A[0] + 1, Math.min(this.A[2] - 1, b[1] + side)), Math.min(this.A[3] - 1, b[2] + b[4] / 2 + (u.kind == 'truck' ? 6 : 3))], m);
    const d = Math.hypot(b[3], b[4]) / 2 + (u.kind == 'truck' ? 3.4 : 1.5) - Math.min(2, Math.abs(side) * 0.18);
    return this.outside(
      [
        Math.max(this.A[0] + 1, Math.min(this.A[2] - 1, b[1] - wx * d - wz * side)),
        Math.max(this.A[1] + 1, Math.min(this.A[3] - 1, b[2] - wz * d + wx * side)),
      ],
      m,
    );
  }
  toHome(i, x, z) {
    const b = this.L.b[i];
    return Math.hypot(Math.max(0, Math.abs(x - b[1]) - b[3] / 2), Math.max(0, Math.abs(z - b[2]) - b[4] / 2));
  }
  // everything that needs water right now, seen by all units
  look3() {
    const E = this.E,
      L = this.L,
      T = [],
      m = E.flames(),
      f = new Float32Array(E.memory.buffer, E.flameData(), m * 8),
      st = Math.max(1, Math.ceil(m / 150)),
      up = L.b.map((b, i) => i).filter((i) => this.state[i] != 3),
      hd = (x, z) => {
        let d = 60;
        for (const i of up) d = Math.min(d, this.toHome(i, x, z));
        return d;
      };
    this.off = ((this.off || 0) + 1) % st;
    for (let i = this.off; i < m; i += st) {
      const o = i * 8;
      if (f[o + 7] == 2) continue;
      T.push({ x: f[o], y: f[o + 1], z: f[o + 2], h: f[o + 3], k: 1, hd: hd(f[o], f[o + 2]) });
    }
    for (const s of this.hotSpots()) if (s[4] > 0.3) T.push({ x: s[0], y: s[1], z: s[2], h: 0, k: 0, w: s[4], hd: hd(s[0], s[2]) });
    L.b.forEach((b, i) => {
      if (this.state[i] == 1 || this.state[i] == 2)
        T.push({
          x: b[1],
          y: E.groundAt(b[1], b[2]) + [2.6, 4.4, 3.4, 8.4, 2.8, 2][b[0]],
          z: b[2],
          h: 0,
          k: 2,
          i,
          hd: b.own ? 14 : 0,
          own: b.own,
          tall: b[0] == 3,
        });
    });
    for (const g of L.gasAt)
      if (E.propAlive(g[2])) {
        const q = E.propHeat(g[2]);
        if (q > 75) T.push({ x: g[0], y: E.groundAt(g[0], g[1]) + 0.9, z: g[1], h: 0, k: 3, q, hd: 3 });
      }
    this.targets = T;
  }
  choose(u, far) {
    const P = u.post,
      wide = far || this.boxed || !this.targets.some((t) => t.k);
    let best = null,
      bs = 1e9;
    for (const t of this.targets) {
      const d = Math.hypot(t.x - u.x, t.z - u.z);
      if (u.kind == 'truck' && !u.off && this.roadGap(t.x, t.z) > u.reach * 0.93) continue;
      if (t.tall && u.kind == 'crew' && u.type != 'engine' && u.l < 3 && !this.near1) continue;
      let s;
      if (P) {
        const a = P.home !== undefined ? (t.k == 2 && t.i == P.home ? 0 : this.toHome(P.home, t.x, t.z)) : Math.hypot(P.x - t.x, P.z - t.z);
        if (a > (wide ? 30 : P.home !== undefined ? 13 : 14)) continue;
        s = a + d * 0.35 + (t.k ? 0 : 9 + (1 - t.w) * 9) - (t.k == 2 ? (t.own ? 6 : 25) : t.k == 3 ? 18 + t.q * 0.05 : 0);
        for (const o of this.ground) if (o != u && o.mark && Math.hypot(o.mark[0] - t.x, o.mark[1] - t.z) < 3.5) s += 4;
      } else {
        if (d > (u.jump ? 13 : 16) + (wide ? 12 : 0)) continue;
        s = t.hd * 0.7 + d * 0.55 + (t.k ? 0 : 10 + (1 - t.w) * 9) - (t.k == 2 ? (t.own ? 8 : 20) : t.k == 3 ? 16 + t.q * 0.05 : 0);
        for (const o of this.ground) if (o != u && o.mark && Math.hypot(o.mark[0] - t.x, o.mark[1] - t.z) < 7) s += 9;
      }
      if (u.kind == 'crew' && t.h > 4) s += 5;
      if (s < bs) (bs = s), (best = t);
    }
    return best || (!far && P ? this.choose(u, true) : null);
  }
  roadGap(x, z) {
    let d = 99;
    for (let q = Math.max(this.A[1] + 1, z - 14); q < Math.min(this.A[3] - 1, z + 14); q += 2) d = Math.min(d, Math.hypot(this.L.rx(q) - x, q - z));
    return d;
  }
  // the player takes the hose: hold on the screen to spray, let go and the unit goes back to its own work
  hold(id, x, y, z) {
    const u = this[id];
    if (!u || u.st != 'ok' || !u.flow) return false;
    if (u.kind == 'truck') {
      u.finger = true;
      u.aim = [x, y, z];
      u.pre = false;
      return true;
    }
    const o = u.jobs[0];
    if (o && o.finger) {
      o.aim = [x, y, z];
      return true;
    }
    const j = this.order(id, 'hose', [[x, z]]);
    if (!j) return false;
    j.aim = [x, y, z];
    j.finger = true;
    j.at = true;
    u.finger = true;
    return true;
  }
  // how far this unit's hose gets when the player holds it
  handReach(u) {
    return u.reach * this.me.reach;
  }
  // ---------- the streak ----------
  boost() {
    return this.run_.turbo > 0 ? TURBO.power : 1;
  }
  knock(ev, x, y, z, k) {
    const q = this.run_;
    q.n++;
    q.t = TURBO.keep;
    q.best = Math.max(q.best, q.n);
    ev.push({ k: 'knock', x, y, z, n: q.n });
    if (q.turbo > 0) return;
    q.fill += k;
    if (q.fill < TURBO.need) return;
    q.fill = 0;
    q.turbo = TURBO.sec;
    ev.push({ k: 'turbo', x, y, z });
    for (const u of this.ground) if (u.finger && u.cap) u.water = u.cap; // and a full tank with it
  }
  runTick2(dt, ev) {
    const q = this.run_,
      E = this.E,
      u = this.ground.find((o) => o.finger && (o.wet || o.spray) && o.land);
    q.turbo = Math.max(0, q.turbo - dt);
    if (q.n && (q.t -= u ? dt : dt * 0.5) <= 0) q.n = 0;
    if (this.popped && this.popped !== q.last) {
      q.last = this.popped;
      if (u) this.knock(ev, q.last.x, q.last.y, q.last.z, 3);
    }
    if (this.look % 12) return;
    // flames on the ground, in patches of 3 m: burning under the spray, then out and wet
    const lit = (i, k) => {
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (E.cellLit(Math.min(59.9, i * 3 + a + 0.5), Math.min(95.9, k * 3 + b + 0.5))) return true;
      return false;
    };
    if (u) {
      const r = this.me.spread + 0.8,
        { x, z } = u.land;
      for (let i = Math.max(0, ((x - r) / 3) | 0); i <= Math.min(19, ((x + r) / 3) | 0); i++)
        for (let k = Math.max(0, ((z - r) / 3) | 0); k <= Math.min(31, ((z + r) / 3) | 0); k++) if (lit(i, k)) q.hot.set(k * 20 + i, this.t);
    }
    for (const [c, t] of q.hot) {
      const i = c % 20,
        k = (c / 20) | 0;
      if (this.t - t > 3) q.hot.delete(c);
      else if (!lit(i, k)) {
        q.hot.delete(c);
        this.knock(ev, i * 3 + 1.5, E.groundAt(i * 3 + 1.5, k * 3 + 1.5) + 1, k * 3 + 1.5, 1);
      }
    }
  }
  // water thrown by hand: more jets for stronger water, so that you can see it
  handJet(u, y, x, h, z, dt, d) {
    const M = this.me,
      n = Math.min(4, Math.ceil(M.mul)),
      own = (u.kind == 'crew' ? CREW * GRIP[0] : GRIP[1]),
      y0 = this.E.groundAt(u.x, u.z) + y,
      c = this.covering(u, x, h, z);
    // the circle covers flames that come out of a building: the water finds its way in, the player does not have to be exact
    u.cover = c;
    u.aim0 = [x, h, z];
    if (c) {
      ({ x, y: h, z } = c.j);
      if (!c.j.win) {
        // a roof: the near slope, a little below the top
        const l = Math.hypot(u.x - x, u.z - z) || 1;
        x += ((u.x - x) / l) * 1.1;
        z += ((u.z - z) / l) * 1.1;
        h -= 0.5;
      }
    }
    const past = c ? null : this.past(x, z);
    if (past) [x, h, z] = past;
    const D = Math.hypot(x - u.x, z - u.z);
    u.land = streamHit(this, u.x, y0, u.z, x, h, z);
    u.landT = this.t;
    // the air slows the drops: throw a little further, so that they come down where the player points
    // (not at a building: there the water has to hit the wall or the roof, never fly over it)
    const over = c || past || this.under(x, z) >= 0 ? 1.08 : 1 / (1 - 0.18 * (0.34 + D * 0.028)),
      ax = u.x + (x - u.x) * over,
      az = u.z + (z - u.z) * over;
    this.E.hand(1, BIG);
    for (let i = 0; i < n; i++)
      this.E.jet(
        u.x,
        y0,
        u.z,
        ax,
        h,
        az,
        ((u.flow * M.mul * own * this.boost()) / n) * this.hk * (h - this.E.groundAt(x, z) > 0.8 ? this.soap : 1),
        dt,
        M.spread + d * 0.03,
      );
    this.E.hand(0, 0);
  }
  // ---------- a fire inside a building ----------
  // The flames the player sees ARE the fire: there is no hidden heat that brings them back. `jets` lists the openings of a
  // building (some front windows, one place on the roof), each with flames of size f, 0 to 1. Left alone they grow, and every
  // few seconds the fire breaks out of one more opening. Water makes them smaller; at 0 that opening is out and stays out
  // for a good while, wet. When none burns, the building is saved. How fast it burns down follows from how much still burns.
  // Water on the flames themselves works best; water anywhere else on the building works on the nearest flames, slower.
  covering(u, x, y, z) {
    let b = null;
    this.jets.forEach((J, i) => {
      if (!J) return;
      for (const j of J) {
        if (j.f <= 0) continue;
        const c = this.coverOf(j, x, y, z);
        if (c > 0.02 && (!b || c * (0.5 + j.f) > b.c * (0.5 + b.j.f))) b = { i, j, c };
      }
    });
    if (b) return (b.hit = this.canHit(u, b.j)), b;
    // smaller flames on the walls and the roof
    const r = this.ringR || this.me.spread + 0.6;
    let bd = r * r;
    this.jets.forEach((J, i) => {
      for (const q of (J && J.loose) || []) {
        const a = [q[0] - x, q[1] + 0.7 - y, q[2] - z],
          s = a[1] * 0.841 + a[2] * 0.54,
          d = a[0] * a[0] + a[1] * a[1] + a[2] * a[2] - s * s;
        if (d < bd) (bd = d), (b = { i, c: 1, hit: true, j: { x: q[0], y: q[1], z: q[2], n: [0, 1, 0], f: 0, win: true, loose: true } });
      }
    });
    return b;
  }
  // the circle just above a burning building on the screen really points at the ground behind it. Unless something burns
  // there, the player means the building: the water comes down on its roof
  past(x, z) {
    if (this.under(x, z) >= 0) return null;
    for (let i = 0; i < this.L.b.length; i++) {
      const b = this.L.b[i];
      if (!this.jets[i] || z > b[2] || b[2] - z > 20 || Math.abs(x - b[1]) > b[3] / 2 + 2) continue;
      if (this.targets.some((t) => t.k != 2 && Math.hypot(t.x - x, t.z - z) < 3.5)) continue;
      return [Math.max(b[1] - b[3] * 0.4, Math.min(b[1] + b[3] * 0.4, x)), this.E.groundAt(b[1], b[2]) + roofAt(b, 0, 0) - 0.4, b[2], i];
    }
    return null;
  }
  // the building under a point, or right beside it
  under(x, z) {
    return this.L.b.findIndex((b, i) => {
      if (!this.jets[i]) return false;
      const k = Math.cos(b[5]),
        n = Math.sin(b[5]),
        dx = x - b[1],
        dz = z - b[2];
      return Math.abs(dx * k - dz * n) < b[3] / 2 + 1.2 && Math.abs(dx * n + dz * k) < b[4] / 2 + 1.6;
    });
  }
  suit(u, j) {
    return u.kind == 'truck' ? (j.win ? 0.7 : 1.15) : j.win ? 1 : 0.8;
  }
  // how long the flames are that come out here, in metres
  jetLen(j) {
    return (j.win ? 1.8 + 4.8 * j.f : 2.2 + 6 * j.f) * (0.5 + 0.5 * Math.min(1, j.f * 4));
  }
  // how much of these flames the circle covers, 0 to 1, as the player sees it: measured across the line of sight, and
  // anywhere on the flames counts, from the opening to the tip
  coverOf(j, x, y, z) {
    const r = this.ringR || this.me.spread + 0.6, // the page draws the circle a little larger on small screens
      h = this.jetLen(j) * 0.95;
    let d = 99;
    for (let k = 0; k < 6; k++) {
      const a = [x - j.x, y - j.y - (h * k) / 5, z - j.z],
        s = a[1] * 0.841 + a[2] * 0.54; // the camera looks down at 1 radian, from the south
      d = Math.min(d, Math.sqrt(Math.max(0, a[0] * a[0] + a[1] * a[1] + a[2] * a[2] - s * s)));
    }
    return Math.max(0, Math.min(1, (r + 0.7 - d) / (r * 0.5 + 0.7)));
  }
  // the openings of building i where the flames come out: a few windows on the front, and the roof
  openings(i) {
    const all = this.spotsOf(i),
      front = all.filter((q) => q.win),
      open = front.filter((q) => !this.hidden(q, i)),
      W = open.length ? open : front, // never behind another building, where the player cannot see them
      T = all.filter((q) => !q.win),
      n = Math.min(W.length, W.length > 6 ? 4 : 3),
      s = i + (this.C.seed || 0),
      o = [];
    for (let k = 0; k < n; k++) o.push(W[(((s % W.length) + Math.round((k * W.length) / n)) % W.length)]);
    o.push(T[s % T.length]);
    // the fire starts at one window and the roof, then breaks out of the others. at = when that happens, in seconds
    o.splice(1, 0, o.pop());
    if (o.length < 4 && T.length > 1) o.push(T[(s + 1) % T.length]);
    const gap = Math.max(6, 8 - 0.15 * (this.C.h || 0)),
      // a building that was on fire before the call came in is well alight: two openings at first, more on later calls
      n0 = !this.L.b[i].own ? 0 : this.C.h >= 9 ? 9 : this.C.h >= 5 ? 3 : 2,
      J = o.map((q, k) => ({ ...q, max: q.win ? (k ? [0.75, 0.9, 0.8][k % 3] : 1) : 1, f: 0, cover: 0, at: k < 2 ? k * 1.5 : gap * (k - 1), open: false, boom: 0, wet: 0, hitT: 9 }));
    J.forEach((j, k) => k < n0 && ((j.open = true), (j.f = 0.75 * j.max)));
    J.t = 0;
    J.top = 0;
    J.pool = 0;
    J.glow = W.filter((q) => !o.includes(q)); // the other windows only glow
    return J;
  }
  // is this window behind another building, as the camera sees it?
  hidden(q, i) {
    for (let t = 1; t < 26; t += 0.7) {
      const y = q.y + 0.841 * t,
        z = q.z + 0.54 * t; // towards the camera
      for (let k = 0; k < this.L.b.length; k++) {
        const b = this.L.b[k];
        if (k == i || Math.abs(q.x - b[1]) > b[3] / 2 || Math.abs(z - b[2]) > b[4] / 2) continue;
        if (y < this.E.groundAt(b[1], b[2]) + roofAt(b, 0, 0)) return true;
      }
    }
    return false;
  }
  // the biggest flames of building i that this unit can get at
  bigJet(u, i) {
    let b = null,
      bs = 0;
    for (const j of this.jets[i] || []) {
      const s = j.f * this.suit(u, j);
      if (j.f > 0 && s > bs) (b = j), (bs = s);
    }
    return b;
  }
  spotsOf(i) {
    const b = this.L.b[i],
      g = this.E.groundAt(b[1], b[2]),
      w = b[3] / 2,
      d = b[4] / 2,
      o = [],
      add = (p, y, q, n, win) => {
        const [x, z] = toWorld(b, p, q),
          m = toWorld([0, 0, 0, 0, 0, b[5]], n[0], n[2]);
        o.push({ x, y: g + y, z, n: [m[0], n[1], m[1]], win });
      };
    for (let y = 1.55; y < WALL_H[b[0]] - 0.4; y += 2.75) for (let p = 2.35; p < w - 0.5; p += 2.35) for (const s of [-1, 1]) add(p * s, y, d, [0, 0, 1], true);
    if (!o.length) add(0, 1.2, d, [0, 0, 1], true);
    for (const s of [-0.45, 0.45]) add(s * w * (b[0] == 3 ? 0 : 1), roofAt(b, b[0] == 3 ? 0 : s * w, 0), 0, [0, 1, 0], false);
    return o;
  }
  // a crew that cannot get at the flames the player points at: where to walk
  round_(u, a) {
    const c = u.cover,
      i = c ? c.i : this.under(a[0], a[2]);
    if (i < 0 || !this.jets[i]) return null;
    const j = c ? c.j : this.jets[i].filter((q) => q.f > 0).sort((p, q) => Math.hypot(p.x - a[0], p.z - a[2]) - Math.hypot(q.x - a[0], q.z - a[2]))[0];
    if (!j || (c ? c.hit : this.canHit(u, j))) return null;
    const b = this.L.b[i],
      [nx, nz] = toWorld([0, 0, 0, 0, 0, b[5]], 0, 1),
      f = b[4] / 2 + 5,
      x = b[1] + nx * f + (j.x - b[1]) * 0.5,
      z = b[2] + nz * f;
    return Math.hypot(x - u.x, z - u.z) > 0.7 ? [x, z] : null;
  }
  // can this unit's water get to that spot from where it stands?
  canHit(u, s) {
    const h = streamHit(this, u.x, this.E.groundAt(u.x, u.z) + (u.kind == 'truck' ? 2.9 : 1.5), u.z, s.x, s.y, s.z);
    return Math.hypot(h.x - s.x, h.y - s.y, h.z - s.z) < 1;
  }
  jetTick(dt, ev) {
    const E = this.E,
      s = this.me.shot,
      H0 = this.C.h || 0,
      // the player's own hose: stronger gear shows, but a first crew does it too
      pw = (u) => this.boost() * this.soap * Math.max(0.6, (u.kind == 'crew' ? 1 : 0.7) * Math.pow((u.flow * this.me.mul * (u.kind == 'crew' ? CREW : 1) * this.hk) / 3.5, 0.6));
    this.into = -1;
    this.L.b.forEach((b, i) => {
      if (this.state[i] != 2 || E.houseLit(b[6]) != 2) {
        this.jets[i] = null;
        return;
      }
      let J = this.jets[i];
      if (!J) {
        J = this.jets[i] = this.openings(i);
        this.char[i] = E.damage(b[6]);
      }
      {
        const n = E.loose(b[6]),
          q = new Float32Array(E.memory.buffer, E.looseAt(), n * 4);
        J.loose = Array.from({ length: n }, (_, k) => [q[k * 4], q[k * 4 + 1], q[k * 4 + 2], q[k * 4 + 3]]);
      }
      const rest = J.loose.reduce((a, q) => a + q[3], 0) * 0.1, // the flames on the walls and the roof count too
        big = J.reduce((a, j) => a + j.f, 0) + rest * 0.6,
        // burns down in this many seconds with everything alight; bigger buildings take longer
        T = (LOSE - Math.min(14, H0 * 0.6)) * Math.min(1.5, Math.sqrt((b[3] * b[4]) / 60));
      this.char[i] = Math.max(E.damage(b[6]), this.char[i] + ((dt * 0.56) / T) * Math.min(1, 0.12 + (1.1 * big) / J.length));
      // water from everybody, wherever it hits the building
      J.pool = Math.min(160, J.pool + E.lead(b[6], Math.min(1, 0.05 + (1.1 * (big - rest * 0.6)) / J.length), Math.max(0, Math.min(4, (this.char[i] - E.damage(b[6])) * 90))));
      if (this.lit) J.t += dt;
      const mine = this.ground.find((u) => u.finger && u.landT == this.t0 && u.cover && u.cover.i == i),
        kg = Math.min(J.pool, Math.max(J.pool * dt * 1.5, 0.02));
      J.pool -= kg;
      let near = null, // what the water that is not aimed at any flames works on
        nd = 1e9;
      const by = this.ground.find((u) => u.finger && u.landT == this.t0 && u.land && u.aim0),
        from = by ? by.aim0 : [b[1], 0, b[2]];
      for (const j of J) {
        const d = Math.hypot(j.x - from[0], j.z - from[2]) - j.f;
        if (j.f > 0 && d < nd && !(mine && mine.cover.j == j)) (nd = d), (near = j);
      }
      const gas = this.gasOn(i);
      for (const j of J) {
        const hit = s && j.f > 0 && this.coverOf(j, s.x, s.y, s.z) > 0.25;
        let k = 0; // how much smaller the flames get, per second
        if (hit) k += 1.4;
        if (mine && mine.cover.j == j) {
          k += (pw(mine) / KNOCK) * (0.45 + 0.55 * mine.cover.c) * this.suit(mine, j) * (mine.cover.hit ? 1 : 0.6);
        }
        if (j == near) {
          k += Math.min(0.4, kg / dt / SOAK);
          // the player's hose is on the building but not on any flames: it still helps, at about half speed
          if (by && !mine && this.under(by.land.x, by.land.z) == i) k += (0.5 * pw(by)) / KNOCK;
        }
        j.cover = mine && mine.cover.j == j ? mine.cover.c : hit ? 1 : 0;
        if (j.cover) this.into = i;
        j.boom = Math.max(0, j.boom - dt);
        j.wet = Math.max(0, j.wet - dt);
        j.hitT = k > 0.03 ? 0 : j.hitT + dt;
        if (j.cover) j.spat = true;
        if (j.f > 0) {
          if (k > 0) j.f -= k * dt;
          else if (j.spat) {
            // beaten part of the way down: it comes back slowly, and only a little, so that going from one to the next is never for nothing
            if (j.hitT > 5) j.f = Math.max(j.f, Math.min(j.max, j.low + 0.2, j.f + dt * 0.03));
          } else if (j.hitT > 4) j.f = Math.min(j.max, j.f + dt * 0.1);
          if (gas) j.f = Math.max(j.f, 0.36 * j.max); // water alone never puts out a gas flame
          j.low = Math.min(j.low ?? 1, j.f);
          if (j.boom && k < 0.03) j.f = Math.min(j.max * 0.7, j.f + dt * 0.8);
          if (j.f < 0.06) {
            // out, and it stays out: the wall around it is soaked
            j.f = 0;
            j.wet = 16;
            // it can break out again, but later and smaller each time, so that one crew always gets to the end
            j.outs = (j.outs || 0) + 1;
            j.at = J.t + 20 + 15 * j.outs;
            j.max *= 0.55;
            j.spat = false;
            j.low = 1;
            j.open = false;
            E.outAt(b[6], j.x, j.y, j.z, 2.6, 1);
            this.popped = { x: j.x, y: j.y, z: j.z, i, left: J.filter((q) => q.f > 0).length };
          }
        } else if (!j.open) {
          // breaks out 3 s after dark smoke starts to push through (j.warn). Water on the building puts it off
          if (mine) j.at += dt * 0.3;
          j.warn = Math.max(0, Math.min(1, 1 - (j.at - J.t) / 3));
          if (J.t >= j.at) {
            j.open = true;
            j.boom = 0.9;
            j.warn = 0;
            j.f = 0.15;
            if (J.t > 3) ev.push({ k: 'burst', j });
          }
        }
        if (j.wet > 0 && this.look % 20 == 0) E.outAt(b[6], j.x, j.y, j.z, 2.2, 0.8);
      }
      // the rest of the flames on the building: quickly under the circle, slowly from water anywhere on it
      {
        const a = by && (mine || this.under(by.land.x, by.land.z) == i) ? by.aim0 : null,
          r = this.ringR || this.me.spread + 0.6,
          far = (a ? pw(by) / 13 : 0) + Math.min(0.12, kg / dt / SOAK / 3);
        if (s && this.under(s.x, s.z) == i) E.douse(b[6], s.x, s.y, s.z, this.me.size, 2 * dt, 0.6 * dt);
        if (a) E.douse(b[6], a[0], a[1], a[2], r, (pw(by) / 1.8) * dt, far * dt);
        else if (far > 0) E.douse(b[6], 0, 0, 0, 0, 0, far * dt);
      }
      const now = J.reduce((a, j) => a + j.f, 0) + rest;
      J.heat = now / J.length;
      J.top = Math.max(J.top, now);
      J.left = now / Math.max(0.01, J.top);
      if (J.t > 2 && !J.loose.length && !J.some((j) => j.f > 0)) {
        E.outHouse(b[6]);
        this.jets[i] = null;
      }
    });
  }
  // the water blast: half a second of everything at one spot, thrown from the nearest hose
  blast(x, y, z) {
    const M = this.me;
    if (!M.kg || M.wait > 0 || !this.lit || this.over) return null;
    let u = null,
      bs = 1e9;
    for (const o of this.ground) {
      if (!o.flow || (o.st != 'ok' && o.st != 'shelter')) continue;
      const d = Math.hypot(o.x - x, o.z - z) - (o.finger ? 99 : 0);
      if (d < bs) (bs = d), (u = o);
    }
    if (!u) return null;
    M.wait = M.cool;
    M.shot = { x, y, z, t: 0, x0: u.x, z0: u.z, y0: u.kind == 'truck' ? 2.9 : 1.5 };
    return u;
  }
  // where a blast does the most good: the thickest fire, homes first
  worst() {
    let b = null,
      bs = -1;
    for (const t of this.targets) {
      if (!t.k) continue;
      let c = t.k == 2 ? (t.own ? 5 : 14) : t.k == 3 ? 6 : 0;
      for (const o of this.targets) if (o.k == 1 && Math.hypot(o.x - t.x, o.z - t.z) < this.me.size) c += 1 + Math.min(1, o.h * 0.2);
      c -= t.hd * 0.15;
      if (c > bs) (bs = c), (b = t);
    }
    return b;
  }
  blastTick(dt) {
    const M = this.me,
      s = M.shot;
    M.wait = Math.max(0, M.wait - dt);
    if (!s) return;
    const D = 0.5,
      y0 = this.E.groundAt(s.x0, s.z0) + s.y0,
      n = 9;
    for (let i = 0; i < n; i++) this.E.jet(s.x0, y0, s.z0, s.x, s.y, s.z, ((M.kg / D) * this.hk) / n, dt, M.size);
    if ((s.t += dt) >= D) M.shot = null;
  }
  release(id) {
    const u = this[id];
    if (!u || !u.finger) return;
    u.finger = false;
    u.think = 0;
    const j = u.jobs && u.jobs[0],
      a = u.aim || (j && j.aim);
    if (j && j.finger) {
      j.finger = false;
      j.auto = true;
    }
    if (!a || !this.lit) return;
    let b = null,
      bs = 5;
    for (const t of this.targets) {
      const d = Math.hypot(t.x - a[0], t.z - a[2]);
      if (d < bs) (bs = d), (b = t);
    }
    if (b) u.cmd = { k: 'hit', x: b.x, y: b.y, z: b.z, i: b.k == 2 ? b.i : undefined, miss: 0 };
    u.post = b && b.k == 2 ? { home: b.i } : { x: a[0], z: a[2] };
  }
  // how strong a building's fire is, and how much of the building is left, both from 0 to 1
  vital(i) {
    const b = this.L.b[i],
      E = this.E;
    return [
      // the fire inside; once that is out, the last flames on the walls
      this.jets[i] ? this.jets[i].left || 0 : E.houseLit(b[6]) == 2 ? 1 : Math.min(0.2, E.dbg(5, b[6]) / 40),
      Math.max(0, 1 - E.damage(b[6]) / 0.55),
    ];
  }
  // ---------- digging and burning, by one unit at a time; the points can keep growing while the finger draws ----------
  order(id, act, pts) {
    const u = this[id];
    if (!u || !u.jobs) return null;
    const digs = act == 'dig' || act == 'burn';
    if (u.st != 'ok' && !(u.st == 'plane' && digs)) return null;
    if (digs && (this.lit || u.dug > u.dig0 - 1)) return null;
    const j = { act, p: pts, open: false, held: false, digs };
    if (digs) {
      pts.forEach((q, i) => {
        const s = this.safeDig(q);
        if (s !== q) pts[i] = s;
      });
      this.fit(j, u);
    }
    u.jobs = [j];
    u.way = null;
    u.at = false;
    u.saw = 0;
    if (u.st == 'plane' && digs) this.jumpTo(u, ...pts[0]);
    return j;
  }
  // a point under a house is moved to just outside its nearest wall
  outside(q, m) {
    for (const b of this.L.b) {
      if (this.state[b[6]] == 3) continue;
      const dx = q[0] - b[1],
        dz = q[1] - b[2],
        w = b[3] / 2 + m,
        h = b[4] / 2 + m;
      if (Math.abs(dx) < w && Math.abs(dz) < h) {
        if (w - Math.abs(dx) < h - Math.abs(dz)) return [b[1] + (dx < 0 ? -w : w), q[1]];
        return [q[0], b[2] + (dz < 0 ? -h : h)];
      }
    }
    return q;
  }
  cancel(id) {
    const u = this[id];
    if (!u) return false;
    if (u.cool) {
      u.post = null;
      if (!this.canMove(id)) return false;
      u.run = null;
      u.wait = 0;
      return true;
    }
    if (!u.jobs || !u.jobs.length) return false;
    u.jobs = [];
    u.way = null;
    u.saw = 0;
    return true;
  }
  nearest(q) {
    let d = 99,
      at = null;
    const E = this.E,
      m = E.flames(),
      f = new Float32Array(E.memory.buffer, E.flameData(), m * 8);
    for (let i = 0; i < m; i++) {
      const e = Math.hypot(f[i * 8] - q[0], f[i * 8 + 2] - q[1]);
      if (e < d) (d = e), (at = [f[i * 8], f[i * 8 + 2], f[i * 8 + 1], 1]);
    }
    const n = E.smoulders(),
      s = new Float32Array(E.memory.buffer, E.smoulderData(), n * 3);
    for (let i = 0; i < n; i++) {
      const e = Math.hypot(s[i * 3] - q[0], s[i * 3 + 2] - q[1]);
      if (e < d) (d = e), (at = [s[i * 3], s[i * 3 + 2], s[i * 3 + 1], 0]);
    }
    return at && { d, at };
  }
  // clear a ring round a home, starting on the side the fire will come from
  ringOf(i, U) {
    const b = this.L.b[i],
      h = U.half,
      w = b[3] / 2 + 2 + h,
      d = b[4] / 2 + 2 + h,
      cs = Math.cos(b[5]),
      sn = Math.sin(b[5]),
      p = [],
      R = 2.6,
      W = this.C.wind,
      A = this.A;
    const side = (x, z, a) => {
      for (let q = 0; q <= 3; q++) {
        const t = a + ((q / 3) * Math.PI) / 2;
        p.push([x + Math.cos(t) * R, z + Math.sin(t) * R]);
      }
    };
    side(w - R, d - R, 0);
    side(R - w, d - R, Math.PI / 2);
    side(R - w, R - d, Math.PI);
    side(w - R, R - d, Math.PI * 1.5);
    let o = p.map(([x, z]) => [b[1] + x * cs + z * sn, b[2] - x * sn + z * cs]);
    const f = [];
    o.forEach((q, k) => {
      const n = o[(k + 1) % o.length],
        m = Math.ceil(Math.hypot(n[0] - q[0], n[1] - q[1]) / 1.2);
      for (let e = 0; e < m; e++) f.push([q[0] + ((n[0] - q[0]) * e) / m, q[1] + ((n[1] - q[1]) * e) / m]);
    });
    const n = f.length;
    let best = 0,
      bs = 1e9;
    f.forEach((q, k) => {
      const e = (q[0] - b[1]) * W[0] + (q[1] - b[2]) * W[1];
      if (e < bs) (bs = e), (best = k);
    });
    const s0 = best + n - Math.round(n * 0.3),
      s1 = best + Math.round(n * 0.3),
      D = (k) => Math.hypot(f[k % n][0] - U.x, f[k % n][1] - U.z),
      fwd = D(s0) <= D(s1),
      out = [];
    for (let k = 0; k <= n + 1; k++) out.push(f[(((fwd ? s0 + k : s1 - k) % n) + n) % n]);
    return out.map((q) => this.outside([Math.max(A[0] - 1, Math.min(A[2] + 1, q[0])), Math.max(A[1] - 1, Math.min(A[3] + 1, q[1]))], 1.2));
  }
  // roads do not burn, so nobody digs there: crews walk across, and it does not count as digging
  onRoad(x, z) {
    return !this.L.wild && !!this.L.rx && Math.abs(this.L.rx(z) - x) < (this.L.city ? 3.2 : 1.75);
  }
  // how much of the way from a to b has to be dug
  digLen(a, b) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.ceil(l / 0.4));
    let k = 0;
    for (let i = 0; i < n; i++) k += !this.onRoad(a[0] + ((b[0] - a[0]) * (i + 0.5)) / n, a[1] + ((b[1] - a[1]) * (i + 0.5)) / n);
    return (l * k) / n;
  }
  // digging is limited: a plan can never be longer than what is left
  fit(j, u) {
    let left = (u.dig0 - u.dug) / (j.act == 'burn' ? 0.5 : 1),
      p = j.p;
    j.full = false;
    for (let i = 1; i < p.length; i++) {
      const l = this.digLen(p[i - 1], p[i]);
      if (l > left) {
        const k = left / l;
        p[i] = [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k];
        p.length = i + 1;
        j.full = true;
        return;
      }
      left -= l;
    }
  }
  digLeft(id) {
    const u = this[id];
    if (!u || !u.dig0) return 0;
    let l = u.dig0 - u.dug;
    const j = u.jobs[0];
    if (j && j.digs)
      for (let i = 1; i < j.p.length; i++) l -= this.digLen(j.p[i - 1], j.p[i]) * (j.act == 'burn' ? 0.5 : 1);
    return Math.max(0, l);
  }
  // "look after this home": before the fire that means a ring first, then standing guard
  protect(id, i) {
    const u = this[id];
    if (!u || this.state[i] == 3) return null;
    if (!this.lit && u.dig0 && !this.ringed[i] && u.dig0 - u.dug > 14) {
      const j = this.order(id, 'dig', this.ringOf(i, u));
      if (j) {
        j.home = i;
        u.post = { home: i };
        return j;
      }
    }
    return this.send(id, { home: i }) ? { guard: true } : null;
  }
  // several crews on one home share its ring: each digs its own stretch of it
  protectAll(ids, i) {
    const D = ids.filter((id) => {
      const u = this[id];
      return u && u.dig0 && u.dig0 - u.dug > 14 && (u.st == 'ok' || u.st == 'plane');
    });
    if (this.lit || this.ringed[i] || D.length < 2 || this.state[i] == 3) {
      let n = 0;
      for (const id of ids) if (this.protect(id, i)) n++;
      return n ? { guard: true } : null;
    }
    const ring = this.ringOf(i, this[D[0]]),
      m = ring.length - 1,
      arcs = D.map((_, k) => ring.slice(Math.floor((m * k) / D.length), Math.floor((m * (k + 1)) / D.length) + 1));
    for (const a of arcs) {
      let b = null,
        bs = 1e9;
      for (const id of D) {
        if (this[id].arc) continue;
        const u = this[id],
          d = Math.min(Math.hypot(a[0][0] - u.x, a[0][1] - u.z), Math.hypot(a[a.length - 1][0] - u.x, a[a.length - 1][1] - u.z));
        if (d < bs) (bs = d), (b = id);
      }
      const u = this[b];
      u.arc = 1;
      if (Math.hypot(a[0][0] - u.x, a[0][1] - u.z) > Math.hypot(a[a.length - 1][0] - u.x, a[a.length - 1][1] - u.z)) a.reverse();
      const j = this.order(
        b,
        'dig',
        a.map((q) => [...q]),
      );
      if (j) {
        j.home = i;
        u.post = { home: i };
      }
    }
    for (const id of D) this[id].arc = 0;
    for (const id of ids) if (!D.includes(id)) this.send(id, { home: i });
    return { shared: true };
  }
  // every place that is about to catch fire (again), close ones joined: x, y, z, and how far along from 0 to 1
  warming() {
    const n = this.E.warms(),
      d = new Float32Array(this.E.memory.buffer, this.E.warmData(), n * 4),
      o = [],
      add = (x, y, z, p, edge) => {
        const c = o.find((c) => Math.hypot(c.x - x, c.z - z) < 3.4);
        if (!c) o.push({ x, y, z, p, edge });
        else if (p > c.p) Object.assign(c, { x, y, z, p, edge });
      };
    for (let i = 0; i < n; i++) add(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3], 0);
    for (const q of this.brew) add(q.x, this.E.groundAt(q.x, q.z), q.z, 1 - q.t / BREW, 1);
    return o;
  }
  // glowing ground close together counts as one spot; the last number says how hot it still is, from 1 down to nothing
  hotSpots() {
    const n = this.E.smoulders(),
      s = new Float32Array(this.E.memory.buffer, this.E.smoulderData(), n * 3),
      g = new Float32Array(this.E.memory.buffer, this.E.smoulderHeat(), n),
      o = [];
    for (let i = 0; i < n; i++) {
      const x = s[i * 3],
        y = s[i * 3 + 1],
        z = s[i * 3 + 2],
        w = g[i],
        c = o.find((c) => Math.hypot(c[0] / c[3] - x, c[2] / c[3] - z) < 5);
      if (c) {
        c[0] += x * w;
        c[1] += y * w;
        c[2] += z * w;
        c[3] += w;
        c[4] = Math.max(c[4], w);
        c[5]++;
      } else o.push([x * w, y * w, z * w, w, w, 1]);
    }
    return (this.spots = o
      .map((c) => [c[0] / c[3], c[1] / c[3], c[2] / c[3], c[5], Math.min(1, c[4] * (0.6 + 0.4 * Math.min(1, c[5] / 6)))])
      .filter((c) => c[4] > 0.09));
  }
  // the nearest place to fill up: a hydrant, a water tender, and for people on foot any big engine
  tap(u) {
    let b = null,
      d = 1e9,
      src = null;
    for (const h of this.L.hyd) {
      const e = Math.hypot(h[0] - u.x, h[1] - u.z);
      if (e < d) (d = e), (b = h), (src = null);
    }
    if (!u.tender)
      for (const t of this.trucks)
        if (t != u && t.st != 'down' && (t.tender ? t.water > 60 : u.kind == 'crew' && t.type == 'engine')) {
          const e = Math.hypot(t.x - u.x, t.z - u.z);
          if (e < d) (d = e), (b = [t.x, t.z]), (src = t);
        }
    return { d, b, src };
  }
  // the blade cannot push over pines without chainsaws
  noBlade(u, x, z) {
    if (this.saws) return false;
    for (const t of this.L.trees)
      if (t[2] && Math.hypot(t[0] - x, t[1] - z) < u.half + 0.5 && this.E.treeFuel(t[4]) > 0.05 && !this.E.treeCut(t[4])) return true;
    return false;
  }
  halfOf(id) {
    const u = this[id];
    if (u.cool) return u.kind == 'plane' ? 2.4 : (u.run && !u.run.hover ? 2.4 : 3) * u.size;
    const j = u.jobs && u.jobs[0];
    return j && j.act == 'burn' ? 1 : u.half;
  }
  // an aircraft can be sent somewhere else until its load leaves
  canMove(id) {
    const q = this[id] && this[id].run;
    return !!q && !q.said && (q.hover || q.s < -24);
  }
  redirect(id, p) {
    const h = this[id];
    if (!this.canMove(id)) return false;
    if (h.run.hover) {
      h.run.tx = p.x;
      h.run.tz = p.z;
      h.run.v *= 0.5;
      return true;
    }
    return false;
  }
  aimRun(id, a, b) {
    const h = this[id],
      q = h.run;
    if (q.hover) {
      q.tx = a[0];
      q.tz = a[1];
      if (h.post && h.post.home === undefined) h.post = { x: a[0], z: a[1] };
      return;
    }
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.max(0.1, Math.hypot(dx, dz));
    q.dx = dx / l;
    q.dz = dz / l;
    q.len = Math.max(h.kind == 'heli' ? 5 : 12, Math.min(h.len, l));
    q.a = [...a];
    q.b = [a[0] + q.dx * q.len, a[1] + q.dz * q.len];
    q.x = a[0] + q.dx * q.s;
    q.z = a[1] + q.dz * q.s;
  }
  // run to the nearest cool spot
  flee(id) {
    const u = this[id],
      E = this.E;
    if (!u || u.st != 'ok') return;
    if (u.jobs) u.jobs = [];
    u.saw = 0;
    let b = null,
      bs = 1e9;
    for (let r = 4; r < 40; r += 3)
      for (let a = 0; a < 6.28; a += 0.4) {
        const x = u.x + Math.cos(a) * r,
          z = u.z + Math.sin(a) * r;
        if (x < this.A[0] || z < this.A[1] || x > this.A[2] || z > this.A[3] || E.cellLit(x, z)) continue;
        const s = E.heatAt(x, z) * 4 + r + (E.cellFuel(x, z) > 0.03 ? 5 : 0);
        if (s < bs) (bs = s), (b = [x, z]);
      }
    if (!b) return;
    if (u.kind == 'truck') {
      this.drive(u, b[0], b[1]);
      u.back = 2.5;
    } else {
      u.way = route(this, u.x, u.z, b[0], b[1], u.kind == 'dozer');
      u.run = true;
    }
  }
  // send a truck somewhere; returns where it will really stop
  drive(T, x, z) {
    const L = this.L;
    if (!T || T.st == 'down') return null;
    for (const o of this.trucks) if (o != T && !o.way.length && Math.hypot(o.x - x, o.z - z) < 3.6) z += (T.z > z ? 1 : -1) * 4.6;
    z = Math.max(this.A[1] + 1, Math.min(this.A[3] - 1.5, z));
    if (!T.off) {
      let b = 6,
        bd = 1e9;
      for (let q = Math.ceil(this.A[1]) + 1; q < this.A[3] - 1; q++) {
        const d = Math.hypot(L.rx(q) - x, q - z);
        if (d < bd) (bd = d), (b = q);
      }
      T.way = [];
      const s = Math.sign(b - T.z);
      for (let q = T.z + s; s * (b - q) > 0; q += s) T.way.push([L.rx(q), q]);
      T.way.push([L.rx(b), b]);
    } else {
      const w = route(this, T.x, T.z, x, z, T.boat ? 'boat' : true);
      if (!w || !w.length) return null;
      T.way = w;
    }
    T.goal = T.way[T.way.length - 1];
    return T.goal;
  }
  // drive close enough to reach a target, on the side away from the flames
  near2(T, x, z) {
    const L = this.L;
    if (!T.off) {
      let b = null,
        bs = 1e9;
      for (let q = Math.ceil(this.A[1]) + 1; q < this.A[3] - 1; q += 1.5) {
        const d = Math.hypot(L.rx(q) - x, q - z);
        if (d > T.reach * 0.88) continue;
        const s = Math.abs(q - T.z) * 0.5 + Math.max(0, this.E.heatAt(L.rx(q), q) - 10) * 2 + Math.max(0, 9 - d) * 2;
        if (s < bs) (bs = s), (b = q);
      }
      if (b !== null) this.drive(T, L.rx(b), b);
      return;
    }
    const d = Math.max(0.1, Math.hypot(x - T.x, z - T.z)),
      k = (T.reach * 0.6) / d,
      W = this.C.wind,
      l = Math.hypot(W[0], W[1]);
    let to = this.outside(
      [
        Math.max(this.A[0] + 1, Math.min(this.A[2] - 1, x + (T.x - x) * k + (W[0] / l) * 2.5)),
        Math.max(this.A[1] + 1, Math.min(this.A[3] - 1, z + (T.z - z) * k + (W[1] / l) * 2.5)),
      ],
      2,
    );
    this.drive(T, to[0], to[1]);
  }
  // aircraft: a tap (a = b) makes the helicopter hover and dump right there; a swipe lays the load along the line
  pass(id, a, b) {
    const h = this[id];
    if (!h || h.wait > 0 || h.run) return false;
    let dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz);
    h.wait = h.cool;
    const heli = h.kind == 'heli';
    if (heli && l < 4) {
      const s = a[0] > 30 ? 1 : -1;
      h.run = { hover: true, x: a[0] + s * 42, z: a[1] + 10, tx: a[0], tz: a[1], dx: -s * 0.97, dz: -0.23, t: 0, s: -42, len: 0, v: 0 };
      return true;
    }
    if (l < 1) {
      dx = this.C.wind[1];
      dz = -this.C.wind[0];
      l = Math.hypot(dx, dz);
    }
    dx /= l;
    dz /= l;
    const len = Math.max(heli ? 5 : 12, Math.min(h.len, l)),
      v = heli ? 24 : 40,
      s = heli ? -58 : -104;
    h.run = { x: a[0] + dx * s, z: a[1] + dz * s, dx, dz, a: [...a], b: [a[0] + dx * len, a[1] + dz * len], len, s, v };
    return true;
  }
  // ---------- people and the bulldozer ----------
  // one step towards cooler ground; false when it is no better anywhere
  cooler(u, dt, go) {
    const E = this.E;
    if ((u.look = (u.look || 0) - dt) <= 0 || !u.out) {
      u.look = 0.12;
      let b = null,
        bs = (E.heatAt(u.x, u.z) + (E.cellLit(u.x, u.z) ? 60 : 0)) * 0.97;
      for (let a = 0; a < 6.28; a += 0.52)
        for (const r of [1.6, 3.6]) {
          const x = u.x + Math.cos(a) * r,
            z = u.z + Math.sin(a) * r;
          if (x < this.A[0] || z < this.A[1] || x > this.A[2] || z > this.A[3]) continue;
          const o = this.outside([x, z], 0.6);
          if (o[0] != x || o[1] != z) continue;
          const h = E.heatAt(x, z) + (E.cellLit(x, z) ? 60 : 0) + (E.cellFuel(x, z) > 0.05 ? 1.5 : 0);
          if (h < bs) (bs = h), (b = [Math.cos(a), Math.sin(a)]);
        }
      u.out = b;
    }
    if (!u.out) return false;
    go(u.x + u.out[0] * 2, u.z + u.out[1] * 2, 10.5 * dt);
    return true;
  }
  crewTick(u, dt, ev) {
    const E = this.E,
      L = this.L;
    u.dig = false;
    u.moving = false;
    u.spray = false;
    if (u.st == 'plane') {
      if (this.lit && this.ft > 5) {
        let b = null,
          bs = 1e9;
        L.b.forEach((q, i) => {
          if (this.state[i] == 3 || this.safe[i]) return;
          let d = 99;
          for (const t of this.targets) if (t.k) d = Math.min(d, this.toHome(i, t.x, t.z));
          for (const o of this.ground) if (o != u && o.post && o.post.home == i) d += 9;
          if (d < bs) (bs = d), (b = i);
        });
        if (b !== null) {
          u.post = { home: b };
          const s = this.stand(u);
          u.post = null;
          this.jumpTo(u, s[0], s[1]);
        }
      }
      return;
    }
    if (u.st == 'fly') {
      u.t += dt;
      if (u.t > 2.8) {
        u.st = 'ok';
        u.heat = 0;
        if (u.cmd) this.obey(u);
        ev.push({ k: 'landed', u });
      }
      return;
    }
    if (u.st == 'lost') {
      u.t += dt;
      if (u.t > 16) {
        Object.assign(u, {
          st: u.jump ? 'plane' : 'ok',
          heat: 0,
          jobs: [],
          way: null,
          post: null,
          water: u.cap,
          x: L.rx(this.A[3] - 2) + 2.4,
          z: this.A[3] - 2,
        });
        ev.push({ k: 'newcrew', u });
      }
      return;
    }
    const q = E.heatAt(u.x, u.z),
      burn = u.jobs[0] && u.jobs[0].act == 'burn' && u.at ? 2.6 : 1;
    u.q = q;
    if (u.st == 'shelter') {
      u.t += dt;
      if (u.kind == 'dozer') {
        if (u.t > 9) {
          u.st = 'ok';
          u.heat = 0.3;
          ev.push({ k: 'safe', u });
        }
        return;
      }
      u.in = Math.max(0, (u.in || 0) + (q > 26 ? dt / 9 : -dt * 0.05));
      if (u.in >= 1) {
        u.st = 'lost';
        u.t = 0;
        this.fee += 40;
        ev.push({ k: 'hurt', u });
        return;
      }
      const near = this.trucks.some((T) => T.st != 'down' && Math.hypot(T.x - u.x, T.z - u.z) < 7);
      u.near = near;
      u.res = Math.max(0, (u.res || 0) + (near ? dt / 1.3 : q < 9 || (u.t > 14 && q < 18) ? dt / 6 : -dt * 0.1));
      if (u.res >= 1) {
        u.st = 'ok';
        u.heat = 0.25;
        u.res = u.in = 0;
        this.flee(u.id);
        ev.push({ k: 'safe', u, near });
      }
      return;
    }
    u.heat = Math.max(0, Math.min(1, u.heat + dt * (q > u.tol * burn ? Math.min(0.55, 0.12 + (q - u.tol * burn) / (u.tol * 3.2)) : -0.22)));
    if (u.heat > 0.45 && !u.said) {
      u.said = true;
      ev.push({ k: 'hot', u });
    }
    if (u.heat < 0.1) u.said = false;
    if (u.heat >= 1) {
      this.trap++;
      u.st = 'shelter';
      u.t = 0;
      u.res = 0;
      u.in = 0;
      u.jobs = [];
      u.way = null;
      u.run = false;
      ev.push({ k: 'trapped', u });
      return;
    }
    const go = (x, z, v) => {
      const dx = x - u.x,
        dz = z - u.z,
        l = Math.hypot(dx, dz),
        m = Math.min(l, v),
        x0 = u.x,
        z0 = u.z;
      if (l > 1e-3) {
        u.x += (dx / l) * m;
        u.z += (dz / l) * m;
        this.dry(u, x0, z0);
        u.yaw = Math.atan2(-dx, -dz);
        u.moving = true;
      }
      return l - m < 1e-3 ? v - m : -1;
    };
    const walk = (u.kind == 'dozer' ? 10 : 11) * dt,
      follow = () => {
        let left = walk;
        while (u.way.length && left > 0) {
          const w = u.way[0];
          if (u.kind == 'crew' && this.lit && !u.run) {
            const l = Math.hypot(w[0] - u.x, w[1] - u.z);
            if (l > 0.3) {
              const k = Math.min(l, 2) / l,
                x = u.x + (w[0] - u.x) * k,
                z = u.z + (w[1] - u.z) * k,
                h = E.heatAt(x, z);
              if ((h > u.tol * 0.95 || E.cellLit(x, z)) && h > q) {
                u.stop = (u.stop || 0) + dt;
                if (u.stop > 0.3) {
                  u.stop = 0;
                  u.tries = (u.tries || 0) + 1;
                  const e = u.way[u.way.length - 1];
                  if (u.tries > 4) {
                    u.tries = 0;
                    u.way = [];
                    ev.push({ k: 'hotway', u });
                    return true;
                  }
                  u.way = route(this, u.x, u.z, e[0], e[1], false) || [];
                }
                if (q > u.tol * 0.7) this.cooler(u, dt, go);
                return false;
              }
            }
          }
          left = go(w[0], w[1], left);
          if (left >= 0) u.way.shift();
        }
        return !u.way.length;
      };
    if (u.run) {
      if (!u.way || follow()) {
        u.run = false;
        u.way = null;
      }
      return;
    }
    let j = u.jobs[0];
    if (j && j.held) return;
    if (!j) {
      if (u.cmd && u.heat < 0.5) {
        if (u.cmd.k == 'go') u.cmd = null;
        else if (!this.mark(u)) u.cmd = null;
        else {
          this.obey(u);
          j = u.jobs[0];
        }
      }
      if (!j && u.heat > 0.4) {
        this.flee(u.id);
        return;
      }
      if (!j && u.kind == 'crew' && this.lit && q > u.tol * 0.6 && this.cooler(u, dt, go)) return;
      if (!j && u.kind == 'crew') this.crewThink(u, dt);
      j = u.jobs[0];
      if (!j) return;
    }
    if (!u.way && !j.at) {
      if (!j.p.length) {
        if (!j.open) {
          u.jobs.shift();
        }
        return;
      }
      u.way = route(this, u.x, u.z, j.p[0][0], j.p[0][1], false) || [[...j.p[0]]];
      u.way.push([...j.p[0]]);
    }
    if (!j.at) {
      u.at = false;
      if (j.near && u.cmd && Math.hypot(u.cmd.x - u.x, u.cmd.z - u.z) < u.reach * 0.9) {
        this.fight(u, u.cmd);
        return;
      }
      if (j.act == 'go' && !j.cmd && u.kind == 'crew' && this.lit && (u.think -= dt) <= 0) {
        u.think = 0.5;
        const t = this.choose(u);
        if (t && Math.hypot(t.x - u.x, t.z - u.z) < u.reach + 7) {
          this.fight(u, t);
          return;
        }
      }
      if (!follow() || j.open) return;
      j.at = true;
      u.at = true;
      u.way = null;
    }
    u.at = true;
    if (u.saw > 0) {
      u.saw -= dt;
      u.dig = true;
      u.sawing = true;
      return;
    }
    u.sawing = false;
    if (j.act == 'go') {
      u.jobs.shift();
      u.at = false;
      u.think = 0;
      if (u.cmd && u.cmd.k == 'go') {
        u.cmd = null;
        u.still = true;
      } else if (j.near && u.cmd) this.fight(u, u.cmd);
      return;
    }
    if (j.act == 'hose') {
      this.hoseTick(u, j, dt, ev, go);
      return;
    }
    if (this.lit && q > u.tol * 0.55 && u.kind == 'crew') {
      u.jobs = [];
      u.way = null;
      u.at = false;
      u.think = 0;
      u.dig = false;
      ev.push({ k: 'back', u });
      this.cooler(u, dt, go);
      return;
    }
    let left = (j.act == 'dig' && !this.onRoad(u.x, u.z) ? u.v : 5.5) * dt;
    while (j.p.length && left > 0) {
      const p = j.p[0],
        x0 = u.x,
        z0 = u.z;
      left = go(p[0], p[1], left);
      if (j.digs && this.onRoad(u.x, u.z)) {
        // nothing to dig on a road: walk across
        u.dig = false;
        if (left >= 0) j.p.shift();
        continue;
      }
      if (j.digs && !u.up) u.dug = Math.min(u.dig0, u.dug + Math.hypot(u.x - x0, u.z - z0) * (j.act == 'burn' ? 0.5 : 1));
      if (left >= 0) j.p.shift();
      if (j.act == 'dig') {
        const D = u.kind == 'dozer',
          up = D && this.noBlade(u, u.x, u.z);
        u.up = up;
        if (up && !j.told) {
          j.told = 1;
          ev.push({ k: 'blade', u });
        }
        if (!up) {
          E.cutTrees(0);
          E.cutLine(u.x, u.z, u.half);
          u.dig = true;
          if (D) {
            for (const t of L.trees)
              if ((!t[2] || this.saws) && !E.treeCut(t[4]) && !E.treeOn(t[4]) && Math.hypot(t[0] - u.x, t[1] - u.z) < u.half + 0.3)
                E.fellTree(t[4], t[0] - u.x + 0.01, t[1] - u.z + 0.2);
          } else if (u.cut) {
            const t = L.trees.find(
              (t) => !E.treeCut(t[4]) && E.treeFuel(t[4]) > 0.02 && !E.treeOn(t[4]) && Math.hypot(t[0] - u.x, t[1] - u.z) < u.half + 1.1,
            );
            if (t) {
              E.fellTree(t[4], t[0] - u.x + 0.01, t[1] - u.z + 0.2);
              u.saw = u.cut * (0.6 + 0.4 * t[3]);
              ev.push({ k: 'timber', x: t[0], z: t[1] });
              break;
            }
          }
        }
      } else {
        u.lay = (u.lay || 0) + Math.hypot(u.x - x0, u.z - z0);
        u.dig = true;
        if (u.lay > 0.6) {
          u.lay = 0;
          E.ignite(u.x, u.z, 0.62);
        }
      }
    }
    if (!j.p.length && !j.open) {
      u.jobs.shift();
      u.at = false;
      if (j.home !== undefined && !this.ground.some((o) => o != u && o.jobs && o.jobs[0] && o.jobs[0].home == j.home)) this.ringed[j.home] = true;
      ev.push({ k: 'jobdone', u, home: j.home });
    }
  }
  // ---------- people ----------
  // front door of a building, or the place where somebody is lost
  door(f) {
    if (f.valve || f.home === undefined) return [f.x, f.z];
    const b = this.L.b[f.home];
    return this.city ? [b[1] + (b[1] > 30 ? -1 : 1) * (b[3] / 2 + 1.1), b[2]] : [b[1], b[2] + b[4] / 2 + 1.3];
  }
  // ---------- rescue: one of the crew runs in by itself, the others keep spraying. The player never has to ask ----------
  // who next? buildings on fire first, then whoever has the least air. Lost people only when the crew comes close: finding them is the job
  next(u) {
    const free = (v) => v.st == 'in' && !this.crews.some((o) => o.runner && o.runner.f == v && !o.runner.back),
      wheel = this.valves.find((v) => v.called && free(v));
    if (wheel) return wheel;
    const s = (f) => (f.home === undefined ? 1 : this.state[f.home] ? 0 : 2) + f.air;
    return this.folk
      .filter(
        (f) =>
          f.st == 'in' &&
          !this.crews.some((o) => o.runner && o.runner.f == f && !o.runner.back) &&
          (f.home !== undefined ? this.state[f.home] || this.lit : Math.hypot(f.x - u.x, f.z - u.z) < 22),
      )
      .sort((a, b) => s(a) - s(b))[0] || (this.ft > 25 && this.valves.find(free)); // nobody thought of the gas: a crew goes by itself in the end
  }
  // is the gas still on in this building?
  gasOn(i) {
    return this.valves.some((v) => v.i == i && v.st == 'in');
  }
  // "shut off the gas": the nearest free runner goes
  turnOff(v) {
    if (!v || v.st != 'in' || v.called) return false;
    v.called = true;
    return true;
  }
  gasTick(dt, ev) {
    for (const v of this.valves) {
      if (v.st != 'in') continue;
      if (this.state[v.i] == 3) {
        v.st = 'gone';
        continue;
      }
      v.by = this.crews.find((u) => u.runner && u.runner.at && u.runner.f == v) || null;
      if (!v.by) continue;
      v.p += dt / 2.4;
      if (v.p < 1) continue;
      v.st = 'out';
      // without the gas the flames drop at once
      for (const j of this.jets[v.i] || []) j.f *= 0.6;
      ev.push({ k: 'gasoff', v });
    }
  }
  runTick(dt) {
    for (const u of this.crews) {
      let r = u.runner;
      if (!r) {
        const f = u.st == 'ok' && this.next(u);
        if (!f) continue;
        r = u.runner = { f, x: u.x, z: u.z, yaw: u.yaw || 0, way: null, back: false, at: false };
      }
      if (!r.back && r.f.st != 'in') (r.back = true), (r.way = null), (r.at = false);
      if (r.at) continue; // inside, see folkTick
      if (r.back) {
        const d = Math.hypot(u.x - r.x, u.z - r.z);
        if (d < 1.8 || u.st == 'lost') {
          u.runner = null;
          continue;
        }
        if (r.way && (!r.way.length || Math.hypot(r.way[r.way.length - 1][0] - u.x, r.way[r.way.length - 1][1] - u.z) > 4)) r.way = null; // the crew moved on
      }
      const to = r.back ? [u.x, u.z] : this.door(r.f);
      if (!r.way) r.way = [...(route(this, r.x, r.z, to[0], to[1], false) || []), to];
      let step = Math.max(6.5, u.v * 1.25) * dt;
      while (step > 0 && r.way.length) {
        const [x, z] = r.way[0],
          d = Math.hypot(x - r.x, z - r.z);
        if (d <= step) {
          (r.x = x), (r.z = z), (step -= d);
          r.way.shift();
        } else {
          r.yaw = Math.atan2(r.x - x, r.z - z);
          r.x += ((x - r.x) / d) * step;
          r.z += ((z - r.z) / d) * step;
          step = 0;
        }
      }
      if (!r.way.length && !r.back) r.at = true;
    }
  }
  folkTick(dt, ev) {
    const E = this.E;
    for (const f of this.folk) {
      if (f.st != 'in') continue;
      const q = this.door(f),
        b = f.home === undefined ? null : this.L.b[f.home],
        s = b ? this.state[f.home] : 0;
      if (s == 3) {
        f.air = 0;
      } else if (b) {
        if (this.lit && s == 2) f.air -= dt / f.air0;
        else if (this.lit && s == 1) f.air -= (dt / f.air0) * 0.4;
      } else if (this.lit) {
        const h = E.heatAt(f.x, f.z);
        if (h > 7) f.air -= (dt / f.air0) * Math.min(6, h / 7);
        else f.air = Math.min(1, f.air + dt * 0.02);
      }
      if (f.air < 0.45 && !f.cry) {
        f.cry = true;
        ev.push({ k: 'cry', f });
      }
      if (f.air <= 0) {
        f.st = 'hurt';
        this.fee += 30 * f.n;
        ev.push({ k: 'folkhurt', f });
        continue;
      }
      // somebody is with them: a runner, or a brush truck for people lost outdoors
      const near = [
        ...this.crews.filter((u) => u.runner && u.runner.at && u.runner.f == f),
        ...(b ? [] : this.trucks.filter((u) => u.st == 'ok' && u.off && Math.hypot(u.x - q[0], u.z - q[1]) < 4.2)),
      ];
      f.by = near[0] || null;
      if (near.length) {
        f.p += (dt / (f.n * 1.5 + 0.6)) * Math.min(2, near.length);
        if (f.p >= 1) {
          f.st = 'out';
          this.saves += f.n;
          for (const u of near) if (u.runner && u.runner.f == f) u.runner.with = f.n; // they walk back together
          ev.push({ k: 'folkout', f });
        }
      } else f.p = Math.max(0, f.p - dt * 0.2);
    }
  }
  fight(u, t) {
    const j = this.order(u.id, 'hose', [[t.x, t.z]]);
    if (j) {
      j.auto = true;
      j.at = true;
      j.aim = [t.x, t.y, t.z];
      u.mark = [t.x, t.z];
    }
    return j;
  }
  // nobody told them what to do this second: fight what matters most in their area, otherwise wait at their post
  crewThink(u, dt) {
    if ((u.think -= dt) > 0) return;
    u.think = 0.45;
    u.mark = null;
    if (this.lit) {
      const t = this.choose(u);
      if (t && this.E.heatAt(t.x, t.z) < u.tol * 5) {
        this.fight(u, t);
        return;
      }
    }
    const s = this.stand(u);
    if (s && Math.hypot(s[0] - u.x, s[1] - u.z) > 2.2 && !u.still) {
      const j = this.order(u.id, 'go', [s]);
      if (j) j.auto = true;
      u.still = true;
    } else if (s && Math.hypot(s[0] - u.x, s[1] - u.z) > 6) u.still = false;
  }
  // nobody but the fireboat steps onto the water: slide along the edge, or stay
  dry(u, x0, z0) {
    const W = this.L.water;
    if (!W || u.boat || !W(u.x, u.z) || W(x0, z0)) return;
    if (!W(u.x, z0)) u.z = z0;
    else if (!W(x0, u.z)) u.x = x0;
    else (u.x = x0), (u.z = z0);
  }
  hoseTick(u, j, dt, ev, go) {
    const E = this.E;
    j.p = [[u.x, u.z]];
    if (u.filling) {
      if (!u.self) {
        const t = this.tap(u);
        if (t.d > 3.4) go(t.b[0], t.b[1], Math.min(t.d - 3, 10 * dt));
      }
      if (u.water >= u.cap * (u.self ? 0.6 : 0.95)) u.filling = false;
      if (!j.finger || u.filling) return;
    }
    const C = u.cmd && u.cmd.k == 'hit' && !j.finger ? u.cmd : null;
    if (C) {
      const m = this.mark(u);
      if (!m) {
        u.cmd = null;
        u.post = { x: C.x, z: C.z };
        u.still = true;
        u.scan = 0;
        ev.push({ k: 'done', u });
      } else {
        j.aim = [m.x, m.y, m.z];
        u.mark = [m.x, m.z];
        if (m != C) {
          C.x += (m.x - C.x) * 0.1;
          C.z += (m.z - C.z) * 0.1;
        }
      }
    }
    if (!j.finger && !u.cmd) {
      u.scan = (u.scan || 0) - dt;
      if (u.scan <= 0 || !j.aim) {
        u.scan = 0.14;
        let to = null,
          b = 3.2;
        if (j.aim)
          for (const t of this.targets) {
            const d = Math.hypot(t.x - j.aim[0], t.z - j.aim[2]);
            if (d < b && (!u.post || j.stay)) (b = d), (to = t);
          }
        to = (u.pick = (u.pick || 0) + 1) % 6 == 0 || !to ? this.choose(u) : to;
        if (!to) {
          u.jobs.shift();
          u.at = false;
          u.mark = null;
          ev.push({ k: 'jobdone', u, hose: 1 });
          return;
        }
        j.aim = [to.x, to.y, to.z];
        u.mark = [to.x, to.z];
      }
    }
    const a = (j.finger && !u.cover && this.past(j.aim[0], j.aim[2])) || j.aim,
      d = Math.hypot(a[0] - u.x, a[2] - u.z),
      far = j.finger ? this.handReach(u) : u.reach,
      want = far * (j.finger ? 0.9 : 0.72);
    if (u.heat > (C ? 0.8 : 0.55) && !j.finger) {
      u.jobs = [];
      u.at = false;
      u.think = 2.5;
      this.flee(u.id);
      ev.push({ k: 'back', u });
      return;
    }
    const safe_ = u.tol * (C ? 0.72 : 0.6);
    if (u.q > safe_) this.cooler(u, dt, go);
    else if (j.finger && this.round_(u, a)) {
      // the flames come out on the other side: walk round to where the water can get in
      const [x, z] = this.round_(u, a);
      go(x, z, Math.min(Math.hypot(x - u.x, z - u.z), 8 * dt));
    } else if (d > want) {
      const k = 1.8 / d,
        x = u.x + (a[0] - u.x) * k,
        z = u.z + (a[2] - u.z) * k;
      if (E.heatAt(x, z) < safe_ * 0.92 && !E.cellLit(x, z)) go(a[0], a[2], Math.min(d - want, 10 * dt));
      else if (C && d > u.reach && this.ft > (u.told2 || 0)) {
        u.told2 = this.ft + 6;
        ev.push({ k: 'hotway', u });
      }
    }
    const q = this.outside([u.x, u.z], 0.7),
      x0 = u.x,
      z0 = u.z;
    u.x = Math.max(this.A[0], Math.min(this.A[2], q[0]));
    u.z = Math.max(this.A[1], Math.min(this.A[3], q[1]));
    this.dry(u, x0, z0);
    u.yaw = Math.atan2(-(a[0] - u.x), -(a[2] - u.z));
    if (j.finger) {
      u.far = d > far;
      if (u.water > 0) {
        const k = Math.min(1, far / Math.max(0.1, d)),
          x = u.x + (a[0] - u.x) * k,
          z = u.z + (a[2] - u.z) * k;
        this.handJet(u, 1.5, x, k < 1 ? E.groundAt(x, z) : a[1], z, dt, Math.min(d, far));
        if (!this.run_.turbo) u.water -= u.flow * HAND * dt;
        u.spray = true;
        if (u.water <= 0) {
          u.water = 0;
          u.filling = true;
          ev.push({ k: 'crewdry', u });
        }
      }
    } else if (d <= u.reach) {
      if (u.water > 0) {
        E.jet(
          u.x,
          E.groundAt(u.x, u.z) + 1.5,
          u.z,
          a[0],
          a[1],
          a[2],
          u.flow * (C ? HIT : AUTO) * this.wk * (a[1] - E.groundAt(a[0], a[2]) > 0.8 ? this.soap : 1),
          dt,
          1.6 + d * 0.05,
        );
        u.water -= u.flow * (C ? HIT : AUTO) * dt;
        u.spray = true;
        if (u.water <= 0) {
          u.water = 0;
          u.filling = true;
          ev.push({ k: 'crewdry', u });
        }
      }
    }
  }
  // ---------- trucks ----------
  truckTick(T, dt, ev) {
    const E = this.E,
      L = this.L;
    T.wet = false;
    T.moving = false;
    const q = E.heatAt(T.x, T.z);
    T.hot = Math.max(0, Math.min(1, T.hot + dt * (q > 30 ? 0.16 : -0.15)));
    if (T.st == 'down') {
      T.hot = Math.max(0, T.hot - dt * 0.05);
      T.dt -= dt;
      if (T.dt < 0) {
        T.st = 'ok';
        T.hot = 0;
        ev.push({ k: 'fixed', u: T });
      }
      return;
    }
    if (T.hot >= 1) {
      T.st = 'down';
      T.dt = 10;
      T.way = [];
      T.aim = null;
      T.mark = null;
      T.finger = false;
      ev.push({ k: 'broke', u: T });
      return;
    }
    T.back = Math.max(0, (T.back || 0) - dt);
    const C = T.cmd && T.cmd.k == 'hit' && !T.finger ? T.cmd : null;
    if (!T.finger && !T.back) this.truckThink(T, dt, ev);
    if (T.way.length) {
      let left = (!L.wild && Math.abs(L.rx(T.z) - T.x) < 2 ? T.v * 1.5 : T.v) * dt;
      while (T.way.length && left > 0) {
        const w = T.way[0],
          dx = w[0] - T.x,
          dz = w[1] - T.z,
          l = Math.hypot(dx, dz),
          m = Math.min(l, left);
        if (l > 1e-3) {
          T.x += (dx / l) * m;
          T.z += (dz / l) * m;
          let a = Math.atan2(-dx, -dz) - T.yaw;
          a = Math.atan2(Math.sin(a), Math.cos(a));
          T.yaw += a * Math.min(1, dt * 7);
          T.moving = true;
        }
        left -= m;
        if (m >= l) T.way.shift();
      }
    }
    const a = T.aim;
    T.far = false;
    if (a && T.flow) {
      const d = Math.hypot(a[0] - T.x, a[2] - T.z);
      const far = T.finger ? this.handReach(T) : T.reach;
      T.far = d > far;
      if (T.water > 0 && !T.dry && !T.fillGo && (T.finger || !T.far)) {
        const k = Math.min(1, far / Math.max(0.1, d)),
          x = T.x + (a[0] - T.x) * k,
          z = T.z + (a[2] - T.z) * k;
        if (T.finger) this.handJet(T, 2.9, x, k < 1 ? E.groundAt(x, z) : a[1], z, dt, Math.min(d, far));
        else
          E.jet(
          T.x,
          E.groundAt(T.x, T.z) + 2.9,
          T.z,
          x,
          k < 1 ? E.groundAt(x, z) : a[1],
          z,
          T.flow * (C && T.cmd ? HIT : AUTO) * this.wk * (a[1] - E.groundAt(a[0], a[2]) > 0.8 ? this.soap : 1),
          dt,
          1.5 + d * 0.02,
        );
        if (!T.finger || !this.run_.turbo) T.water -= T.flow * (T.finger ? HAND : C && T.cmd ? HIT : AUTO) * dt;
        T.wet = true;
        if (T.water <= 0) {
          T.water = 0;
          T.dry = true;
          ev.push({ k: 'dry', u: T });
        }
      }
    }
    if (T.boat) {
      T.water = T.cap; // it pumps from the sea
      T.dry = false;
      return;
    }
    const s = this.tap(T);
    T.hyd = !T.moving && s.d < 5.6;
    if (T.hyd) {
      const g = Math.min(T.cap - T.water, (T.tender ? 260 : T.wet ? T.flow * 0.6 : 95) * dt);
      T.water += g;
      if (s.src) s.src.water = Math.max(0, s.src.water - g);
    } else if (!T.wet && !T.tender) T.water = Math.min(T.cap, T.water + 4 * dt);
    if (T.water > T.cap * 0.08) T.dry = false;
  }
  truckThink(T, dt, ev) {
    if ((T.think -= dt) > 0) return;
    T.think = 0.3;
    const L = this.L,
      go = (x, z, m) => {
        if (T.goT && Math.hypot(T.goT[0] - x, T.goT[1] - z) < m && (T.way.length || Math.hypot(T.x - x, T.z - z) < m + 3)) return;
        T.goT = [x, z];
        this.drive(T, x, z);
      };
    if (T.hot > (T.cmd ? 0.8 : 0.5)) {
      T.aim = null;
      this.flee(T.id);
      ev.push({ k: 'back', u: T });
      return;
    }
    // the fireboat waits for the player: on its own it would win the call for somebody who does nothing
    if (T.boat && !T.post && !T.cmd) {
      T.aim = null;
      return;
    }
    if (T.cmd && T.cmd.k == 'go') {
      if (T.way.length) return;
      T.cmd = null;
      T.goT = null;
    }
    if (!T.fillGo && T.water < T.cap * (T.tender ? 0.12 : 0.04)) {
      T.fillGo = true;
      T.aim = null;
      T.mark = null;
      ev.push({ k: 'fill', u: T });
    }
    if (T.fillGo) {
      if (T.water > T.cap * 0.95) {
        T.fillGo = false;
        T.goT = null;
      } else {
        if ((!T.hyd && !T.way.length) || (T.toTap && T.toTap.moving)) {
          const s = this.tap(T);
          T.toTap = s.src;
          const z = s.b[1];
          if ((s.src && T.off) || L.wild) this.drive(T, s.b[0] + 3.4, z);
          else this.drive(T, L.rx(z), z);
        }
        return;
      }
    }
    if (T.cmd) {
      const c = T.cmd,
        m = this.mark(T);
      if (!m) {
        T.cmd = null;
        T.aim = null;
        T.mark = null;
        T.post = { x: c.x, z: c.z };
        ev.push({ k: 'done', u: T });
      } else {
        T.pre = false;
        T.aim = [m.x, m.y, m.z];
        T.mark = [m.x, m.z];
        if (m != c) {
          c.x += (m.x - c.x) * 0.2;
          c.z += (m.z - c.z) * 0.2;
        }
        if (Math.hypot(m.x - T.x, m.z - T.z) > T.reach * 0.92 && !T.way.length) this.near2(T, m.x, m.z);
        return;
      }
    }
    if (T.tender) {
      T.aim = null;
      T.mark = null;
      if (this.lit && T.water > T.cap * 0.25) {
        const t = this.choose(T);
        if (t && Math.hypot(t.x - T.x, t.z - T.z) < T.reach * 0.95) {
          T.aim = [t.x, t.y, t.z];
          T.mark = [t.x, t.z];
        }
      }
      if (T.post) {
        const s = this.stand(T);
        go(s[0], s[1], 3);
        return;
      }
      let w = null,
        b = 0.75;
      for (const u of this.ground)
        if (u != T && u.flow && !u.self && !u.tender) {
          const f = u.water / u.cap;
          if (f < b) (b = f), (w = u);
        }
      if (w && Math.hypot(w.x - T.x, w.z - T.z) > 9) {
        const W = this.C.wind,
          l = Math.hypot(W[0], W[1]),
          p = this.outside([w.x + (W[0] / l) * 7, Math.min(this.A[3] - 2, w.z + (W[1] / l) * 7)], 2);
        go(p[0], p[1], 7);
      }
      return;
    }
    if (this.lit) {
      let t = null;
      if (T.aim && !T.pre && (T.pick = (T.pick || 0) + 1) % 5) {
        let b = 3;
        for (const q of this.targets) {
          const d = Math.hypot(q.x - T.aim[0], q.z - T.aim[2]);
          if (d < b) (b = d), (t = q);
        }
      }
      t = t || this.choose(T);
      if (t) {
        T.pre = false;
        T.aim = [t.x, t.y, t.z];
        T.mark = [t.x, t.z];
        const d = Math.hypot(t.x - T.x, t.z - T.z);
        if (d > T.reach * 0.9 && (!T.way.length || !T.goT || Math.hypot(T.goT[0] - t.x, T.goT[1] - t.z) > 6)) {
          T.goT = [t.x, t.z];
          this.near2(T, t.x, t.z);
        }
        return;
      }
    }
    T.mark = null;
    const s = this.stand(T);
    if (!s) {
      T.aim = null;
      return;
    }
    go(s[0], s[1], 2.5);
    // at a home with nothing burning near it yet: soak the grass on the side the fire will come from
    const h = T.post.home;
    if (h !== undefined && !this.safe[h] && !T.way.length && T.water > T.cap * (T.pre ? 0.45 : 0.8) && (T.soak || 0) < 14) {
      T.soak = (T.soak || 0) + 0.3;
      T.pre = true;
      const b = L.b[h],
        W = this.C.wind,
        a = Math.atan2(-W[1], -W[0]) + Math.sin(T.soak * 1.1) * 1.15,
        r = Math.hypot(b[3], b[4]) / 2 + 3.6,
        x = b[1] + Math.cos(a) * r,
        z = b[2] + Math.sin(a) * r;
      T.aim = [x, this.E.groundAt(x, z), z];
    } else {
      T.aim = null;
      T.pre = false;
    }
  }
  // an ember rides the wind from real flames and lands ahead of them; it glows for a moment before the grass catches
  ember(ev) {
    const E = this.E,
      L = this.L,
      F = this.targets.filter((t) => t.k == 1);
    if (F.length < 4) return;
    const W = this.C.wind,
      l = Math.hypot(W[0], W[1]),
      wx = W[0] / l,
      wz = W[1] / l;
    let best = null,
      bs = 1e9;
    for (let k = 0; k < 50; k++) {
      const f = F[(this.rnd() * F.length) | 0],
        d = 8 + this.rnd() * 9,
        c = (this.rnd() - 0.5) * 8,
        x = f.x + wx * d - wz * c,
        z = f.z + wz * d + wx * c;
      if (
        x < this.A[0] + 1 ||
        x > this.A[2] - 1 ||
        z < this.A[1] + 1 ||
        z > this.A[3] - 1 ||
        E.cellFuel(x, z) < 0.12 ||
        E.cellLit(x, z) ||
        E.cellWet(x, z) > 0.8
      )
        continue;
      let h = 60;
      L.b.forEach((q, i) => {
        if (this.state[i] != 3) h = Math.min(h, this.toHome(i, x, z));
      });
      if (h < 4.5 || this.land.some((q) => Math.hypot(q.x - x, q.z - z) < 7) || F.some((t) => Math.hypot(t.x - x, t.z - z) < 5)) continue;
      const s = Math.abs(h - 9) + this.rnd() * 6;
      if (s < bs) (bs = s), (best = [x, z]);
    }
    if (best) {
      this.land.push({ x: best[0], z: best[1], t: 3.5 });
      ev.push({ k: 'spot', x: best[0], z: best[1] });
    }
  }
  landTick(dt, ev) {
    for (const q of this.land) {
      q.t -= dt;
      if (q.t <= 0) {
        if (this.E.cellWet(q.x, q.z) > 0.8 || this.E.dryFuel(q.x, q.z, 1.4) < 4) ev.push({ k: 'fizzle', x: q.x, z: q.z });
        else this.E.ignite(q.x, q.z, this.C.h > 8 ? 1.7 : 1.4);
      }
    }
    this.land = this.land.filter((q) => q.t > 0);
  }
  // the player can call the fire on early for a little extra
  goEarly() {
    if (this.lit || !this.on) return 0;
    this.early = Math.floor(this.guess());
    const h = this.prep;
    this.prep = 0;
    for (const k of this.air) k.wait = Math.max(0, k.wait - h);
    return this.early;
  }
  guess() {
    return Math.max(0, this.prep - this.late);
  }
  // no digging right beside the place the fire may start: a point in there slides to the edge
  tooHot(x, z) {
    return !!this.L.no[Math.max(0, Math.min(95, z | 0)) * 60 + Math.max(0, Math.min(59, x | 0))];
  }
  safeDig(q) {
    if (!this.tooHot(q[0], q[1])) return q;
    for (let d = 1; d < 16; d += 0.8) {
      let b = null,
        bs = -1e9;
      for (let a = 0; a < 6.28; a += 0.4) {
        const x = q[0] + Math.cos(a) * d,
          z = q[1] + Math.sin(a) * d;
        if (x < this.A[0] || z < this.A[1] || x > this.A[2] || z > this.A[3] || this.tooHot(x, z)) continue;
        const s = Math.cos(a) * this.C.wind[0] + Math.sin(a) * this.C.wind[1];
        if (s > bs) (bs = s), (b = [x, z]);
      }
      if (b) return b;
    }
    return q;
  }
  light(ev) {
    const E = this.E;
    this.lit = true;
    this.prep = 0;
    this.seen = true;
    {
      const O = this.L.opts[this.L.pick];
      this.C.wind = [O.wind[0], O.wind[1], O.wind[2]];
      E.wind(...O.wind);
      E.probeClear();
      for (let i = 0; i < O.front.length; i += Math.ceil(O.front.length / 16)) E.probe(O.front[i][0], O.front[i][1]);
    }
    this.look2(ev);
    this.readyN = this.safe.filter((s, i) => s && !this.free[i]).length;
    this.ready = this.readyN * 15;
    E.ignite(this.L.fires[0][0], this.L.fires[0][1], 1.6, 1);
    ev.push({ k: 'fire' });
  }
  // the sooner everyone is boxed in, and the more homes still stand, the more the clean-up is worth
  worth() {
    const c = this.counted;
    return (this.bonus0 * Math.max(0.15, 1 - this.ft / 170) * c.filter((i) => this.state[i] != 3).length) / Math.max(1, c.length);
  }
  // which homes can the fire still get to over the ground?
  look2(ev) {
    const L = this.L,
      E = this.E,
      m = E.exposed(),
      up = this.counted.filter((i) => this.state[i] != 3).length,
      hot = L.b.filter((b, i) => this.state[i] == 1 || this.state[i] == 2);
    let all = up > 0 || !this.counted.length;
    L.b.forEach((b, i) => {
      const s =
        this.state[i] == 0 &&
        !((m >> b[6]) & 1) &&
        !hot.some((o) => o != b && Math.max(Math.abs(o[1] - b[1]) - (o[3] + b[3]) / 2, Math.abs(o[2] - b[2]) - (o[4] + b[4]) / 2) < 5.5);
      if (s && !this.safe[i] && !b.own) ev.push({ k: 'shield', i });
      this.safe[i] = s;
      if (this.state[i] != 3 && !s && !b.own) all = false;
    });
    if (!this.lit || this.todo.length || this.later.length || this.smoke) return;
    this.box = all ? (this.box || 0) + 1 : 0;
    const b = this.box >= 3;
    if (b && this.boxed && !this.bonusOn && this.folk.every((f) => f.st != 'in')) {
      this.bonusOn = true;
      this.bonus = this.worth();
    }
    if (b && !this.boxed) {
      if (!this.bonusOn && this.folk.every((f) => f.st != 'in')) {
        this.bonusOn = true;
        this.bonus = this.worth();
      }
      ev.push({ k: 'boxed' });
    }
    if (!all && this.boxed) ev.push({ k: 'leak' });
    this.boxed = b || (this.boxed && all);
  }
  busy() {
    return (
      this.folk.some((f) => f.st == 'in' && f.by) ||
      this.units.some((u) =>
        u.cool
          ? !!u.run
          : u.kind == 'truck'
            ? u.way.length || (u.aim && !u.pre) || (u.fillGo && u.flow)
            : u.jobs.length || u.st == 'shelter' || u.st == 'fly',
      )
    );
  }
  tick(dt) {
    const E = this.E,
      L = this.L,
      ev = [];
    if (!this.on || this.over) {
      if (this.over) E.step(dt);
      return ev;
    }
    this.t += dt;
    this.t0 = this.t;
    if (this.lit && !this.said1) {
      this.said1 = true;
      if (!this.prep0) ev.push({ k: 'go' });
    }
    if (!this.lit) {
      this.prep -= dt;
      if (!this.seen && this.prep < this.seeAt) {
        this.seen = true;
        ev.push({ k: 'seen', o: L.pick });
      }
      if (this.prep <= 0) this.light(ev);
    } else {
      this.ft += dt;
      while (this.todo.length && this.todo[0][2] < this.ft) {
        const f = this.todo.shift();
        if (!f[4]) E.ignite(f[0], f[1], 1.1);
        else if (!E.cellLit(f[0], f[1]) && E.dryFuel(f[0], f[1], 1.5) > 3 && !this.L.b.some((b, i) => this.toHome(i, f[0], f[1]) < 6))
          this.brew.push({ x: f[0], z: f[1], t: BREW });
        if (f[4] && f[4] != this.surge) {
          this.surge = f[4];
          ev.push({ k: 'surge', n: f[4], of: this.surges });
        }
      }
      if (this.brew.length) {
        for (const q of this.brew) {
          q.t -= dt;
          // sprayed in time, or burning already: nothing happens here
          if (E.dryFuel(q.x, q.z, 1.5) < 4) {
            if (!E.cellLit(q.x, q.z)) ev.push({ k: 'fizzle', x: q.x, z: q.z, brew: 1 });
            q.t = -9;
          } else if (q.t <= 0) E.ignite(q.x, q.z, 1.5);
        }
        this.brew = this.brew.filter((q) => q.t > 0);
      }
      if (!this.todo.length && !this.brew.length && !this.probed) (this.probed = true), E.probeClear();
      this.warm = this.warming();
      if (this.later.length && !this.smoke && this.ft > this.later[0] - 8) {
        const q = this.counted.filter((i) => this.state[i] == 0 && E.damage(L.b[i][6]) < 0.2);
        if (q.length) (this.smoke = { i: q[(this.rnd() * q.length) | 0], t: 8 }), ev.push({ k: 'smoke', i: this.smoke.i });
        this.later.shift();
      }
      if (this.smoke && (this.smoke.t -= dt) <= 0) {
        const i = this.smoke.i;
        this.smoke = null;
        if (this.state[i] == 0) E.lightHouse(L.b[i][6], 0.5);
      }
      if (this.jumps.length && this.ft > this.jumps[0]) {
        this.jumps.shift();
        const k = this.C.h;
        for (let i = 0; i < 1 + (k > 14); i++) this.ember(ev);
      }
      if (this.land.length) this.landTick(dt, ev);
      const w = this.waves[0];
      if (w && this.ft > w.t) {
        if (!w.on) {
          w.on = true;
          ev.push({ k: 'wave', side: w.side, x: w.p[w.p.length >> 1][0], z: w.p[w.p.length >> 1][1] });
        }
        w.warn -= dt;
        if (w.warn <= 0) {
          this.waves.shift();
          for (const q of w.p) E.ignite(q[0], q[1], 1.3);
          const v = this.C.wind[2],
            W = [-w.side * 0.9, 0.55, v];
          E.wind(...W);
          this.C.wind = W;
          ev.push({ k: 'wind' });
        }
      }
    }
    while (this.shift.length && this.ft > this.shift[0][0]) {
      const s = this.shift.shift();
      E.wind(s[1], s[2], s[3]);
      this.C.wind = [s[1], s[2], s[3]];
      ev.push({ k: 'wind' });
    }
    if (this.lit && (this.eye = (this.eye || 0) + 1) % 10 == 1) this.look3();
    if (this.folk.length || this.valves.length) this.runTick(dt), this.folkTick(dt, ev), this.gasTick(dt, ev);
    if (this.tanks0 && this.eye % 30 == 0) {
      const n = L.gasAt.filter((g) => !E.propAlive(g[2])).length;
      this.boom = n;
    }
    for (const u of this.ground) {
      if (u.kind == 'truck') {
        this.truckTick(u, dt, ev);
        continue;
      }
      const j = u.jobs[0];
      if (j && j.digs) {
        if (j.open || j.held) {
          this.fit(j, u);
          if (j.full && !j.fullSaid) {
            j.fullSaid = true;
            ev.push({ k: 'nodig', u });
          }
        }
        if (u.dug >= u.dig0 - 0.05) {
          u.jobs = [];
          u.way = null;
          u.at = false;
          if (j.home !== undefined && !this.ground.some((o) => o != u && o.jobs && o.jobs[0] && o.jobs[0].home == j.home)) this.ringed[j.home] = true;
          ev.push({ k: 'jobdone', u });
        }
      }
      this.crewTick(u, dt, ev);
      if (u.kind == 'dozer') {
        if (this.lit && !u.home && u.st == 'ok' && !u.jobs.length) {
          u.home = true;
          const z = this.A[3] - 1.5;
          this.order(u.id, 'go', [[L.rx(z) - 1.4, z]]);
        }
        continue;
      }
      if (u.st == 'ok' && !u.spray) {
        let g = u.self || 6;
        const s = this.tap(u);
        if (s.d < 5) {
          g = 130;
          if (s.src && s.src.tender) s.src.water = Math.max(0, s.src.water - Math.min(u.cap - u.water, g * dt));
        }
        u.water = Math.min(u.cap, u.water + g * dt);
      }
    }
    for (const h of this.air) {
      const heli = h.kind == 'heli',
        q = h.run;
      if (!q) {
        h.wait = Math.max(0, h.wait - dt);
        // a helicopter with an assignment keeps coming back to the worst flames there
        if (heli && this.lit && h.wait <= 0 && h.post && !h.finger && (h.think -= dt) <= 0) {
          h.think = 0.4;
          let b = null,
            bs = 1e9;
          const P = h.post;
          for (const t of this.targets) {
            if (!t.k) continue;
            const a = P.home !== undefined ? this.toHome(P.home, t.x, t.z) : Math.hypot(P.x - t.x, P.z - t.z);
            if (a > (P.home !== undefined && this.city ? 5 : 13)) continue;
            let c = t.k == 2 ? 7 : t.k == 3 ? 5 : 0;
            for (const o of this.targets) if (o.k == 1 && Math.hypot(o.x - t.x, o.z - t.z) < 3) c++;
            const s = a * 0.4 - c - t.h * 0.4;
            if (s < bs) (bs = s), (b = t);
          }
          if (b) {
            this.pass(h.id, [b.x, b.z], [b.x, b.z]);
            ev.push({ k: 'auto', u: h });
          }
        }
        continue;
      }
      const gy = (x, z) => E.groundAt(Math.max(0, Math.min(60, x)), Math.max(0, Math.min(95, z)));
      if (q.hover) {
        if (!q.gone) {
          const dx = q.tx - q.x,
            dz = q.tz - q.z,
            d = Math.hypot(dx, dz);
          if (d > 0.05 && !q.t) {
            q.v = Math.min(q.v + dt * 60, 30, d * 3.4 + 1.5);
            const m = Math.min(d, q.v * dt);
            q.x += (dx / d) * m;
            q.z += (dz / d) * m;
            q.s = -d;
          }
          if (q.held && !q.t) {
          } else if (d < 0.35 || q.t) {
            q.x = q.tx;
            q.z = q.tz;
            q.t += dt;
            q.s = 0;
            if (q.t < 1) {
              if (!q.said) {
                q.said = 1;
                ev.push({ k: 'drop', u: h });
              }
              E.bucketDrop(q.x, gy(q.x, q.z) + 9.6, q.z, 0, 0, h.kg * this.wk * dt, Math.max(1, Math.round(250 * dt)), 2.5 * h.size, 2);
            } else if (q.t > 1.25) q.gone = 1;
          }
        } else {
          q.v = Math.min(32, q.v + dt * 34);
          q.s += q.v * dt;
          q.x += q.dx * q.v * dt;
          q.z += q.dz * q.v * dt;
          if (q.s > 50) h.run = null;
        }
        continue;
      }
      if (q.held) {
        q.s = heli ? -58 : -88;
        q.x = q.a[0] + q.dx * q.s;
        q.z = q.a[1] + q.dz * q.s;
        continue;
      }
      q.s += q.v * dt;
      q.x += q.dx * q.v * dt;
      q.z += q.dz * q.v * dt;
      const f0 = heli ? 0.33 : 0.75,
        lead = q.v * f0 * (heli ? 0.75 : 0.9);
      if (q.s > -lead - (heli ? 1.2 : 4.5) && q.s < q.len - lead - (heli ? 1 : 0)) {
        const f = (q.v * dt) / q.len;
        if (!q.said) {
          q.said = 1;
          ev.push({ k: 'drop', u: h });
        }
        E.bucketDrop(
          q.x,
          gy(q.x, q.z) + (heli ? 10 : 12),
          q.z,
          q.dx * q.v * f0 * 1.54,
          q.dz * q.v * f0 * 1.54,
          (heli ? h.kg * this.wk : 900) * f,
          Math.max(1, Math.round((heli ? 260 : 420) * f + Math.random() * 0.6)),
          heli ? 2.2 * h.size : 1.7,
          heli ? 2 : 1,
        );
      }
      if (q.s > q.len + 50) h.run = null;
    }
    this.blastTick(dt);
    this.jetTick(dt, ev);
    E.step(dt);
    L.b.forEach((b, i) => {
      const s = E.damage(b[6]) > 0.55 ? 3 : E.houseLit(b[6]);
      if (s != this.state[i]) {
        if (s == 3 && this.state[i] != 3) {
          ev.push({ k: 'lost', i, own: b.own });
          this.state[i] = 3;
          for (const u of this.units)
            if (u.post && u.post.home == i) {
              u.post = null;
              ev.push({ k: 'nopost', u });
            }
        } else if (this.state[i] != 3) {
          if (s == 0 && E.damage(b[6]) < 0.55) ev.push({ k: 'out', i, own: b.own });
          else if (!this.state[i]) ev.push({ k: 'lit', i });
          this.state[i] = s;
        }
      }
    });
    if ((this.look = (this.look || 0) + 1) % 15 == 0) this.look2(ev);
    this.runTick2(dt, ev);
    if (this.bonusOn && this.bonus > 0) this.bonus = Math.max(0, this.bonus - (this.bonus0 / 150) * dt);
    if (this.look % 30 == 0) {
      const w = this.C.wind,
        wl = Math.hypot(w[0], w[1]);
      let hot = this.state.some((s) => s == 1 || s == 2);
      if (!hot && !this.boxed)
        L.b.forEach((b, i) => {
          if (this.state[i] != 3)
            for (const t of this.targets) {
              if (hot) break;
              if (t.k != 1) continue;
              const x = b[1] - t.x,
                z = b[2] - t.z,
                a = (x * w[0] + z * w[1]) / wl,
                c = Math.abs(-x * w[1] + z * w[0]) / wl;
              if (a > -4 && a < 34 && c < 10 && Math.hypot(x, z) < 36) hot = true;
            }
        });
      if (this.boxed) hot = false;
      this.lull = hot ? 0 : (this.lull || 0) + 0.5;
    }
    if (!this.lit) return ev;
    const fire = E.fireInfo(0) + E.fireInfo(1) + E.fireInfo(2) + E.fireInfo(7);
    if (fire) this.outAt = this.ft;
    const people = this.folk.some((f) => f.st == 'in' && this.crews.some((u) => u.st != 'lost')),
      hot = fire ? 1 : E.smoulderCount();
    // only ruins still burn, and nothing else is in danger: nobody has to wait for that
    this.ruins = fire && !E.fireInfo(0) && this.lull > 5 && this.boxed && !people && this.state.includes(3) && this.state.every((s) => s == 0 || s == 3) ? (this.ruins || 0) + dt : 0;
    this.hot = hot;
    this.quiet = fire ? 0 : this.quiet + dt;
    if (
      !this.todo.length &&
      !this.brew.length &&
      !this.land.length &&
      !this.later.length &&
      !this.smoke &&
      !(this.waves[0] && this.waves[0].on) &&
      ((this.quiet > 1.3 && E.emberCount() == 0 && !hot && (!people || this.quiet > 14)) ||
        this.quiet > 18 ||
        this.ruins > 5 ||
        (this.ft > 170 && this.lull > 4 && !(this.bonus > 0)) ||
        this.ft > 260)
    )
      this.finish(ev);
    return ev;
  }
  // goals: the first clears the call, each one is a star
  goalMet(g) {
    const k = g[0],
      c = this.counted,
      up = c.filter((i) => !this.bill[i].lost).length;
    return k == 'half'
      ? up >= Math.ceil(c.length / 2) && up > 0
      : k == 'save'
        ? up >= g[1]
        : k == 'all' || k == 'one'
          ? up == c.length
          : k == 'folk'
            ? this.folk.every((f) => f.st == 'out')
            : k == 'time'
              ? this.outAt <= g[1] && up > 0
              : k == 'calm'
                ? this.trap == 0 && up > 0
                : k == 'own'
                  ? this.L.b.some((b, i) => b.own && !this.bill[i].lost)
                  : k == 'tanks'
                    ? this.boom == 0 && up > 0
                    : k == 'tank'
                      ? this.boom <= g[1] && up > 0
                      : k == 'trees'
                        ? this.treesUp >= g[1] && up > 0
                        : false;
  }
  finish(ev) {
    this.over = true;
    const E = this.E,
      L = this.L;
    this.boom = L.gasAt.filter((g) => !E.propAlive(g[2])).length;
    for (const f of this.folk) if (f.st == 'in') f.st = f.home !== undefined && this.state[f.home] == 3 ? 'hurt' : 'out'; // nobody is left waiting once the fire is out
    this.bill = L.b.map((b, i) => {
      const d = E.damage(b[6]),
        k = kindOf(b),
        lost = this.state[i] == 3 || d > 0.55;
      return {
        name: k.name,
        own: !!b.own,
        full: k.pay,
        pay: lost ? 0 : Math.round((k.pay * (b.own ? 1.2 : 1) * Math.max(0.3, 1 - Math.max(0, d - (b.own ? 0.3 : 0.04)) * 1.4)) / 5) * 5,
        lost,
        d,
      };
    });
    let up = 0;
    for (const t of L.trees) if (E.treeFuel(t[4]) > 0.6 && !E.treeCut(t[4])) up++;
    this.treesUp = up;
    this.treePay = L.city ? 0 : up >> 1;
    const alive = this.counted.filter((i) => !this.bill[i].lost).length;
    this.saved = alive;
    if (!this.bonusOn && alive) this.bonus = this.worth();
    if (!alive && this.counted.length) this.bonus = 0;
    this.bonus = Math.round(this.bonus / 5) * 5;
    this.folkPay = this.folk.filter((f) => f.st == 'out').reduce((a, f) => a + f.n * 30, 0);
    this.tankPay = (this.tanks0 - this.boom) * (L.kind == 'depot' ? 20 : 10);
    this.callPay = Math.round(((this.C.h || 0) * (L.city ? 3 : 9)) / 5) * 5;
    const won = this.goalMet((this.C.goals || [['half']])[0]);
    if (!won) this.callPay = 0;
    this.pay = Math.max(
      0,
      this.callPay +
        this.bill.reduce((a, b) => a + b.pay, 0) +
        this.treePay +
        this.bonus +
        this.ready +
        this.folkPay +
        this.tankPay +
        (alive ? this.early : 0) -
        this.fee,
    );
    if (this.C.pays) {
      const k = this.C.pays / (this.C.extra == 2 ? 2 : 1),
        r5 = (v) => Math.round((v * k) / 5) * 5;
      for (const b of this.bill) b.pay = r5(b.pay);
      for (const q of ['treePay', 'bonus', 'ready', 'folkPay', 'tankPay', 'callPay', 'early', 'fee']) this[q] = r5(this[q] || 0);
      this.pay = Math.max(
        0,
        this.bill.reduce((a, b) => a + b.pay, 0) + this.treePay + this.bonus + this.ready + this.folkPay + this.tankPay + this.callPay + (alive ? this.early : 0) - this.fee,
      );
      if (won && this.C.extra == 2) this.pay *= 2; // double pay
    }
    this.goals = (this.C.goals || [['half'], ['all'], ['calm']]).map((g) => this.goalMet(g));
    this.won = this.goals[0];
    this.stars = this.goals.filter(Boolean).length;
    ev.push({ k: 'end' });
  }
};
