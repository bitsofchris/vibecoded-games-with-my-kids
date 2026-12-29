// do units do what they are told? send busy units somewhere, and point them at a flame, in the middle of real calls
require('./player.js');
(async () => {
  const E = await require('./load.js')();
  const S = { move: [], hit: [] };
  for (const n of [5, 8, 9, 11, 13, 16, 18, 20, 22, 24])
    for (const at of [18, 30, 45]) {
      const st = B_('crew:2:2 brush:2 engine:2 tender');
      st.kit = { saw: 1 };
      for (const kind of ['move', 'hit'])
        for (let q = 0; q < 4; q++) {
          const r = new Round(E, LEVELS[n], st);
          r.start();
          while (r.ft < at && !r.over) {
            if (((r.t * 60) | 0) % 300 == 0) for (const u of r.units) r.send(u.id, { home: (u.bay + ((r.t / 5) | 0)) % r.L.b.length });
            r.tick(1 / 60);
          }
          if (r.over) continue;
          const u = r.units[q];
          if (u.st != 'ok') continue;
          const A = r.A;
          let tx, tz;
          if (kind == 'move') {
            let b = null,
              bs = -1;
            for (let k = 0; k < 60; k++) {
              const z = A[1] + 6 + (((k * 37) % 60) / 60) * (A[3] - A[1] - 10),
                x = u.kind == 'truck' && !u.off ? r.L.rx(z) : A[0] + 4 + (((k * 23) % 60) / 60) * (A[2] - A[0] - 8);
              const o = r.outside([x, z], 2);
              if (Math.hypot(o[0] - x, o[1] - z) > 0.1 || E.heatAt(x, z) > 8 || E.cellLit(x, z)) continue;
              const d = Math.hypot(x - u.x, z - u.z);
              if (d > 10 && d < 26 && d > bs) (bs = d), (b = [x, z]);
            }
            if (!b) continue;
            [tx, tz] = b;
            r.send(u.id, { x: tx, z: tz });
          } else {
            const T = r.targets
              .filter((t) => t.k == 1 && Math.hypot(t.x - u.x, t.z - u.z) < 30 && (u.off || u.kind == 'crew' || r.roadGap(t.x, t.z) < 18))
              .sort((a, b) => Math.hypot(b.x - u.x, b.z - u.z) - Math.hypot(a.x - u.x, a.z - u.z));
            if (!T.length) continue;
            const t = T[T.length >> 1];
            tx = t.x;
            tz = t.z;
            r.attack ? r.attack(u.id, t) : r.send(u.id, { x: tx, z: tz });
          }
          const x0 = u.x,
            z0 = u.z,
            d0 = Math.hypot(tx - x0, tz - z0);
          let first = null,
            done = null,
            wet = u.water / u.cap;
          for (let f = 1; f <= 60 * 9 && !r.over; f++) {
            r.tick(1 / 60);
            if (first === null && Math.hypot(u.x - x0, u.z - z0) > 0.3 && Math.hypot(tx - u.x, tz - u.z) < d0 - 0.2) first = f / 60;
            if (
              done === null &&
              (kind == 'move'
                ? Math.hypot(u.x - tx, u.z - tz) < 3.2
                : (u.spray || u.wet) &&
                  (() => {
                    const a = u.aim || (u.jobs && u.jobs[0] && u.jobs[0].aim);
                    return a && Math.hypot(a[0] - tx, a[2] - tz) < 4.6;
                  })())
            )
              done = f / 60;
            if (done !== null) break;
          }
          S[kind].push({ n: n + 1, at, u: u.type, d: d0 | 0, first, done, st: u.st, wet: +wet.toFixed(2) });
        }
    }
  for (const k in S) {
    const a = S[k],
      ok = a.filter((o) => o.done !== null),
      m = (v) => (v.length ? v.sort((a, b) => a - b)[v.length >> 1].toFixed(2) : '-');
    console.log(
      k,
      'orders',
      a.length,
      'done within 9 s',
      ok.length,
      'middle time to ' + (k == 'move' ? 'arrive' : 'water on it'),
      m(ok.map((o) => o.done)),
      'middle time to start moving',
      m(a.filter((o) => o.first !== null).map((o) => o.first)),
    );
    for (const o of a.filter((o) => o.done === null).slice(0, +process.env.V || 0)) console.log('   missed', JSON.stringify(o));
  }
})();
