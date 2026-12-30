// is each thing worth its money? one extra at a time on top of a sensible station, on the calls of one chapter
require('./player.js');
(async () => {
  const E = await require('./load.js')(),
    ch = +process.argv[2],
    N = +(process.argv[3] || 4);
  const base = {
    1: ['crew', {}],
    2: ['crew:1:2 brush engine', {}],
    3: ['crew:2:2 brush engine:2', { saw: 1 }],
    4: ['crew:2:3 brush:2 engine:2', { saw: 1 }],
    5: ['crew:2:3 brush:2 engine:2 heli', { foam: 1 }],
  }[ch];
  const play = (st) => {
    let s = 0,
      h = 0,
      p = 0,
      w = 0,
      m = 0;
    for (const C of LEVELS.filter((l) => l.ch == ch))
      for (let k = 1; k <= N; k++) {
        const r = playRound(E, C, st, 'boss', k * 3);
        s += r.stars;
        h += r.counted.length ? r.saved / r.counted.length : 1;
        p += r.pay;
        w += r.won;
        m++;
      }
    return [s / m, h / m, p / m, w / m];
  };
  const mk = (f) => {
      const st = B_(base[0]);
      st.kit = { ...base[1] };
      st.me = JSON.parse(process.env.ME || '{}');
      const cost = f ? f(st) : 0;
      return [st, cost];
    },
    b = play(mk()[0]);
  console.log(
    'chapter',
    ch,
    'start with',
    base[0],
    JSON.stringify(base[1]),
    `stars ${b[0].toFixed(2)} homes ${(b[1] * 100).toFixed(0)}% pay ${b[2].toFixed(0)} won ${(b[3] * 100).toFixed(0)}%`,
  );
  const T = {};
  const add = (t) => (st) => {
      st.bays.push({ t, l: 1 });
      return UNITS[t].cost[0] + BAYS[st.bays.length - 1];
    },
    up = (t) => (st) => {
      const q = st.bays.find((b) => b.t == t);
      const c = UNITS[t].cost[q.l];
      q.l++;
      return c;
    };
  T['+crew'] = (st) => {
    if (st.crews.length > 2) return null;
    st.crews.push('crew');
    return ROOMS[st.crews.length - 1];
  };
  if (ch > 3)
    T['crew>jumpers'] = (st) => {
      st.crews[0] = 'jumpers';
      return 300;
    };
  T['train'] = (st) => {
    st.train++;
    return TRAIN[st.train - 2];
  };
  for (const u of UNIT_ORDER) if (UNITS[u].open <= ch) T['+' + u] = add(u);
  for (const u of UNIT_ORDER) T[u + '^'] = (st) => (st.bays.some((b) => b.t == u) ? up(u)(st) : null);
  for (const g of HERO_ORDER)
    T[g] = (st) => {
      const l = st.me[g] || 0;
      if (HERO[g].cost[l] === undefined) return null;
      st.me[g] = l + 1;
      return HERO[g].cost[l];
    };
  for (const g of GEAR_ORDER)
    T[g] = (st) => {
      const l = st.kit[g] || 0;
      if (GEAR[g].open > ch || GEAR[g].cost[l] === undefined) return null;
      st.kit[g] = l + 1;
      return GEAR[g].cost[l];
    };
  const o = [];
  for (const k in T) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(k)) continue;
    const [st, c] = mk(T[k]);
    if (c === null || c === undefined) continue;
    const r = play(st);
    o.push([k, c, r[0] - b[0], (r[1] - b[1]) * 100, r[2] - b[2], (r[3] - b[3]) * 100]);
  }
  o.sort((a, b) => b[2] - a[2]);
  for (const q of o)
    console.log(
      ' ',
      q[0].padEnd(13),
      ('$' + q[1]).padStart(6),
      'stars',
      (q[2] >= 0 ? '+' : '') + q[2].toFixed(2),
      ' homes',
      (q[3] >= 0 ? '+' : '') + q[3].toFixed(0) + '%',
      ' pay',
      q[4].toFixed(0),
      ' won',
      q[5].toFixed(0) + '%',
    );
})();
