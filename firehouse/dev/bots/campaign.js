// a whole campaign with one wallet: node campaign.js plan [replays]   (env PACE, SLOP, SEED)
require('./player.js');
// which card comes next, over and over; it saves up until it can pay
const PLANS = {
  hero: 'hose hose trucks crews'.split(' '),
  half: 'hose crews trucks'.split(' '),
  crews: 'crews crews hose trucks'.split(' '),
  trucks: 'trucks trucks hose crews'.split(' '),
  cheap: null, // always the cheapest button, like a child
  random: null,
};
(async () => {
  const E = await require('./load.js')(),
    name = process.argv[2] || 'hero',
    seed = +(process.env.SEED || 1);
  let q = seed * 977 + 3;
  const rnd = () => (q = (q * 16807 + 7) % 2147483647) / 2147483647;
  const s = { money: 0, crews: ['crew'], train: 1, bays: [null], kit: {}, me: {}, xp: 0 };
  let ch = 1,
    stars = 0,
    spent = 0;
  const plan = PLANS[name],
    log = [];
  let turn = 0;
  const shop = () => {
    for (;;) {
      const Q = Object.keys(TRACKS)
        .map((t) => [t, nextStep(s, t, ch)])
        .filter((q) => q[1].cost);
      if (!Q.length) return;
      let q = name == 'random' ? Q[(rnd() * Q.length) | 0] : Q.slice().sort((a, b) => a[1].cost - b[1].cost)[0];
      if (plan) while (!(q = Q.find((o) => o[0] == plan[turn % plan.length]))) turn++;
      if (q[1].cost > s.money) return;
      s.money -= q[1].cost;
      spent += q[1].cost;
      takeStep(s, q[1]);
      turn++;
      log.push(q[1].k + q[1].l);
    }
  };
  // one call, paid and counted like the game does it
  let calls = 0,
    time = 0,
    xSeed = seed * 100;
  const extra = [0, 0, 0, 0]; // extra calls answered and won, tough calls answered and won
  const answerExtra = (h) => {
    const l = 1 + (extra[0] + extra[2] > 0 && (extra[0] + extra[2]) % 2),
      C = extraCall(l, h, xSeed++, extra[3]),
      r = playRound(E, C, s, 'boss', seed);
    calls++;
    time += r.t;
    extra[l * 2 - 2]++;
    extra[l * 2 - 1] += r.won;
    s.xp += callXp(r.won, r.stars, l);
    s.money += r.pay;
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
    // EXTRA=1: one extra call between two calls of the story
    for (let i = 0; i < (C.n > 2 ? +(process.env.EXTRA || 0) : 0); i++) answerExtra(C.h), shop();
    let tries = 0,
      best = 0,
      r;
    do {
      r = playRound(E, C, s, 'boss', seed + tries);
      tries++;
      calls++;
      time += r.t;
      s.xp += callXp(r.won, r.stars, 0);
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
    s.bays.map((b) => (b ? b.t + b.l : '-')).join(),
    JSON.stringify(s.kit),
    JSON.stringify(s.me),
    `| ${calls} calls, ${Math.round(time / 60)} min on the fire ground, rank ${rankOf(s.xp)} (${s.xp}) | extra won ${extra[1]}/${extra[0]}, tough ${extra[3]}/${extra[2]}`,
  );
})();
