// how often do crews stand too close to the fire, and how often are they caught?
require('./player.js');
(async () => {
  const E = await require('./load.js')();
  let hot = 0,
    lit = 0,
    t = 0,
    trap = 0,
    hurt = 0,
    n = 0,
    saved = 0,
    all = 0;
  for (const i of [5, 8, 9, 15, 16, 18, 19, 20, 21, 24])
    for (let s = 1; s < 4; s++) {
      const st = B_('crew:2:3 brush:2 engine:2 heli');
      st.kit = { saw: 1 };
      const T = Round.prototype.tick;
      let r0;
      Round.prototype.tick = function (dt) {
        r0 = this;
        const ev = T.call(this, dt);
        if (this.lit)
          for (const u of this.crews)
            if (u.st == 'ok') {
              t++;
              if ((u.q || 0) > u.tol) hot++;
              if (E.cellLit(u.x, u.z)) lit++;
            }
        for (const e of ev) if (e.k == 'hurt') hurt++;
        return ev;
      };
      const r = playRound(E, LEVELS[i], st, 'boss', s);
      Round.prototype.tick = T;
      trap += r.trap;
      n++;
      saved += r.saved;
      all += r.counted.length;
    }
  console.log(
    'calls',
    n,
    'homes',
    ((saved / all) * 100).toFixed(0) + '%',
    'crew time in dangerous heat',
    ((hot / t) * 100).toFixed(1) + '%',
    'standing in flames',
    ((lit / t) * 100).toFixed(2) + '%',
    'times trapped',
    trap,
    'hurt',
    hurt,
  );
})();
