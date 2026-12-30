// a fire inside a house: does the water land where the ring says, and how long does each way of aiming take?
//   node house.js [call]      (2 = kitchen fire; try 6, 10, 13 too)
require('./player.js');
(async () => {
  const E = await require('./load.js')();
  for (const me of [{}, { power: 2, wide: 1 }])
    for (const n of process.argv[2] ? [+process.argv[2]] : [2, 10, 13])
      for (const how of ['nobody', 'wall', 'roof', 'jets']) {
        const st = B_('crew');
        st.me = me;
        const r = new Round(E, LEVELS[n], st);
        r.start();
        while (!r.lit) r.tick(1 / 60);
        const i = r.L.b.findIndex((b) => b.own),
          b = r.L.b[i],
          u = r.u0,
          f = toWorld(b, 0, b[4] / 2 + 6);
        [u.x, u.z] = f;
        let t = 0,
          off = 0,
          seen = 0,
          moves = 0,
          was = null,
          at = null;
        const g = E.groundAt(b[1], b[2]);
        while (t < 90 && r.state[i] != 3 && !(t > 1 && E.houseLit(b[6]) != 2)) {
          u.water = u.cap;
          u.heat = 0;
          const H = (at = at && at.f > 0.08 ? at : r.bigJet(u, i)),
            w = toWorld(b, 0, b[4] / 2),
            q = how == 'wall' ? [w[0], g + 1.3, w[1]] : how == 'roof' ? [b[1], g + roofAt(b, 0, 0) - 0.2, b[2]] : H ? [H.x, H.y, H.z] : null;
          if (how != 'nobody' && q) r.hold('u0', ...q);
          r.tick(1 / 60);
          t += 1 / 60;
          if (H && was && H != was) moves++;
          if (H) was = H;
          if (u.land && q && how != 'nobody') (off += Math.hypot(u.land.x - q[0], u.land.y - q[1], u.land.z - q[2])), seen++;
        }
        console.log(JSON.stringify(me), LEVELS[n].name.padEnd(16), how.padEnd(7), 'fire inside out after', t.toFixed(1), 's', 'state', r.state[i], 'damage', E.damage(b[6]).toFixed(2), 'ring off by', (off / (seen || 1)).toFixed(2), 'm, went to the next flames', moves);
      }
  // real drops against the ring: open ground, then a wall and a roof
  const st = B_('crew'),
    r = new Round(E, LEVELS[2], st);
  r.start();
  while (!r.lit) r.tick(1 / 60);
  const u = r.u0;
  for (const d of [4, 8, 12]) {
    let sx = 0,
      sz = 0,
      n = 0;
    const X = u.x,
      Z = u.z;
    for (let k = 0; k < 150; k++) {
      u.x = 12, u.z = 70;
      u.water = u.cap;
      r.handJet(u, 1.5, 12 + d, E.groundAt(12 + d, 70), 70, 1 / 60, d);
      E.step(1 / 60);
      const D = new Float32Array(E.memory.buffer, E.drops(), E.dropCount() * 8);
      for (let i = 0; i < D.length; i += 8) if (D[i + 1] < E.groundAt(D[i], D[i + 2]) + 0.12 && D[i + 5] < 0) (sx += D[i]), (sz += D[i + 2]), n++;
    }
    console.log('thrown', d, 'm: drops land on average at', (sx / n - 12).toFixed(2));
    u.x = X;
    u.z = Z;
  }
})();
