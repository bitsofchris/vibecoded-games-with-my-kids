// plays the campaign calls with a given station: node player.js 0-25 style "station" [kit json]
if (process.env.SG) global.SG_ = +process.env.SG;
require('./load.js');
const PACE = +process.env.PACE || 3,
  SLOP = +process.env.SLOP || 0,
  // HOLD = share of the fire during which the player holds a hose by hand (0 = only gives orders), AIM = how far off they point, in metres
  HOLD = +(process.env.HOLD ?? 0.6),
  AIM = +process.env.AIM || 1,
  GLOW = +(process.env.GLOW ?? 0.6); // how often the player aims for the flames shooting out of a burning house, not just at the house
// who goes to a call: crew 1, then the units that suit it best, as many as the call allows
self.sendOut = (C, st) => {
  const cap = dispatchCap(C, st.kit),
    all = [];
  (st.crews || []).forEach((t, i) => t && i && all.push({ i, t, l: st.train || 1, crew: 1 }));
  (st.bays || []).forEach((b, i) => b && all.push({ i, ...b }));
  // the second of the same kind is worth a little less
  const n = {};
  for (const o of all) o.s = suits(C, o.t)[0] + o.l * 0.4 - (n[o.t] = (n[o.t] ?? -1) + 1) * 0.5 + (o.t == 'tender' && C.hydN !== 0 ? -1 : 0);
  const go = all.sort((a, b) => b.s - a.s).slice(0, cap);
  return {
    ...st,
    crews: st.crews.map((t, i) => (!i || go.some((g) => g.crew && g.i == i) ? t : null)),
    bays: st.bays.map((b, i) => (go.some((g) => !g.crew && g.i == i) ? b : null)),
  };
};
const B = (s) => {
  const q = s.split(' ').map((q) => {
      const [t, l, n] = q.split(':');
      return { t, l: +(l || 1), n: +(n || 1) };
    }),
    c = q.filter((b) => b.t == 'crew' || b.t == 'jumpers');
  return { crews: c.flatMap((b) => Array(b.n).fill(b.t)), train: Math.max(1, ...c.map((b) => b.l)), bays: q.filter((b) => !c.includes(b)) };
};
// one round, one order every PACE seconds. style: none (nobody there) idle (no orders) boss (a sensible player)
self.playRound = (E, C, st, how, seed = 1) => {
  if (!process.env.ALL) st = sendOut(C, st);
  const r = new Round(E, { ...C, roll: (((C.seed || 1) * 13 + seed * 71) * 0.6180339) % 1 }, st),
    L = r.L;
  r.start();
  let q = (C.seed || 1) * 7 + seed * 331;
  const rnd = () => (q = (q * 16807 + 7) % 2147483647) / 2147483647;
  let next = 0.8,
    orders = 0;
  // the hand on the hose: pick a fire within reach, spray it, look again every second and a half, let go to give an order
  let held = null,
    aim = null,
    look = 0,
    rest = 0;
  const W0 = r.C.wind,
    wl = Math.hypot(W0[0], W0[1]),
    wx = W0[0] / wl,
    wz = W0[1] / wl;
  const risk = () => {
    const F = r.lit
      ? r.targets.filter((t) => t.k)
      : (r.seen ? [{ p: 1, front: L.front }] : L.opts).flatMap((o) => o.front.map((p) => ({ x: p[0], z: p[1], o: (1 - o.p) * 9 })));
    return L.b
      .map((b, i) => {
        let d = 99;
        for (const f of F) {
          if (f.i === i && b.own) {
            d = Math.min(d, 12);
            continue;
          }
          const a = ((b[1] - f.x) * W0[0] + (b[2] - f.z) * W0[1]) / wl;
          d = Math.min(d, r.toHome(i, f.x, f.z) + (a < 0 && !f.o ? 6 : 0) + (f.o || 0));
        }
        return [i, d];
      })
      .filter((k) => r.state[k[0]] != 3 && (!r.safe[k[0]] || r.state[k[0]]))
      .sort((a, b) => a[1] - b[1]);
  };
  const go = () => {
    const free = (u) => u.st == 'ok' || u.st == 'plane';
    // people first
    for (const f of r.folk
      .filter((f) => f.st == 'in' && f.home === undefined) // the others are fetched without asking
      .sort((a, b) => a.air - b.air || (b.home !== undefined && L.b[b.home].own) - (a.home !== undefined && L.b[a.home].own))) {
      const D = r.door(f),
        on = (u) =>
          u.post && (f.home !== undefined ? u.post.home === f.home : u.post.home === undefined && Math.hypot(u.post.x - D[0], u.post.z - D[1]) < 3);
      if (r.crews.some(on) || (r.trucks.some(on) && f.home === undefined)) continue;
      if (f.home !== undefined && !L.b[f.home].own && !r.lit) continue;
      const c = [...r.crews, ...(f.home === undefined ? r.trucks.filter((t) => t.off && t.flow) : [])]
        .filter(
          (u) => free(u) && !r.folk.some((o) => o != f && o.st == 'in' && u.post && u.post.home === o.home && o.home !== undefined),
        )
        .sort((a, b) => (a.st == 'plane' ? 0 : Math.hypot(a.x - D[0], a.z - D[1])) - (b.st == 'plane' ? 0 : Math.hypot(b.x - D[0], b.z - D[1])))[0];
      if (c) {
        r.send(c.id, f.home !== undefined ? { home: f.home } : { x: D[0], z: D[1] });
        return 1;
      }
    }
    const R = risk();
    if (!r.lit) {
      for (const u of r.units) {
        if (!u.dig0 || u.jobs.length || u.dig0 - u.dug < 20) continue;
        const k = R.find((k) => !r.ringed[k[0]] && !r.units.some((o) => o.jobs && o.jobs[0] && o.jobs[0].home == k[0]));
        if (k && u.st != 'fly') {
          r.protect(u.id, k[0]);
          return 1;
        }
      }
    }
    const pl = r.units.find((u) => u.kind == 'plane' && u.wait <= 0 && !u.run);
    if (pl && r.lit && R[0] && R[0][1] < 24) {
      const f = r.targets.filter((t) => t.k == 1).sort((a, b) => r.toHome(R[0][0], a.x, a.z) - r.toHome(R[0][0], b.x, b.z))[0];
      if (f) {
        const x = f.x + wx * 5,
          z = f.z + wz * 5;
        r.pass(pl.id, [x - wz * 13, z + wx * 13], [x + wz * 13, z - wx * 13]);
        return 1;
      }
    }
    if (SLOP && rnd() < SLOP) {
      const u = r.units[(rnd() * r.units.length) | 0],
        l = L.b.map((b, i) => i).filter((i) => r.state[i] != 3);
      if (u && u.kind != 'plane' && u.kind != 'dozer' && l.length && (u.cool || free(u)) && !(u.jobs && u.jobs[0] && u.jobs[0].digs))
        r.send(u.id, { home: l[(rnd() * l.length) | 0] });
      return 1;
    }
    const N = (i) => r.units.filter((o) => o.post && o.post.home == i && !o.tender).length;
    for (const u of r.units) {
      if (u.kind == 'plane' || u.kind == 'dozer' || u.tender || (!u.cool && !free(u))) continue;
      if (u.jobs && u.jobs[0] && u.jobs[0].digs) continue;
      const cur = u.post && u.post.home,
        list = R.filter((k) => (r.lit ? k[1] < 26 : 1)).sort((a, b) => a[1] + N(a[0]) * 8 - (b[1] + N(b[0]) * 8));
      if (!list.length) {
        if (u.post && r.lit) {
          r.send(u.id, null);
          return 1;
        }
        continue;
      }
      const best = list[0],
        mine = R.find((k) => k[0] == cur);
      if (cur === undefined || !mine || mine[1] > best[1] + 9 + N(best[0]) * 8) {
        if (best[0] !== cur) {
          r.send(u.id, { home: best[0] });
          return 1;
        }
      }
    }
    if (r.lit) {
      const F = r.targets.filter((t) => t.k == 1 || (t.k == 2 && !t.own) || t.k == 3);
      let b = null,
        bs = 26;
      for (const u of r.ground)
        if (u.flow && !u.tender && u.st == 'ok' && !u.cmd && u.water > u.cap * 0.2)
          for (const t of F) {
            const d = Math.hypot(t.x - u.x, t.z - u.z) + t.hd * 0.8 - (t.k == 2 ? 8 : 0);
            if (d < bs) (bs = d), (b = [u, t]);
          }
      if (b) {
        r.attack(b[0].id, b[1]);
        return 1;
      }
    }
    return 0;
  };
  const letGo = () => {
    if (held) r.release(held);
    held = aim = null;
  };
  const hand = () => {
    if (!r.lit || !HOLD) return;
    if (r.t < rest) return letGo();
    if (r.t > look || !held) {
      look = r.t + 1.5;
      if (rnd() > HOLD) {
        rest = r.t + 1.5;
        return letGo();
      }
      const F = r.targets.filter((t) => t.k);
      let b = null,
        bs = 1e9;
      for (const u of r.ground) {
        if (!u.flow || u.st != 'ok' || u.filling || u.fillGo || u.dry || u.water < u.cap * 0.05) continue;
        for (const t of F) {
          const d = Math.hypot(t.x - u.x, t.z - u.z),
            s = t.hd + Math.max(0, d - r.handReach(u) * 0.95) * 3 - (t.k == 2 ? (t.own ? 0 : 12) : 0) - u.flow * 0.15;
          if (s < bs) (bs = s), (b = [u.id, t]);
        }
      }
      if (!b) return letGo();
      if (held && held != b[0]) letGo();
      held = b[0];
      const a = rnd() * 6.283,
        q = AIM * Math.sqrt(rnd());
      const g = b[1].k == 2 && rnd() < GLOW && r.bigJet(r[held], b[1].i); // a fire inside a house: some players aim for the biggest flames shooting out, some just at the house
      aim = g ? [g.x + Math.cos(a) * q * 0.4, g.y, g.z + Math.sin(a) * q * 0.4] : [b[1].x + Math.cos(a) * q, b[1].y + 0.3, b[1].z + Math.sin(a) * q];
      if (r.me.kg && !r.me.wait && rnd() < 0.6) {
        const w = r.worst();
        if (w) r.blast(w.x, w.y, w.z);
      }
    }
    if (held && !r.hold(held, ...aim)) held = null;
  };
  while (!r.over && r.t < 330) {
    if (how == 'boss' && r.t > next) {
      next = r.t + PACE * (0.8 + rnd() * 0.4);
      if (go()) {
        orders++;
        if (HOLD) (rest = r.t + 1), letGo();
      }
    }
    if (how == 'boss') hand();
    r.tick(1 / 60);
  }
  r.orders = orders;
  return r;
};
if (require.main === module)
  (async () => {
    const E = await require('./load.js')(),
      [a, b] = process.argv[2].split('-').map(Number),
      how = process.argv[3] || 'boss',
      st = process.argv[4] ? B(process.argv[4]) : { crews: [], bays: [] };
    st.kit = JSON.parse(process.argv[5] || '{}');
    let z = 0,
      p = 0,
      t = 0;
    for (let i = a; i < b; i++) {
      const r = playRound(E, LEVELS[i], st, how);
      z += r.stars;
      p += r.pay;
      console.log(
        String(i + 1).padStart(2),
        r.C.name.padEnd(14),
        r.C.kind.padEnd(6),
        how.padEnd(5),
        `homes ${r.saved}/${r.counted.length}`,
        'own',
        r.L.b
          .filter((b, i) => b.own)
          .map((b) => (r.bill[r.L.b.indexOf(b)].lost ? 'lost' : 'saved'))
          .join() || '-',
        'folk',
        r.folk.map((f) => f.st).join() || '-',
        'tanks',
        r.tanks0 ? `${r.tanks0 - r.boom}/${r.tanks0}` : '-',
        'out',
        r.outAt | 0,
        'end',
        r.ft | 0,
        'stars',
        r.goals.map(Number).join(''),
        'pay',
        r.pay,
        'trap',
        r.trap,
        'trees',
        r.treesUp,
      );
    }
    console.log('== stars', z, 'pay', p);
  })();
self.B_ = B;
