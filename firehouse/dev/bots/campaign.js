// a whole campaign with one wallet: node campaign.js plan [replays]   (env PACE, SLOP, SEED)
require('./player.js');
const PLANS = {
  hero: 'power crew blast brush wide power engine reach radio blast train power tower heli wide tender engine^ blast reach foam wide heli^ dozer train plane brush^ radio reach crew engine^ heli^ plane^ tower saw saw'.split(' '),
  half: 'crew power brush engine blast train radio wide tower power heli engine^ reach tender foam blast crew train heli^ dozer power plane brush^ wide engine^ radio heli^ blast reach plane^ saw'.split(' '),
  mixed: [
    'crew',
    'brush',
    'saw',
    'engine',
    'train',
    'tower',
    'crew',
    'engine^',
    'heli',
    'tender',
    'foam',
    'train',
    'heli^',
    'dozer',
    'brush^',
    'plane',
    'engine^',
    'heli^',
    'plane^',
    'saw',
    'tower',
  ],
  crews: [
    'crew',
    'crew',
    'train',
    'saw',
    'train',
    'tower',
    'jump',
    'jump',
    'brush',
    'engine',
    'foam',
    'heli',
    'brush^',
    'tower',
    'saw',
    'plane',
    'engine^',
    'heli^',
    'jump',
  ],
  trucks: [
    'brush',
    'engine',
    'engine^',
    'brush^',
    'tender',
    'engine^',
    'foam',
    'brush^',
    'heli',
    'engine',
    'engine^',
    'engine^',
    'heli^',
    'plane',
    'heli^',
  ],
  air: ['brush', 'crew', 'engine', 'heli', 'heli^', 'heli^', 'plane', 'plane^', 'heli', 'heli^', 'engine^', 'foam', 'plane'],
  random: null,
};
(async () => {
  const E = await require('./load.js')(),
    name = process.argv[2] || 'mixed',
    seed = +(process.env.SEED || 1);
  let q = seed * 977 + 3;
  const rnd = () => (q = (q * 16807 + 7) % 2147483647) / 2147483647;
  const s = { money: 0, crews: ['crew'], train: 1, bays: [], kit: {}, me: {} };
  let ch = 1,
    stars = 0,
    spent = 0;
  const plan = PLANS[name] && PLANS[name].slice(),
    log = [];
  const cost = (it) => {
    const up = it.endsWith('^'),
      k = it.replace('^', '');
    if (k == 'crew') return s.crews.length < 3 ? ROOMS[s.crews.length] : null;
    if (k == 'jump') return ch >= 4 && s.crews.includes('crew') ? UNITS.jumpers.cost[0] : ch < 4 ? undefined : null;
    if (k == 'train') return TRAIN[s.train - 1] ?? null;
    if (HERO[k]) return HERO[k].cost[s.me[k] || 0] ?? null;
    if (GEAR[k]) return GEAR[k].open > ch ? undefined : (GEAR[k].cost[s.kit[k] || 0] ?? null);
    if (UNITS[k].open > ch) return;
    if (up) {
      const b = s.bays.filter((b) => b.t == k && b.l < UNITS[k].cost.length).sort((a, b) => b.l - a.l)[0];
      return b ? UNITS[k].cost[b.l] : s.bays.some((b) => b.t == k) ? null : undefined;
    }
    return BAYS[s.bays.length] === undefined ? null : BAYS[s.bays.length] + UNITS[k].cost[0];
  };
  const buy = (it) => {
    const k = it.replace('^', ''),
      c = cost(it);
    s.money -= c;
    spent += c;
    if (k == 'crew') s.crews.push('crew');
    else if (k == 'jump') s.crews[s.crews.indexOf('crew')] = 'jumpers';
    else if (k == 'train') s.train++;
    else if (HERO[k]) s.me[k] = (s.me[k] || 0) + 1;
    else if (GEAR[k]) s.kit[k] = (s.kit[k] || 0) + 1;
    else if (it.endsWith('^')) s.bays.filter((b) => b.t == k && b.l < UNITS[k].cost.length).sort((a, b) => b.l - a.l)[0].l++;
    else s.bays.push({ t: k, l: 1 });
    log.push(it);
  };
  const shop = () => {
    for (let g = 0; g < 9; g++) {
      if (plan) {
        let done = 0;
        for (let i = 0; i < plan.length; i++) {
          const c = cost(plan[i]);
          if (c === null) {
            plan.splice(i--, 1);
            continue;
          }
          if (c === undefined) continue;
          if (c <= s.money) {
            buy(plan[i]);
            plan.splice(i, 1);
            done = 1;
          }
          break;
        }
        if (!done) return;
      } else {
        const all = ['crew', 'jump', 'train', ...HERO_ORDER, ...GEAR_ORDER, ...UNIT_ORDER, ...UNIT_ORDER.map((u) => u + '^')].filter(
          (i) => cost(i) <= s.money && cost(i) !== null,
        );
        if (!all.length) return;
        buy(all[(rnd() * all.length) | 0]);
      }
    }
  };
  const K = JSON.parse(process.env.K || '{}'),
    Q = process.env.Q,
    ss = [],
    hh = [];
  for (const k in K) if (k.endsWith('_')) self[k] = K[k];
  for (const C0 of LEVELS) {
    const C = { ...C0 };
    if (K.pf) self.PF = 1 + C.h * K.pf;
    if (K.rg) self.RG_ = (h) => 1 + h * K.rg;
    if (K.wind)
      (C.wind = [C.wind[0], C.wind[1], C.wind[2] * (1 + C.h * K.wind)]),
        (C.shift = (C.shift || []).map((w) => [w[0], w[1], w[2], w[3] * (1 + C.h * K.wind)]));
    if (K.emb && C.front && C.h > 2) (C.embers = Math.round(((C.embers || 0) + 1) * K.emb)), (C.gap = (C.gap || 14) / K.emb);
    if (K.wv && C.h > 6 && C.front) C.waves = (C.waves || 0) + K.wv;
    if (K.dry) C.dry = (C.dry || 1) * (1 + C.h * K.dry);
    if (K.prep) GEAR.tower.prep = [K.prep, K.prep + 8, K.prep + 16];
    if (K.heat && C.kind != 'wild') C.heat = K.heat + C.h;
    ch = C.ch;
    log.length = 0;
    shop();
    let tries = 0,
      best = 0,
      r;
    do {
      r = playRound(E, C, s, 'boss', seed + tries);
      tries++;
      const n = r.stars;
      const first = Math.max(0, n - best) * (self.STAR_?.(ch) ?? 20 + ch * 6);
      s.money += Math.round(r.pay * (tries > 1 && best ? 0.5 : 1)) + first;
      best = Math.max(best, n);
      if (r.won) break;
      shop();
    } while (tries < 3);
    stars += best;
    ss.push(tries > 1 ? 'x' + best : best);
    hh.push(r.saved + '/' + r.counted.length);
    if (!Q)
      console.log(
        String(C.n + 1).padStart(2),
        C.name.padEnd(14),
        `homes ${r.saved}/${r.counted.length}`,
        'out',
        String(r.outAt | 0).padStart(3),
        r.goals.map(Number).join(''),
        r.won ? '' : 'LOST',
        'tries',
        tries,
        'pay',
        String(r.pay).padStart(4),
        'stars',
        stars,
        'cash',
        String(s.money).padStart(5),
        'trap',
        r.trap,
        '|',
        log.join(' '),
      );
  }
  if (Q) console.log(process.env.K, ss.join(' '), '|', hh.join(' '));
  console.log(
    '==',
    name,
    'stars',
    stars,
    '/75 spent',
    spent,
    'left',
    s.money,
    'crews',
    s.crews.join(),
    'train',
    s.train,
    'bays',
    s.bays.map((b) => b.t + b.l).join(),
    JSON.stringify(s.kit),
    JSON.stringify(s.me),
  );
})();
