'use strict';
// ---------- the game ----------
let round = null,
  mode = 'home',
  time = 0,
  unit = 'u0',
  act = 'dig',
  finger = null,
  path = [],
  puffs = [],
  bitsA = [],
  acc = 0,
  demoP = [],
  bannerT = 0,
  lastHud = '',
  warned = 0,
  job = null,
  shake = 0,
  adj = null,
  planKey = '',
  planN = 0;
const I = (d, x = '') => `<svg viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">${d}</svg>`;
const ICON = {
  jumpers: I('<path d="M4 17C4-3 40-3 40 17l-6-3-6 3-6-3-6 3-6-3z"/><path d="M6 17l15 13 1-12 1 12 15-13-14 17h-4z"/><path d="M18 31h8v8h-8z"/>'),
  brush: I('<path d="M4 14h17v13H4zM22 9h9l8 10v8H22z"/><path d="M7 8h12v4H7z"/><circle cx="12" cy="30" r="6"/><circle cx="32" cy="30" r="6"/>'),
  tender: I(
    '<path d="M2 10c0-6 25-6 25 0v12c0 5-25 5-25 0zM29 13h7l6 8v7H29z"/><circle cx="10" cy="32" r="5"/><circle cx="20" cy="32" r="5"/><circle cx="35" cy="32" r="5"/>',
  ),
  power: I('<path d="M2 24l15-9 6 10-15 9z"/><path d="M19 12l6-4 7 12-6 4z"/><path d="M31 5l11-4-7 8zM34 13l9-1-8 5zM35 21l8 4-9 0z"/>'),
  wide: I('<path d="M1 16h10v9H1z"/><path d="M13 14L41 1c3 12 3 26 0 38L13 27z"/>'),
  reach: I('<path d="M2 34C8 10 26 4 37 15l4-4 1 16-15-2 5-5C24 13 13 17 8 36z"/>'),
  blast: I('<path d="M22 1l4 9 9-5-3 10 11 1-9 7 7 8-11-1 1 9-9-6-8 6 0-10-11 2 7-9-9-6 11-2-4-9 10 5z"/>'),
  radio: I('<path d="M12 13h20v25H12zM27 1h4v13h-4z"/><path d="M15 17h14v7H15zM16 28h4v3h-4zm8 0h4v3h-4zm-8 5h4v2h-4zm8 0h4v2h-4z" fill="#2b1b2c"/>'),
  foam: I('<circle cx="14" cy="24" r="10"/><circle cx="29" cy="27" r="9"/><circle cx="24" cy="11" r="8"/><circle cx="37" cy="15" r="5"/>'),
  hose: I('<path d="M3 27h13v9H3zM16 25l9-6 5 7-9 6z"/><path d="M33 3c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13z"/>'),
  crew: I('<path d="M27 3l13 13-5 5-4-4-12 12 1 6-9 4-7-7 4-9 6 1L26 12l-4-4z"/>'),
  truck: I('<path d="M2 11h25v5h8l6 8v7h-4a5 5 0 0 1-10 0H17a5 5 0 0 1-10 0H2z"/><path d="M4 7h22v2H4z"/>'),
  tank: I('<path d="M8 8c0-6 28-6 28 0v14c0 6-28 6-28 0z"/><path d="M11 26l-4 12h4l4-10zm22 0l4 12h-4l-4-10z"/>'),
  heli: I('<path d="M3 5h36v3H23v4c8 0 13 5 13 11 0 3-3 5-6 5H19c-6 0-8-5-9-10L3 16V9h4l3 5h9V8H3z"/><path d="M14 31h20v3H14z"/>'),
  saw: I('<path d="M3 15h15v14H3zM18 18h21c3 0 3 7 0 7H18z"/><path d="M6 10h9v4H6z"/>'),
  torch: I('<path d="M10 20h8v18h-8z"/><path d="M14 19c-7-5-3-10 0-17 1 5 7 6 7 12 0 3-3 5-7 5z"/><path d="M26 24h14v14H26z"/>'),
  dozer: I('<path d="M9 27h26a5 5 0 0 1 0 10H9a5 5 0 0 1 0-10zM12 16h9V5h13v20H12zM2 14h5v22H2z"/>'),
  tower: I('<path d="M12 3h20l4 7H8z"/><path d="M12 11h20v8H12z"/><path d="M14 20h4l-4 18h-4zm12 0h4l4 18h-4zM16 27h12v3H16z"/>'),
  plane: I('<path d="M20 2c3 0 4 3 4 6v7l17 9v4l-17-4v8l5 4v3l-9-2-9 2v-3l5-4v-8L-1 28v-4l17-9V8c0-3 1-6 4-6z"/>'),
};
const FLAME =
    '<svg viewBox="0 0 30 30" fill="currentColor"><path d="M15 1c2 7 10 9 10 18a10 10 0 0 1-20 0c0-4 2-6 4-9 1 3 2 4 3 4 2-4 2-8 3-13z"/></svg>',
  BLAZE =
    '<svg viewBox="0 0 30 30" fill="currentColor"><path d="M15 9L3 19h3v10h18V19h3z"/><path d="M15 0c1 4 5 5 5 9 0 3-2 5-5 5s-5-2-5-5c0-2 1-3 2-4 0 1 1 2 2 2 0-3 0-5 1-7z" stroke="#fff3df" stroke-width="1.500"/></svg>',
  PERSON = '<svg viewBox="0 0 30 30" fill="currentColor"><circle cx="15" cy="7" r="5"/><path d="M6 28c0-16 18-16 18 0z"/></svg>',
  TANK =
    '<svg viewBox="0 0 30 30" fill="currentColor"><path d="M4 10a5 5 0 0 1 5-5h12a5 5 0 0 1 5 5v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM8 23h4v4H8zm10 0h4v4h-4z"/></svg>',
  CITY =
    '<svg viewBox="0 0 30 30" fill="currentColor"><path d="M3 28V11h9v17zM14 28V3h13v25zM17 7h3v3h-3zm4.500 0h3v3h-3zM17 13h3v3h-3zm4.500 0h3v3h-3zM17 19h3v3h-3zm4.500 0h3v3h-3z" fill-rule="evenodd"/></svg>',
  LOCK = '<svg viewBox="0 0 30 30" fill="currentColor"><path d="M7 13V9a8 8 0 0 1 16 0v4h2v15H5V13zm4 0h8V9a4 4 0 0 0-8 0z"/></svg>',
  BOAT = '<svg viewBox="0 0 30 30" fill="currentColor"><path d="M2 19h26l-4 8H6zM8 11h10v7H8zM20 5h2v13h-2z"/></svg>',
  PINE_ = '<svg viewBox="0 0 30 30" fill="currentColor"><path d="M15 1l7 9h-4l6 8h-5l6 7H17v4h-4v-4H5l6-7H6l6-8H8z"/></svg>',
  WHEEL = '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round"><circle cx="15" cy="15" r="10.500"/><path d="M15 5v20M6.300 10l17.400 10M6.300 20l17.400-10"/></svg>',
  HELMET = '<svg viewBox="0 0 30 30" fill="currentColor"><path d="M5 19C5 9 9 4 15 4s10 5 10 15zM1 21h28c0 3-5 5-14 5S1 24 1 21z"/><path d="M15 8l4 3-1 5h-6l-1-5z" fill="#fff3df"/></svg>',
  TODAY = '<svg viewBox="0 0 30 30" fill="currentColor"><path d="M4 7h22v19H4zM8 3h3v5H8zm11 0h3v5h-3z"/><path d="M7 12h16v11H7z" fill="#fff3df"/><path d="M15 12.500l1.600 3.300 3.700.5-2.700 2.500.7 3.600-3.300-1.800-3.300 1.800.7-3.600-2.700-2.500 3.700-.5z"/></svg>',
  KICON = { wild: FLAME, house: BLAZE, city: CITY, depot: TANK, camp: PERSON, harbour: BOAT },
  KNAME = { wild: 'Wildfire', house: 'House fire', city: 'City fire', depot: 'Tank yard', camp: 'People missing', harbour: 'Harbor fire' };
const home_ = () => (L && L.water ? BOAT : HOUSE); // what the bar at the top counts
const HOUSE = '<svg viewBox="0 0 30 30" fill="currentColor"><path d="M15 3L2 14h4v13h18V14h4z"/></svg>',
  SAFE =
    '<svg class="safe" viewBox="0 0 30 30" fill="currentColor"><path d="M15 2l12 4v9c0 7-6 11-12 13C9 26 3 22 3 15V6z"/><path d="M9 15l4 4 8-8" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  star = (on) =>
    `<svg viewBox="0 0 24 24"><path d="M12 1.800l3.100 6.500 7.100.9-5.200 4.900 1.300 7.100L12 17.700l-6.300 3.500L7 14.100 1.800 9.200l7.100-.9z" fill="${on ? '#ffb81c' : '#e0d0b4'}" stroke="${on ? '#c97d00' : '#c3b294'}" stroke-width="1.500" stroke-linejoin="round"/></svg>`;
const PICON = { farm: FLAME, forest: PINE_, city: CITY, town: HOUSE, harbour: BOAT };
ICON.engine = ICON.truck;
ICON.crew = ICON.hose;
ICON.fireboat = I('<path d="M3 25h38l-6 10H9z"/><path d="M13 14h14v9H13zM29 10l9-5 1 3-8 5z"/><path d="M17 7h5v6h-5z"/>');
const UC = ['#ff8a3c', '#3fb7ff', '#ffd23a', '#c98bff', '#5fe08a', '#ff7eb0', '#fff3a8', '#8fd8ff', '#d8a070'],
  VC = ['#ffffff', '#b6f02c', '#1fd8c6', '#ff6257', '#c9a24a', '#9aa6ff'],
  hue = (u) => (u.no ? UC[(u.no - 1) % 9] : VC[round.units.filter((o) => !o.no).indexOf(u) % 6]),
  rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join();
const TELL = {
  dig: 'Tap a home to protect it, or draw a line to dig',
  hose: 'HOLD on a fire to spray it yourself!',
  truck: 'HOLD on a fire to spray it yourself!',
  tender: 'Tap where the others should fill up',
  heli: 'Tap where the drops should go',
  plane: 'Swipe to paint a red line',
};
const U = () => round && round[unit];
// before the fire people dig; once it is here everyone gets an assignment and works on their own
const verb = () => {
  const u = U();
  if (!u) return 'hose';
  if (u.cool) return u.kind;
  if (u.kind == 'truck') return u.tender ? 'tender' : 'truck';
  if (u.kind == 'dozer') return 'dig';
  if (round.lit || (u.dug > u.dig0 - 1 && !job)) return 'hose';
  return 'dig';
};
const toolList = () => round.units.filter((u) => (round.lit ? u.kind != 'dozer' : !u.cool)).map((u) => u.id);
// a few units get big buttons in one row; more than five go in two rows
function makeTools() {
  const ids = toolList(),
    T = $('tools'),
    n = ids.length;
  T.className = n > 5 ? 'two' : n > 4 ? 'many' : '';
  T.style.setProperty('--n', Math.ceil(n / 2));
  const o = ids.map((i) => round[i]);
  T.innerHTML = o
    .filter((u) => u.kind == 'crew')
    .concat(o.filter((u) => u.kind != 'crew'))
    .map(
      (u) =>
        `<button data-t="${u.id}" data-k="${u.kind}" style="--c:${hue(u)}" aria-label="${u.name}"><i></i>${ICON[u.type]}<span>${u.name}</span><em></em></button>`,
    )
    .join('');
}
const btns = () => $('tools').querySelectorAll('button');
// "All crews": one order goes to everybody on foot
let group = false;
const sel = () => {
  const u = U();
  return group && u && u.kind == 'crew' ? round.crews.filter((c) => c.st != 'lost' && c.st != 'shelter').map((c) => c.id) : [unit];
};
const status = (u) => {
  if (u.cool) return u.run ? (u.run.said ? 'Dropping' : 'On its way') : u.wait > 0 ? Math.ceil(u.wait) + ' s' : u.post ? 'On watch' : 'Ready';
  if (u.st == 'plane') return 'In plane';
  if (u.st == 'fly') return 'Jumping';
  if (u.st == 'lost') return 'New crew';
  if (u.st == 'shelter') return 'Trapped!';
  if (u.st == 'down') return 'Broken';
  const j = u.jobs && u.jobs[0];
  if (j && j.digs) return `Dig ${Math.round(u.dig0 - u.dug)} m`;
  if (u.finger) return 'YOU!';
  if (u.filling || u.fillGo) return 'Filling';
  if (!round.lit && u.dig0 && !u.post) return `Dig ${Math.round(round.digLeft(u.id))} m`;
  if (u.cmd) return u.cmd.k == 'go' ? 'On the way' : u.spray || u.wet ? 'On target' : 'Going in';
  if (u.mark) return 'Fighting';
  if (u.pre && u.aim) return 'Soaking';
  return u.post ? (u.post.home !== undefined ? 'On guard' : 'Holding') : u.tender ? 'Following' : 'No orders';
};
let farT = 0,
  fireNow = 0,
  firePeak = 0,
  fireDir = 0;
const pop = (t, x, y, z, big) => {
  const e = document.createElement('b');
  e.className = 'pop' + (big ? ' big' : '');
  e.textContent = t;
  const [a, b] = proj(x, y, z);
  e.style.left = Math.max(90, Math.min(cw - 90, a)) + 'px';
  e.style.top = Math.max(120, Math.min(ch - BOT - 24, b)) + 'px';
  $('pops').append(e);
  setTimeout(() => e.remove(), 1300);
};
const tell = (t, s) => {
  $('tell').textContent = t;
  bannerT = s || 4;
};
function pick(u, a) {
  if (!round || !round[u] || !toolList().includes(u)) return;
  unit = u;
  if (a) act = a;
  press();
  const v = verb();
  if (mode == 'ready' || !S['used_' + v]) tell(mode == 'ready' && v == 'dig' && L.sure ? 'Draw a line in front of the fire. Your crew digs it!' : TELL[v], mode == 'ready' ? 99 : 5);
  chips(true);
  demo();
}
const press = () => {
  const ids = sel();
  for (const b of btns()) b.setAttribute('aria-pressed', ids.includes(b.dataset.t));
};
// the small buttons above: what the chosen unit should do, and ways to change your mind
let chipKey = '';
function chips(force) {
  if (!round) return;
  const u = U();
  if (!u) return;
  const v = verb(),
    plan = u.cool ? round.canMove(unit) : u.jobs && u.jobs.length && u.jobs[0].digs,
    hot = !u.cool && u.st == 'ok' && (u.heat || u.hot || 0) > 0.4,
    post = !!u.post && !plan,
    all = u.kind == 'crew' && round.crews.length > 1,
    key = [unit, v, plan, hot, post, u.kind, all, group].join();
  if (!force && key == chipKey) return;
  chipKey = key;
  $('acts').innerHTML =
    (all ? `<button data-x="all" aria-pressed="${group}">All crews</button>` : '') +
    (hot
      ? '<button class="run" data-x="run">Run!</button>'
      : plan
        ? `<button class="x" data-x="undo">${u.cool ? 'Cancel drop' : 'Cancel'}</button>`
        : post
          ? `<button class="x" data-x="free">${u.cool ? 'Stop drops' : 'Clear'}</button>`
          : '');
}
// go = who was chosen on the dispatch page: { crews: [1], bays: [0, 2] }. Without it everybody goes
function load(n, go) {
  const C = typeof n == 'number' ? LEVELS[n] : n;
  $('arcade').hidden = $('station').hidden = $('sheet').hidden = $('map').hidden = true;
  $('card').hidden = true;
  $('boot').hidden = false;
  $('boot').textContent = C.name;
  requestAnimationFrame(() =>
    setTimeout(() => {
      round = new Round(E, C, C.team || {
        crews: S.crews.map((t, i) => (!go || !i || go.crews.includes(i) ? t : null)),
        train: S.train,
        bays: S.bays.map((b, i) => (!go || go.bays.includes(i) ? b : null)),
        kit: S.kit,
        me: S.me,
      });
      L = round.L;
      mats.landMap.value?.dispose?.();
      mats.landMap.value = paint(L);
      const nt = !!L.night;
      sun.intensity = nt ? 0.75 : 2.6;
      sun.color.set(nt ? '#a9b8ff' : '#ffd9a4');
      hemi.intensity = nt ? 0.62 : 1.15;
      hemi.color.set(nt ? '#8797dd' : '#d9e2ff');
      dress();
      buildMeshes();
      puffs = [];
      bitsA = [];
      path = [];
      finger = null;
      touches.clear();
      job = null;
      acc = 0;
      time = 0;
      warned = 0;
      idle = 0;
      adj = null;
      planKey = '';
      mode = 'ready';
      act = 'dig';
      makeUnits();
      $('meter').hidden = true;
      $('hud').hidden = $('bar').hidden = $('phase').hidden = false;
      $('boot').hidden = true;
      $('acts').innerHTML = '';
      $('blast').hidden = !round.me.kg;
      heldT = hose.told = warmSaid = 0;
      fireNow = firePeak = 0;
      cam.clearViewOffset();
      group = false;
      makeTools();
      makeFolk();
      placeHydrants();
      spots = [];
      spotT = 0;
      lastHud = phaseKey = '';
      chipKey = '';
      hud();
      BOT = $('bar').offsetHeight + 4;
      TOP = $('hud').offsetHeight - 2;
      cw = 0;
      frame();
      for (let i = 0; i < 40; i++) effects(1 / 20);
      sync(true);
      pick((round.units.find((u) => u.dig0) || round.ground[0] || round.units[0]).id);
      hud();
    }, 30),
  );
}
// the hand shows one good first move for the tool in use
function demo() {
  demoP = [];
  if (mode != 'ready') return;
  const w = L.wind,
    l = Math.hypot(w[0], w[1]),
    wx = w[0] / l,
    wz = w[1] / l,
    f = L.fires[0] || [30, L.area[1]],
    A = L.area,
    on = (x, z) => [Math.max(A[0] + 1, Math.min(A[2] - 1, x)), Math.max(A[1] + 1, Math.min(A[3] - 1, z))];
  let b = L.b[0],
    bd = 1e9;
  L.b.forEach((q, i) => {
    const d = Math.hypot(q[1] - f[0], q[2] - f[1]) + (round.free[i] ? 40 : 0);
    if (d < bd) (bd = d), (b = q);
  });
  const q0 = L.folk.find((f) => f.home !== undefined && L.b[f.home].own),
    lost = L.folk.find((f) => f.home === undefined);
  if (q0) b = L.b[q0.home];
  else if (!round.prep0) b = L.b.find((b) => b.own) || b;
  const p = lost && U().kind == 'crew' ? [lost.x, lost.z] : [b[1], b[2]];
  demoP = [p, p];
  const l1 = L.sure && firstLine();
  if (l1) demoP = l1;
}
// the first lesson: a line right across the grass, between the fire and the home, from the edge to the road
function firstLine() {
  const b = L.b[0],
    f = L.fires[0],
    z = (f[1] + b[2] - b[4] / 2) / 2,
    road = L.road.reduce((a, q) => (Math.abs(q[1] - z) < Math.abs(a[1] - z) ? q : a))[0],
    x0 = L.area[0] + 0.5,
    x1 = road - 0.8; // up to the edge of the road: nobody digs on it
  return Array.from({ length: 28 }, (_, i) => [x0 + ((x1 - x0) * i) / 27, z]);
}
const TM = new T3.Matrix4(),
  TQ = new T3.Quaternion(),
  TR = new T3.Quaternion(),
  TV = new T3.Vector3(),
  TP = new T3.Vector3(),
  TS3 = new T3.Vector3();
function sync(all) {
  const c = (t, p, n) => {
    t.image.data.set(U16(p, n));
    t.needsUpdate = true;
  };
  if (all || round.ground.some((u) => u.dig)) {
    c(bedT, E.bedTex(), NX * NZ * 4);
    sinkBed();
  }
  if (all || E.info(0) > 0 || sync.w) {
    c(wetT, E.waterTex(), NX * NZ * 4);
    sync.w = E.info(0) > 0;
  }
  c(fireT, E.fireTex(), 90 * 144 * 4);
  c(glowT, E.glowTex(), 45 * 72 * 4);
  const n = E.pieceCount(),
    s = F32(E.pieceState(), n * 8),
    d = pieceT.image.data;
  for (let i = 0; i < n; i++) {
    const a = i * 8,
      b = i * 4,
      q = (1024 + i) * 4;
    d[b] = s[a];
    d[b + 1] = s[a + 1];
    d[b + 2] = s[a + 2];
    d[b + 3] = s[a + 3];
    d[q] = s[a + 4];
    d[q + 1] = s[a + 5];
    d[q + 2] = s[a + 6];
    d[q + 3] = s[a + 7];
  }
  pieceT.needsUpdate = true;
  burnT.image.data.set(F32(E.pieceFire(), n * 4));
  burnT.needsUpdate = true;
  const ps = F32(E.propState(), E.propCount() * 10);
  for (const t of trees) {
    let ch = 0;
    if (!t.bark)
      t.t.forEach((q, i) => {
        const o = q[4] * 10;
        if (ps[o + 9] || ps[o + 1] < -50) return;
        TQ.set(ps[o + 3], ps[o + 4], ps[o + 5], ps[o + 6]);
        const l = q.loc;
        TV.set(0, l[0], 0)
          .applyQuaternion(TQ)
          .add(TP.set(ps[o], ps[o + 1], ps[o + 2]));
        TM.compose(TV, TR.copy(TQ).multiply(l[3]), TS3.set(l[1], l[2], l[1]));
        t.m.setMatrixAt(i, TM);
        TV.set(0, l[4], 0).applyQuaternion(TQ).add(TP);
        TM.compose(TV, TR, TS3.set(l[5], l[5], l[5]));
        t.tr.setMatrixAt(i, TM);
        t.m.instanceMatrix.needsUpdate = t.tr.instanceMatrix.needsUpdate = true;
      });
    t.t.forEach((q, i) => {
      const gone = ps[q[4] * 10 + 1] < -50;
      if (t.bark) {
        const fu = E.treeFuel(q[4]);
        if (!t.k) t.k = [];
        const v = gone ? 2 : fu < 0.55 ? 1 : 0;
        if (t.k[i] !== v) {
          t.k[i] = v;
          if (v == 2) {
            const M = new T3.Matrix4().makeScale(0, 0, 0);
            t.m.setMatrixAt(i, M);
            t.m.instanceMatrix.needsUpdate = true;
          } else if (v == 1) {
            t.m.setColorAt(i, new T3.Color('#1a1412'));
            t.m.instanceColor.needsUpdate = true;
          }
        }
      } else {
        const a = t.fa.array,
          f = gone ? -1 : E.treeFuel(q[4]),
          o = E.treeOn(q[4]);
        if (a[i * 2] != f || a[i * 2 + 1] != o) {
          a[i * 2] = f;
          a[i * 2 + 1] = o;
          ch = 1;
        }
      }
    });
    if (ch) t.fa.needsUpdate = true;
  }
  for (const o of dyn) {
    const q = o.i * 10;
    o.o.visible = ps[q + 1] > -50;
    o.o.position.set(ps[q], ps[q + 1], ps[q + 2]);
    o.o.quaternion.set(ps[q + 3], ps[q + 4], ps[q + 5], ps[q + 6]);
  }
}
// smoke, steam, sparks and flying water
const puff = (x, y, z, s, g, life, a, col, glow = 0, up = 3) => {
  if (puffs.length >= 330) return;
  puffs.push({
    x,
    y,
    z,
    s,
    g,
    t: 0,
    life,
    a,
    col,
    glow,
    vx: 0,
    vy: up,
    vz: 0,
    r: Math.random() * 6.3,
    w: (Math.random() - 0.5) * 0.5,
    v: (Math.random() * 4) | 0,
  });
};
// flames shooting out of windows and roofs (round.jets): out of the opening first, then up
function jetFlames() {
  const o = [];
  round.jets.forEach((J, i) => {
    const gas = round.gasOn(i);
    (J || []).forEach((j, k) => {
      if (j.f < 0.06) return;
      const from = o.length;
      const H = round.jetLen(j) * (1 + 0.12 * Math.sin(time * 7 + k * 2.1 + i)) * (j.cover ? 0.93 : 1),
        w = (j.win ? 1.5 : 2.1) + j.f * (j.win ? 1.7 : 2.4),
        ph = (i * 0.37 + k * 0.23) % 1,
        at = (d, x, h, W, p) => o.push([j.x + j.n[0] * d + x, j.y - 0.35 + (j.win ? 0 : -0.3), j.z + j.n[2] * d, h, W, (ph + p) % 1, 1, 2]);
      // several flames in one place, each at its own moment, so that it never looks thin
      at(0.4, 0, H, w, 0);
      at(0.55, 0.1 * w, H * 0.85, w * 1.05, 0.53);
      at(0.8, -0.3 * w, H * 0.66, w * 0.85, 0.41);
      at(0.85, 0.3 * w, H * 0.74, w * 0.85, 0.77);
      at(1, 0, H * 0.45, w * 1.25, 0.19);
      // just broken through: a ball of fire rolls out
      if (j.boom) at(1.3, 0, H * 1.35, w * 1.5, 0.2);
      if (gas) for (let q = from; q < o.length; q++) (q - from) % 5 == 1 || (o[q][6] = 9); // blue, with one orange tongue in it
    });
    // behind the windows that still hold: a glow that comes and goes
    if (J && J.heat > 0.25)
      for (const [k, q] of J.glow.entries()) {
        const g = J.heat * (0.55 + 0.45 * Math.sin(time * (5 + (k % 3)) + k * 1.7));
        if (g > 0.2) o.push([q.x + q.n[0] * 0.12, q.y - 0.45, q.z + q.n[2] * 0.12, 0.7 + 0.5 * g, 0.8, (k * 0.31) % 1, 1, 2]);
      }
  });
  return o;
}
function effects(dt) {
  time += dt;
  T_.value = time;
  const w = L.wind,
    wl = Math.hypot(w[0], w[1]),
    U = mode == 'ready' ? w[2] * (0.85 + 0.75 * Math.max(0, Math.sin(time * 0.95)) ** 3 + 0.1 * Math.sin(time * 2.3)) : E.fireInfo(5);
  W_.value.set(w[0] / wl, U, w[1] / wl);
  G_.value.y += dt * (0.9 + U * 0.13);
  const gu = (G_.value.x = Math.max(0, Math.min(1.8, (U / Math.max(1, w[2])) * 1.55 - 0.85)));
  if (!calm && gu > 0.75 && bitsA.length < 420) {
    let k = dt * (gu - 0.6) * 34;
    while (k > 1 || Math.random() < k) {
      k--;
      const t = Math.random() < 0.45 && L.trees[(Math.random() * L.trees.length) | 0],
        A = L.area,
        x = t ? t[0] : A[0] + Math.random() * (A[2] - A[0]),
        z = t ? t[1] : A[1] + Math.random() * (A[3] - A[1]);
      if ((t && (E.treeCut(t[4]) || E.treeFuel(t[4]) < 0.5)) || (!t && E.cellFuel(x, z) < 0.2)) continue;
      const v = U * (1 + Math.random() * 0.8);
      bitsA.push({
        x,
        y: E.groundAt(x, z) + (t ? 1.4 + Math.random() * 1.6 : 0.4),
        z,
        vx: (w[0] / wl) * v + (Math.random() - 0.5) * 3,
        vy: 1.5 + Math.random() * 2.5,
        vz: (w[1] / wl) * v + (Math.random() - 0.5) * 3,
        t: 1.1 + Math.random() * 1.2,
        f: 1,
        s: 0.34 + Math.random() * 0.22,
        c: t ? [0.5, 0.62, 0.2] : [0.93, 0.8, 0.48],
        g: 2.6,
      });
    }
  }
  let n = E.flames(),
    f = F32(E.flameData(), n * 8);
  const A = flames.geometry.attributes.aA,
    B = flames.geometry.attributes.aB,
    X = jetFlames();
  if (X.length) {
    // sorted from far to near, like the engine's own
    const all = [];
    for (let i = 0; i < n; i++) all.push(f.slice(i * 8, i * 8 + 8));
    all.push(...X);
    all.sort((a, b) => a[2] - b[2]);
    n = Math.min(900, all.length);
    f = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) f.set(all[i], i * 8);
  }
  for (let i = 0; i < n; i++) {
    const o = i * 8;
    A.array.set([f[o], f[o + 1], f[o + 2], f[o + 3]], i * 4);
    B.array.set([f[o + 4], f[o + 5], f[o + 6], f[o + 7]], i * 4);
  }
  A.needsUpdate = B.needsUpdate = true;
  flames.geometry.instanceCount = n;
  let area = 0;
  for (let i = 0; i < n; i++) area += f[i * 8 + 3] * f[i * 8 + 4];
  const rate = Math.min(46, area * 0.13) * dt;
  let k = rate;
  while (n && (k > 1 || Math.random() < k)) {
    k--;
    const o = ((Math.random() * n) | 0) * 8,
      H = f[o + 3],
      big = f[o + 7] > 0;
    if (H < 1 && Math.random() < 0.6) continue;
    const hs = f[o + 7] > 1.5,
      c = hs ? 0.1 + Math.random() * 0.08 : big ? 0.18 + Math.random() * 0.1 : 0.3 + Math.random() * 0.14;
    puff(
      f[o] + (w[0] / wl) * H * 0.5,
      f[o + 1] + H * 0.85,
      f[o + 2] + (w[1] / wl) * H * 0.5,
      1.2 + H * 0.32,
      hs ? 1.5 : big ? 1.9 : 1.3,
      3.2 + Math.random() * 2.4,
      hs ? 0.34 : big ? 0.34 : 0.2,
      [c * 1.05, c, c * 0.97],
      big ? 0.75 : 0.5,
      3.5 + H * 0.3,
    );
  }
  // houses that have just been put out keep smoking
  const P = smoke.geometry.attributes,
    keep = [];
  for (const p of puffs) {
    p.t += dt;
    if (p.t < p.life && p.x > -14 && p.x < 74 && p.z < 112) keep.push(p);
  }
  puffs = keep;
  puffs.sort((a, b) => a.z - b.z);
  let j = 0;
  for (const p of puffs) {
    const q = p.t / p.life,
      k = 1 - Math.exp(-dt * 1.1);
    p.vx += ((w[0] / wl) * U * 1.05 - p.vx) * k;
    p.vz += ((w[1] / wl) * U * 1.05 - p.vz) * k;
    p.vy += (1.6 - p.vy) * dt * 0.5;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.r += p.w * dt;
    p.s += p.g * dt;
    P.aA.array.set([p.x, p.y, p.z, p.s * 2], j * 4);
    P.aB.array.set([p.r, p.v, p.a * Math.min(1, q * 6) * (1 - q) ** 1.3, 0], j * 4);
    P.aC.array.set([...p.col.map((c) => c * (L.night ? 0.55 : 1.25)), p.glow * Math.max(0, 1 - q * 3.2)], j * 4);
    j++;
  }
  for (const a of ['aA', 'aB', 'aC']) P[a].needsUpdate = true;
  smoke.geometry.instanceCount = j;
  {
    const m = E.emberCount(),
      e = F32(E.embers(), m * 4),
      g = sparks.geometry.attributes,
      p = g.position.array,
      a = g.aK.array;
    let c = 0;
    for (let i = 0; i < m; i++, c++) {
      p.set([e[i * 4], e[i * 4 + 1], e[i * 4 + 2]], c * 3);
      const h = 0.6 + 0.4 * Math.sin(time * 20 + i);
      a.set([1.6 * h, 0.62 * h, 0.12, 0.34], c * 4);
    }
    sparks.geometry.setDrawRange(0, c);
    g.position.needsUpdate = g.aK.needsUpdate = true;
  }
  {
    const m = E.dropCount(),
      e = F32(E.drops(), m * 8),
      g = spray.geometry.attributes,
      p = g.position.array,
      a = g.aK.array;
    let c = 0;
    for (let i = 0; i < m; i++) {
      const o = i * 8,
        r = e[o + 3] > 0.5 && e[o + 3] < 1.5,
        q = (i * 0.618) % 1,
        z = r ? 0.55 : 0.22 + q * 0.26;
      for (let j = 0; j < 3; j++, c++) {
        const k = j * 0.017;
        p[c * 3] = e[o] - e[o + 4] * k;
        p[c * 3 + 1] = e[o + 1] - e[o + 5] * k;
        p[c * 3 + 2] = e[o + 2] - e[o + 6] * k;
        a[c * 4] = r ? 0.8 : 0.66 + q * 0.28;
        a[c * 4 + 1] = r ? 0.1 : 0.84 + q * 0.13;
        a[c * 4 + 2] = r ? 0.06 : 0.98;
        a[c * 4 + 3] = -z * (1.25 - j * 0.3);
      }
    }
    const keepB = [];
    for (const b of bitsA) {
      b.t -= dt;
      b.vy -= b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.t <= 0 || c >= 8190) continue;
      keepB.push(b);
      for (let j = 0; j < (b.f ? 4 : 1) && c < 8190; j++, c++) {
        const k = j * 0.032;
        p[c * 3] = b.x - b.vx * k;
        p[c * 3 + 1] = b.y - b.vy * k;
        p[c * 3 + 2] = b.z - b.vz * k;
        a[c * 4] = b.c[0];
        a[c * 4 + 1] = b.c[1];
        a[c * 4 + 2] = b.c[2];
        a[c * 4 + 3] = j ? -b.s * (1 - j * 0.2) : b.s;
      }
    }
    bitsA = keepB;
    spray.geometry.setDrawRange(0, c);
    g.position.needsUpdate = g.aK.needsUpdate = true;
  }
}
const chips3 = (x, y, z, n, c, v, s) => {
  for (let i = 0; i < n && bitsA.length < 700; i++)
    bitsA.push({
      x,
      y,
      z,
      vx: (Math.random() - 0.5) * v,
      vy: Math.random() * v * 0.7 + 1,
      vz: (Math.random() - 0.5) * v,
      t: 0.5 + Math.random() * 0.6,
      s: s * (0.6 + Math.random() * 0.8),
      c,
      g: 22,
    });
};
function engineEvents() {
  const n = E.eventCount();
  if (!n) return;
  const e = F32(E.events(), n * 6),
    t = {};
  let st = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 6,
      k = e[o + 3] | 0,
      x = e[o],
      y = e[o + 1],
      z = e[o + 2];
    if (k == 31) {
      if (st++ < 3 && Math.random() < 0.5) puff(x, y + 0.4, z, 0.9, 2.2, 1.5, 0.42, [0.8, 0.82, 0.84], 0.25, 4.5);
      continue;
    }
    if (k == 32 || k == 33) {
      puff(x, y + 0.6, z, 0.6, 1, 1.4, 0.35, [0.3, 0.29, 0.28], 0.8);
      continue;
    }
    if (k == 40) {
      for (let i = 0; i < 26; i++)
        puff(x + (Math.random() - 0.5) * 5, y + 1 + Math.random() * 4, z + (Math.random() - 0.5) * 5, 2.2, 3.2, 2.2, 0.6, [0.18, 0.16, 0.15], 2.2, 8);
      chips3(x, y, z, 90, [1, 0.7, 0.25], 30, 0.4);
      Snd.play('t', 1, 0.6);
      Snd.play(1, 0.9, 0.55);
      shake = calm ? 0 : 0.5;
      pop('BOOM!', x, y + 5, z, 1);
      continue;
    }
    t[k] = (t[k] || 0) + Math.min(3, e[o + 4]);
    if (k < 10) {
      chips3(x, y, z, 4, k == 1 ? [0.5, 0.22, 0.16] : [0.12, 0.1, 0.09], 6, 0.26);
      if (Math.random() < 0.5) puff(x, y + 0.3, z, 0.8, 1.6, 1.3, 0.35, [0.34, 0.31, 0.29], 0.5);
    }
  }
  Snd.hits(t);
}
const spin = (u, g, dt, k = 9) => {
  let a = (u.yaw || 0) - g.rotation.y;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  g.rotation.y += a * Math.min(1, dt * k);
};
const ringAt = (m, x, z, s, on = true) => {
  m.visible = on;
  if (on) {
    m.position.set(x, E.groundAt(Math.max(0, Math.min(60, x)), Math.max(0, Math.min(95, z))) + 0.35, z);
    m.scale.setScalar(s);
  }
};
let spots = [],
  spotT = 0,
  hydG = null,
  unitG = [];
function placeHydrants() {
  if (!hydG) {
    hydG = [0, 1, 2, 3].map(() => {
      const g = new T3.Group();
      cyl(g, 0.42, 0.5, 1.5, 0, 0.75, 0, '#1f7fe0', 10);
      cyl(g, 0.5, 0.5, 0.22, 0, 1.5, 0, '#fff3df', 10);
      cyl(g, 0.16, 0.4, 0.4, 0, 1.8, 0, '#1f7fe0', 10);
      const a = cyl(g, 0.2, 0.2, 1.5, 0, 1.05, 0, '#fff3df', 8);
      a.rotation.z = Math.PI / 2;
      g.scale.setScalar(1.55);
      g.ring = flatRing(0.78, 1, '#49b6ff', 0.9);
      scene.add(g, g.ring);
      return g;
    });
  }
  hydG.forEach((g) => {
    g.visible = g.ring.visible = false;
  });
  L.hyd.forEach((h, i) => {
    hydG[i].visible = !L.wild;
    hydG[i].position.set(h[0], E.groundAt(h[0], h[1]), h[1]);
  });
}
// one model per unit, with a ring in the colour of its button
function makeUnits() {
  for (const g of unitG) {
    scene.remove(g);
    g.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
  }
  unitG = [];
  for (const u of round.units) {
    const c = hue(u);
    let g = new T3.Group();
    const add = (m) => {
      scene.add(m);
      unitG.push(m);
      return m;
    };
    if (u.no && round.crews.length > 1) u.tag = add(tagSprite(u.no, c));
    if (u.kind == 'crew') {
      g = add(g);
      const n = Math.min(4, 2 + u.l);
      for (let i = 0; i < n; i++) g.add(fireman(u.jump ? '#ff7a2a' : '#e8b024', c));
      if (round.folk.length || round.valves.length) {
        // the one who runs in, and the people walking back with them
        u.rg = add(new T3.Group());
        for (let i = 0; i < 4; i++) u.rg.add(i ? fireman('#2f7fe0', '#ffd23a') : fireman(u.jump ? '#ff7a2a' : '#e8b024', c));
      }
      u.sh = add(new T3.Group());
      for (let i = 0; i < n; i++) u.sh.add(shelterModel());
      u.sh.visible = false;
      if (u.jump) {
        u.chute = add(chuteModel(c));
        u.chute.visible = false;
      }
    } else if (u.kind == 'truck') {
      g = add(u.boat ? fireboatModel() : u.type == 'engine' ? truckModel() : u.type == 'brush' ? brushModel() : tenderModel());
      g.scale.setScalar((u.type == 'brush' ? 0.95 : 1) * (1 + u.l * 0.05));
    } else if (u.kind == 'dozer') g = add(dozerModel());
    else {
      g = add(u.kind == 'heli' ? heliModel() : planeModel());
      g.visible = false;
    }
    u.g = g;
    if (!u.cool) {
      u.ring = add(flatRing(0.8, 1, c, 0.95));
      u.hr = add(flatRing(0.8, 1, '#ff3b1f', 0.95));
      u.hr.visible = false;
    }
  }
}
function hydrants(dt) {
  const r = round;
  if ((spotT -= dt) <= 0) {
    spotT = 0.35;
    spots = r.lit ? r.hotSpots() : [];
  }
  hydG.forEach((g, i) => {
    const h = L.hyd[i];
    if (!h) return;
    const use_ =
      r.ground.some((T) => T.hyd && T.water < T.cap * 0.98 && Math.hypot(T.x - h[0], T.z - h[1]) < 5.6) ||
      r.crews.some((c) => c.filling && Math.hypot(c.x - h[0], c.z - h[1]) < 5);
    ringAt(g.ring, h[0], h[1], (L.wild ? 2.9 : 1.9) + (use_ ? ((time * 3) % 1) * 1.2 : 0), mode != 'done');
    if (use_ && Math.random() < dt * 5) chips3(h[0], g.position.y + 1.2, h[1], 2, [0.75, 0.9, 1], 3, 0.2);
  });
}
function runner(u, dt) {
  const r = u.runner,
    g = u.rg;
  g.visible = !!r && !r.at && mode != 'done';
  if (!g.visible) {
    if (!r) g.trail = null;
    return;
  }
  // the people follow in the runner's steps
  const T = (g.trail ??= []);
  if (!T.length || Math.hypot(T[0][0] - r.x, T[0][1] - r.z) > 0.25) T.unshift([r.x, r.z, r.yaw]);
  T.length = Math.min(T.length, 24);
  g.children.forEach((q, i) => {
    const p = i ? T[Math.min(T.length - 1, i * 5)] : [r.x, r.z, r.yaw];
    q.visible = !i || (r.back && i <= (r.with || 0));
    q.position.set(p[0], E.groundAt(p[0], p[1]) + Math.abs(Math.sin(time * 13 + i * 2)) * 0.28, p[1]);
    q.rotation.y = p[2];
    q.scale.setScalar(i ? 1.1 : 1.3);
  });
}
function vehicles(dt) {
  const r = round,
    gy = (x, z) => E.groundAt(Math.max(0, Math.min(60, x)), Math.max(0, Math.min(95, z)));
  let reach = null;
  const on = sel();
  for (const u of r.units) {
    const g = u.g,
      sel = on.includes(u.id) && mode != 'done';
    if (!u.cool) {
      const up = u.st != 'plane' && u.st != 'lost' && u.st != 'fly';
      ringAt(u.ring, u.x, u.z, (u.kind == 'crew' ? 1.5 : 2.5) * (sel ? 1.15 + 0.12 * Math.sin(time * 7) : 0.9), up && mode != 'done');
      ringAt(u.hr, u.x, u.z, 3 + 0.5 * Math.sin(time * 12), up && (u.st == 'shelter' || u.st == 'down' || (u.heat || u.hot || 0) > 0.4));
      if (sel && u.flow && up) reach = u;
      if (u.tag) {
        u.tag.visible = up && mode != 'done';
        u.tag.position.set(u.x, gy(u.x, u.z) + 4.1, u.z);
        u.tag.scale.setScalar(sel ? 2.7 : 2);
      }
    }
    if (u.kind == 'truck') {
      const y = u.boat ? L.sea + Math.sin(time * 1.6) * 0.07 : gy(u.x, u.z);
      g.position.set(u.x, y + 0.05, u.z);
      g.rotation.y = u.yaw;
      if (u.boat && u.moving && Math.random() < dt * 26)
        puff(u.x + Math.sin(u.yaw) * 3 + (Math.random() - 0.5) * 2, y + 0.2, u.z + Math.cos(u.yaw) * 3 + (Math.random() - 0.5) * 2, 0.5, 1.7, 1.1, 0.5, [0.9, 0.96, 1], 0, 0.5);
      const bl = Math.floor(time * 5 + u.bay) % 2,
        dn = u.st == 'down';
      g.blue.visible = !!bl && !dn;
      g.redl.visible = !bl && !dn;
      if (dn && Math.random() < dt * 9) puff(u.x, y + 2.2, u.z, 0.6, 1.3, 1.6, 0.5, [0.85, 0.86, 0.88], 0, 4);
      if (u.aim && g.gun) g.gun.rotation.y = Math.atan2(u.aim[0] - u.x, u.aim[2] - u.z) + Math.PI - g.rotation.y;
      continue;
    }
    if (u.kind == 'dozer') {
      g.position.set(u.x, gy(u.x, u.z) + 0.05 + (u.moving ? Math.sin(time * 30) * 0.03 : 0), u.z);
      spin(u, g, dt, 6);
      g.blade.position.y = u.dig ? 0.45 : 1.1;
      if (u.dig) chips3(u.x - Math.sin(u.yaw || 0) * 2, g.position.y + 0.4, u.z - Math.cos(u.yaw || 0) * 2, 4, [0.32, 0.2, 0.11], 8, 0.4);
      if (u.st == 'shelter' && Math.random() < dt * 9) puff(u.x, g.position.y + 2.5, u.z, 0.7, 1.4, 1.7, 0.5, [0.25, 0.24, 0.23], 0.2, 4);
      continue;
    }
    if (u.kind == 'crew') {
      const sh = u.st == 'shelter',
        fly = u.st == 'fly',
        high = fly ? Math.max(0, 1 - u.t / 2.8) * 24 : 0;
      if (u.chute) {
        u.chute.visible = fly;
        if (fly) u.chute.position.set(u.x + Math.sin(time * 2) * 0.5, gy(u.x, u.z) + high + 3.2, u.z);
      }
      g.visible = u.st == 'ok' || fly;
      if (u.rg) runner(u, dt);
      u.sh.visible = sh;
      let d = (u.yaw || 0) - (g.yaw || 0);
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const a = (g.yaw = (g.yaw || 0) + d * Math.min(1, dt * 10));
      (sh ? u.sh : g).children.forEach((q, i) => {
        const bx = ((i % 2) * 2 - 1) * 0.7,
          bz = 0.5 + (i >> 1) * 1.1 + (i % 2) * 0.4,
          x = u.x + Math.cos(a) * bx + Math.sin(a) * bz,
          z = u.z - Math.sin(a) * bx + Math.cos(a) * bz,
          y = gy(x, z);
        if (sh) {
          q.position.set(x, y, z);
          q.rotation.y = a + i * 0.25;
          return;
        }
        q.position.set(x, y + high + (u.moving ? Math.abs(Math.sin(time * 11 + i * 2)) * 0.22 : 0), z);
        q.rotation.y = a;
        q.scale.setScalar(1.2);
        q.visible = i || !u.runner; // one of them is away
        q.arm.rotation.x = u.spray ? 0.55 : u.dig ? Math.sin(time * 16 + i * 1.7) * 0.8 : 0;
      });
      if (u.dig) chips3(u.x, gy(u.x, u.z) + 0.3, u.z, 2, u.sawing ? [0.78, 0.62, 0.38] : [0.32, 0.2, 0.11], u.sawing ? 8 : 5, u.sawing ? 0.2 : 0.3);
      continue;
    }
    const q = u.run,
      heli = u.kind == 'heli',
      h = heli ? 10 : 12;
    g.visible = !!q;
    if (!q) continue;
    const far = q.hover ? (q.gone ? q.s : Math.max(0, -q.s - 4) * 0.8) : Math.max(0, -q.s - 6) * 0.8 + Math.max(0, q.s - q.len);
    g.position.set(q.x, gy(q.x, q.z) + h + (heli ? 3 : 1) + far * 0.1, q.z);
    g.rotation.set(heli ? (q.hover ? -Math.min(0.25, (q.v || 0) * 0.012) * (q.t && !q.gone ? 0 : 1) : -0.18) : 0, Math.atan2(-q.dx, -q.dz), 0, 'YXZ');
    if (heli) {
      g.rotor.rotation.y = time * 34;
      g.bucket.rotation.x = 0.2 + (q.t && q.t < 1 ? 0.5 : 0);
    } else for (const p of g.props) p.rotation.z = time * 40;
  }
  ringAt(reachRing, reach ? reach.x : 0, reach ? reach.z : 0, reach ? reach.reach : 1, !!reach);
  hydrants(dt);
}
function aimAt(e, low) {
  // what is under the finger: the ground, or a house standing on it
  rc.setFromCamera(new T3.Vector2((e[0] / cw) * 2 - 1, 1 - (e[1] / ch) * 2), cam);
  const o = rc.ray.origin,
    d = rc.ray.direction;
  let t = (14 - o.y) / d.y;
  for (let i = 0; i < 320; i++) {
    const x = o.x + d.x * t,
      y = o.y + d.y * t,
      z = o.z + d.z * t;
    if (y < -6) return null;
    if (x > 0 && z > 0 && x < WX && z < WZ) {
      if (!low)
        for (const b of L.b)
          if (
            round.state[b[6]] != 3 &&
            Math.abs(x - b[1]) < b[3] * 0.55 &&
            Math.abs(z - b[2]) < b[4] * 0.6 &&
            y < E.groundAt(b[1], b[2]) + (b[0] == 3 ? 10.5 : b[0] == 1 ? 6.4 : 4.4)
          )
            return [x, y, z, b[6]];
      if (y <= E.groundAt(x, z)) return [x, y, z];
    } else if (y <= 0) return [x, y, z];
    t += 0.3;
  }
  return null;
}
const rc = new T3.Raycaster();
let idle = 0;
// ---------- grabbing a plan: bend a line, stretch its ends, move a whole ring or a whole drop ----------
const far = (p) => {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return l;
};
const segD = (q, a, b) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dz * t);
};
const isRing = (p) => p.length > 7 && far(p) > 13 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 3.4;
const inside = (q, p) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (p[i][1] > q[1] != p[j][1] > q[1] && q[0] < ((p[j][0] - p[i][0]) * (q[1] - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
  return c;
};
function grabPlan(f) {
  const g = aimAt(f, true);
  if (!g) return null;
  const q = [g[0], g[2]],
    slop = 1.7,
    mine = DRAW() || U().cool ? [unit] : [];
  for (const k of mine) {
    const u = round[k];
    if (!u) continue;
    const h = round.halfOf(k) + slop;
    if (u.cool) {
      if (!round.canMove(k)) continue;
      const r = u.run;
      if (r.hover) {
        if (Math.hypot(r.tx - q[0], r.tz - q[1]) < h) {
          r.held = true;
          return { k, kind: 'spot', from: q, a: [r.tx, r.tz] };
        }
        continue;
      }
      if (segD(q, r.a, r.b) < h) {
        r.held = true;
        const da = Math.hypot(q[0] - r.a[0], q[1] - r.a[1]),
          db = Math.hypot(q[0] - r.b[0], q[1] - r.b[1]),
          e = Math.min(3.4, r.len * 0.3);
        return { k, kind: da < e ? 'a' : db < e ? 'b' : 'all', from: q, a: [...r.a], b: [...r.b] };
      }
      continue;
    }
    const j = u.jobs[0];
    if (!j || !j.digs || !j.p.length) continue;
    let p = j.p,
      d = 1e9;
    for (let i = 0; i + 1 < p.length; i++) d = Math.min(d, segD(q, p[i], p[i + 1]));
    if (p.length == 1) d = Math.hypot(p[0][0] - q[0], p[0][1] - q[1]);
    const ring = isRing(p);
    const top = aimAt(f),
      onHouse = k == unit && ring && top && top[3] !== undefined && inside([L.b[top[3]][1], L.b[top[3]][2]], p); // the house in the middle is the handle for the whole ring
    if (d > h && !onHouse && !(k == unit && ring && inside(q, p))) continue;
    // even spacing, so any part of it can bend
    const o = [];
    for (let i = 0; i + 1 < p.length; i++) {
      const [a, b] = [p[i], p[i + 1]],
        n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8));
      for (let m = 0; m < n; m++) o.push([a[0] + ((b[0] - a[0]) * m) / n, a[1] + ((b[1] - a[1]) * m) / n]);
    }
    o.push([...p[p.length - 1]]);
    if (!j.digs) continue;
    j.p = o;
    j.held = true;
    if (k != unit) pick(k);
    if (d > h || onHouse) return { k, j, kind: 'ring', from: q, base: o.map((q) => [...q]) };
    let at = 0,
      b = 1e9;
    o.forEach((s, i) => {
      const e = Math.hypot(s[0] - q[0], s[1] - q[1]);
      if (e < b) (b = e), (at = i);
    });
    const L_ = [0];
    for (let i = 1; i < o.length; i++) L_.push(L_[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1]));
    const T = L_[L_.length - 1],
      R = Math.max(3, Math.min(9, T * 0.32));
    if (!ring) {
      if (L_[at] < 2.6) at = 0;
      else if (T - L_[at] < 2.6) at = o.length - 1;
    }
    return {
      k,
      j,
      kind: 'bend',
      from: q,
      base: o.map((q) => [...q]),
      w: o.map((_, i) => {
        let s = Math.abs(L_[i] - L_[at]);
        if (ring) s = Math.min(s, T - s);
        s = Math.min(1, s / R);
        return 0.5 + 0.5 * Math.cos(Math.PI * s);
      }),
    };
  }
  return null;
}
function reshape(q) {
  const A = adj;
  if (!finger.moved) return;
  const dx = q[0] - A.from[0],
    dz = q[1] - A.from[1],
    on = (p, w = 1) => [Math.max(L.area[0], Math.min(L.area[2], p[0] + dx * w)), Math.max(L.area[1], Math.min(L.area[3], p[1] + dz * w))];
  if (A.j) {
    const m = round[A.k].kind == 'dozer' ? 2.2 : 1.3;
    A.j.p = A.base.map((p, i) => {
      const w = A.kind == 'ring' ? 1 : A.w[i];
      return w < 0.01 ? p : round.outside(round.safeDig(on(p, w)), m);
    });
    if (!A.j.at) round[A.k].way = null;
  } else if (round[A.k].run) {
    if (A.kind == 'spot') round.aimRun(A.k, on(A.a));
    else round.aimRun(A.k, A.kind == 'b' ? A.a : on(A.a), A.kind == 'a' ? A.b : on(A.b));
  }
}
function letGo() {
  const A = adj;
  adj = null;
  if (!A) return;
  if (A.j) {
    A.j.held = false;
    if (finger === null || finger) Snd.tone(460);
  } else {
    const r = round[A.k] && round[A.k].run;
    if (r) r.held = false;
  }
}
const hintAdjust = () => {
  if ((S.toldAdj || 0) < 3) {
    S.toldAdj = (S.toldAdj || 0) + 1;
    tell('Drag the shaded part to change it', 3.5);
  }
};
// before the fire comes: the front it will arrive on, and the way the wind will push it
// the forecast: a red haze where it may start, stronger where that is more likely. Nobody digs inside it
function haze(c, Z) {
  for (const O of L.opts) {
    c.strokeStyle = `rgba(255,66,26,${0.07 + 0.22 * O.p})`;
    O.fires.forEach((f, k) => {
      const W = O.wind,
        P = O.front.filter((p) => p[3] == k).sort((a, b) => a[0] * W[1] - a[1] * W[0] - (b[0] * W[1] - b[1] * W[0]));
      if (!P.length) return;
      for (const w of [12, 9.5, 6.5, 3.5]) {
        c.lineWidth = w * Z;
        c.beginPath();
        P.forEach((p, i) => c[i && Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) < 5 ? 'lineTo' : 'moveTo'](p[0] * Z, p[1] * Z));
        if (P.length == 1) c.lineTo(P[0][0] * Z + 0.1, P[0][1] * Z);
        c.stroke();
      }
    });
  }
}
function cone(c, f, Z) {
  const W = L.opts[L.pick].wind,
    l = Math.hypot(W[0], W[1]),
    x = W[0] / l,
    z = W[1] / l,
    P = L.front.filter((p) => L.fires[p[3]] == f).sort((a, b) => a[0] * z - a[1] * x - (b[0] * z - b[1] * x));
  if (!P.length) return;
  const n = P.length,
    D = 15,
    g = c.createLinearGradient(f[0] * Z, f[1] * Z, (f[0] + x * D) * Z, (f[1] + z * D) * Z);
  g.addColorStop(0, 'rgba(255,70,25,.55)');
  g.addColorStop(1, 'rgba(255,120,30,0)');
  c.fillStyle = g;
  c.beginPath();
  P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0] * Z, p[1] * Z));
  for (let i = n - 1; i >= 0; i--) {
    const k = (i / (n - 1 || 1)) * 2 - 1;
    c.lineTo((P[i][0] + x * D + z * k * 2) * Z, (P[i][1] + z * D - x * k * 2) * Z);
  }
  c.fill();
  c.strokeStyle = 'rgba(255,60,20,.95)';
  c.lineWidth = 0.9 * Z;
  c.beginPath();
  P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0] * Z, p[1] * Z));
  if (n == 1) c.lineTo(P[0][0] * Z + 0.1, P[0][1] * Z);
  c.stroke();
}
// shade every plan at its real width; what is already done drops off the end
const PC_ = {};
const PC = {
  dig: '255,255,255',
  hose: '90,190,255',
  burn: '255,140,40',
  dozer: '255,214,60',
  heli: '90,190,255',
  plane: '255,80,60',
};
function drawPlans() {
  const c = planC,
    Z = PW / 60,
    list = [],
    v = verb();
  const add = (col, p, h, o = {}) => p.length && list.push({ col, p, h, ...o });
  const on_ = sel();
  if (mode != 'done')
    for (const u of round.units) {
      const sel = on_.includes(u.id);
      if (u.cool) {
        const q = u.run;
        if (q && !q.gone && !(q.t > 0.9) && (q.hover || q.s < q.len - 4))
          add(PC[u.kind], q.hover ? [[q.tx, q.tz]] : [q.a, q.b], round.halfOf(u.id), { hot: q.held, ends: !q.hover && !q.said });
      } else {
        const j = u.jobs && u.jobs[0];
        if (j && j.digs && j.p.length)
          add(u.kind == 'dozer' ? PC.dozer : PC[j.act], j.at ? [[u.x, u.z], ...j.p] : j.p, round.halfOf(u.id), {
            hot: j.held || j.open,
            ring: !j.at && !j.open && isRing(j.p),
            ends: !isRing(j.p),
            gap: u,
          });
      }
      // whose job is what: an outline in the unit's own colour round the home or the spot it was given
      if (u.post) {
        if (
          !sel &&
          round.crews.length > 3 &&
          round.units.some((o) => o != u && o.bay < u.bay && o.post && u.post.home !== undefined && o.post.home == u.post.home)
        )
          continue;
        const same = !sel
          ? 0
          : round.units.filter(
              (o) =>
                o.post &&
                o.bay < u.bay &&
                on_.includes(o.id) &&
                (u.post.home !== undefined
                  ? o.post.home == u.post.home
                  : o.post.home === undefined && Math.hypot(o.post.x - u.post.x, o.post.z - u.post.z) < 2),
            ).length;
        if (same < 3)
          add(rgb(hue(u)), [u.post.home !== undefined ? [L.b[u.post.home][1], L.b[u.post.home][2]] : [u.post.x, u.post.z]], same + 1, {
            post: u,
            hot: sel,
          });
      }
    }
  if ((v == 'heli' || v == 'plane') && !adj && path.length > 1 && finger) {
    const a = path[0],
      b = path[path.length - 1],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      h = U();
    if (l > 4 && h) {
      const k = Math.min(1, h.len / l);
      add(PC[v], [a, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]], 2.4 * h.size, { hot: 1, dim: h.wait > 0 || !!h.run });
    }
  }
  if ((mode == 'ready' || mode == 'play') && round.prep > 0 && !round.lit) {
    if (round.seen) for (const f of L.fires) add('255,70,30', [f], 2.2, { cone: 1 });
    else if (L.opts.length) add('255,70,30', [[0, 0]], 1, { haze: 1 });
  }
  if (mode != 'done')
    for (const u of round.units) if (u.cmd && u.cmd.k == 'hit' && u.cmd.i === undefined) add(rgb(hue(u)), [[u.cmd.x, u.cmd.z]], 0, { aim: 1 });
  if (round.lit && mode != 'done')
    for (const h of spots) add('255,90,20', [[h[0], h[2]]], 0.45 + 1.75 * h[4] + (h[4] > 0.6 && planN % 24 < 12 ? 0.25 : 0), { spot: h[4] });
  const wv = round.waves[0];
  if (wv && wv.on && mode != 'done') add('255,70,30', wv.p, 1.1, { hot: planN % 16 < 8, ends: false });
  if (mode != 'done') for (const q of round.land) add('255,200,60', [[q.x, q.z]], 0.6 + q.t * 0.9, { land: 1 });
  const key = list
    .map((l) =>
      [
        l.col,
        l.hot,
        l.spot ? l.spot.toFixed(1) : 0,
        l.dim,
        l.p.length,
        l.h.toFixed(1),
        ...[0, l.p.length >> 2, l.p.length >> 1, l.p.length - 1].map((i) => l.p[i].map((v) => v.toFixed(1))),
      ].join(),
    )
    .join('|');
  planN++;
  if (key == planKey || (!finger && planN % 4)) return;
  planKey = key;
  c.clearRect(0, 0, PW, PH);
  for (const l of list) {
    if (l.haze) {
      haze(c, Z);
      continue;
    }
    if (l.cone) {
      cone(c, l.p[0], Z);
      continue;
    }
    if (l.spot) {
      const x = l.p[0][0] * Z,
        y = l.p[0][1] * Z,
        r = l.h * Z,
        a = Math.min(1, 0.06 + l.spot * 1.1),
        g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,214,90,${a})`);
      g.addColorStop(0.35, `rgba(255,110,24,${a})`);
      g.addColorStop(0.75, `rgba(235,50,16,${a * 0.62})`);
      g.addColorStop(1, 'rgba(220,40,12,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      continue;
    }
    if (l.aim) {
      const x = l.p[0][0] * Z,
        y = l.p[0][1] * Z;
      c.strokeStyle = `rgba(${l.col},1)`;
      c.lineWidth = 0.5 * Z;
      for (let q = 0; q < 4; q++) {
        c.beginPath();
        c.arc(x, y, 2.1 * Z, q * 1.571 + 0.35, q * 1.571 + 1.22);
        c.stroke();
      }
      continue;
    }
    if (l.land) {
      const x = l.p[0][0] * Z,
        y = l.p[0][1] * Z;
      c.strokeStyle = 'rgba(255,190,40,1)';
      c.lineWidth = 0.42 * Z;
      c.beginPath();
      c.arc(x, y, l.h * Z, 0, 7);
      c.stroke();
      c.fillStyle = 'rgba(255,120,30,.9)';
      c.beginPath();
      c.arc(x, y, 0.5 * Z, 0, 7);
      c.fill();
      continue;
    }
    if (l.post) {
      const u = l.post,
        m = 0.55 + l.h * 0.75,
        w = l.hot ? 0.62 : 0.4;
      c.save();
      c.strokeStyle = `rgba(${l.col},${l.hot ? 1 : 0.8})`;
      c.lineWidth = w * Z;
      c.translate(l.p[0][0] * Z, l.p[0][1] * Z);
      c.beginPath();
      if (u.post.home !== undefined) {
        const b = L.b[u.post.home];
        c.rotate(-b[5]);
        c.roundRect((-b[3] / 2 - m) * Z, (-b[4] / 2 - m) * Z, (b[3] + m * 2) * Z, (b[4] + m * 2) * Z, 1.3 * Z);
      } else {
        c.arc(0, 0, (1.4 + l.h * 0.8) * Z, 0, 7);
        c.moveTo(-0.6 * Z, 0);
        c.lineTo(0.6 * Z, 0);
        c.moveTo(0, -0.6 * Z);
        c.lineTo(0, 0.6 * Z);
      }
      c.stroke();
      c.restore();
      continue;
    }
    const line = (w) => {
      c.lineWidth = w * Z;
      c.beginPath();
      l.p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0] * Z, q[1] * Z));
      if (l.p.length == 1) c.lineTo(l.p[0][0] * Z + 0.01, l.p[0][1] * Z);
      c.stroke();
    };
    const a = l.dim ? 0.18 : l.hot ? 0.62 : 0.42;
    if (l.ring) {
      c.fillStyle = `rgba(${l.col},.13)`;
      c.beginPath();
      l.p.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0] * Z, q[1] * Z));
      c.fill();
    }
    c.strokeStyle = `rgba(${l.col},${l.dim ? 0.3 : 1})`;
    line(l.h * 2 + 0.5);
    c.globalCompositeOperation = 'destination-out';
    c.strokeStyle = '#000';
    line(l.h * 2 - 0.1);
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = `rgba(${l.col},${a})`;
    line(l.h * 2);
    if (l.gap) {
      c.globalCompositeOperation = 'destination-out';
      let run = [];
      const cut = () => {
        if (run.length > 1) {
          c.strokeStyle = '#000';
          c.setLineDash([0.9 * Z, 0.9 * Z]);
          c.lineCap = 'butt';
          c.lineWidth = (l.h * 2 + 0.6) * Z;
          c.beginPath();
          run.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0] * Z, q[1] * Z));
          c.stroke();
          c.setLineDash([]);
          c.lineCap = 'round';
        }
        run = [];
      };
      for (let i = 0; i + 1 < l.p.length; i++) {
        const [a, b] = [l.p[i], l.p[i + 1]],
          n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.7));
        for (let m = 0; m < n; m++) {
          const q = [a[0] + ((b[0] - a[0]) * m) / n, a[1] + ((b[1] - a[1]) * m) / n];
          round.onRoad(q[0], q[1]) || (l.gap.kind == 'dozer' && round.noBlade(l.gap, q[0], q[1])) ? run.push(q) : cut();
        }
      }
      cut();
      c.globalCompositeOperation = 'source-over';
    }
    if (l.ends)
      for (const q of l.p.length > 1 ? [l.p[0], l.p[l.p.length - 1]] : []) {
        c.fillStyle = `rgba(${l.col},1)`;
        c.beginPath();
        c.arc(q[0] * Z, q[1] * Z, 0.75 * Z, 0, 7);
        c.fill();
      }
  }
  planT.needsUpdate = true;
}
// what the finger does depends on the chosen unit: draw a line, aim water or tap a place
const DRAW = () => {
  const v = verb();
  return !round.lit && (v == 'dig' || v == 'burn');
};
const clampQ = (g) => [Math.max(L.area[0], Math.min(L.area[2], g[0])), Math.max(L.area[1], Math.min(L.area[3], g[2]))];
let noT = 0;
const noDig = (q) => {
  if (time - noT < 1.2 && time >= noT) return;
  noT = time;
  pop(round.lit ? 'Too late to dig!' : 'No digging left', q[0], 3, q[1]);
  Snd.tone(200);
};
const SPRAY = () => {
  const u = U();
  return !!u && !u.cool && u.flow > 0 && !DRAW();
};
const HOLD_T = 0.24;
// a finger covers what it points at. S.aim says what to do about it; the player chooses in the settings
const AIMS = {
    above: ['Above my finger', 'The water lands just above your fingertip'],
    zoom: ['Zoom bubble', 'A close-up pops up next to your finger'],
    plain: ['Under my finger', 'The water lands right where you touch'],
  },
  aiming = () => (AIMS[S.aim] ? S.aim : 'above'),
  LIFT = 62,
  held = (f) => (f.touch && aiming() == 'above' && SPRAY() && (f.spray || f.moved || f.t >= HOLD_T) ? [f[0], f[1] - LIFT] : f);
// the spot your water lands on, and how wet the ground is there: 0 dry, 1 soaked all over
const landing = () => {
  const u = round.ground.find((o) => o.finger),
    a = u && (u.aim || (u.jobs && u.jobs[0] && u.jobs[0].aim));
  if (!a) return null;
  if (u.land && round.t - u.landT < 0.3) return u.land;
  const k = Math.min(1, round.handReach(u) / Math.max(0.1, Math.hypot(a[0] - u.x, a[2] - u.z))),
    x = u.x + (a[0] - u.x) * k,
    z = u.z + (a[2] - u.z) * k;
  return { x, y: k < 1 ? E.groundAt(x, z) : a[1], z, n: [0, 1, 0], i: -1 };
};
// what the water is aimed at: the exact spot on a wall, a roof or the ground under a point on the screen
function aimSpray(e) {
  rc.setFromCamera(new T3.Vector2((e[0] / cw) * 2 - 1, 1 - (e[1] / ch) * 2), cam);
  const o = rc.ray.origin,
    d = rc.ray.direction;
  let t = (14 - o.y) / d.y,
    a = null;
  for (let i = 0; i < 400; i++, t += 0.25) {
    const c = [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t];
    if (c[1] < -6) return null;
    const h = houseAt(round, ...c);
    if (h >= 0) {
      const s = a ? skin(round, h, a, c) : { x: c[0], y: c[1], z: c[2] };
      return [s.x, s.y, s.z, L.b[h][6]];
    }
    const off = c[0] < 0 || c[2] < 0 || c[0] > WX || c[2] > WZ;
    if (c[1] <= (off ? 0 : E.groundAt(c[0], c[2]))) return c;
    a = c;
  }
  return null;
}
// the circle: always right where the player points, always the same size. If the water cannot get there it turns pale,
// and a dot shows where the water really lands
let sight = null;
const COARSE = matchMedia('(pointer: coarse)').matches,
  disc = (a, b, c, o, order) => {
    const m = new T3.Mesh(
      new T3.RingGeometry(a, b, 72),
      new T3.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false, side: T3.DoubleSide }),
    );
    m.renderOrder = order;
    m.frustumCulled = false;
    return m;
  },
  mark = (...m) => {
    const g = new T3.Group();
    g.add(...m);
    g.visible = false;
    scene.add(g);
    return g;
  };
// what a new player should do next: { x, y, z, hold }, shown by the hand (and the circle, when it is about holding)
function coach() {
  if (mode != 'play' || !round.lit || finger) return null;
  if ((S.jets || 0) < 3) {
    const T = round.ground.filter((u) => u.flow && u.st == 'ok');
    for (let i = 0; i < L.b.length; i++) {
      if (!round.jets[i]) continue;
      T.sort((a, b) => Math.hypot(a.x - L.b[i][1], a.z - L.b[i][2]) - Math.hypot(b.x - L.b[i][1], b.z - L.b[i][2]));
      const j = T[0] && round.bigJet(T[0], i);
      if (j) return { x: j.x, y: j.y + round.jetLen(j) * 0.25, z: j.z, hold: 1, jet: 1, win: j.win };
    }
  }
  if (S.held > 1 || heldT > 1.5) return null;
  const t = round.targets.filter((t) => t.k == 1).sort((a, b) => a.hd - b.hd)[0];
  return t ? { x: t.x, y: t.y + 0.4, z: t.z, hold: 1 } : null;
}
function sightTick(dt) {
  if (!sight) {
    sight = mark(disc(0, 0.97, '#bfe6ff', 0.14, 11), disc(0.86, 1, '#0d2340', 0.7, 12), disc(0.89, 0.97, '#ffffff', 1, 13), disc(0, 0.09, '#0d2340', 0.7, 14), disc(0, 0.055, '#ffffff', 1, 15));
    sight.dot = mark(disc(0, 0.42, '#0d2340', 0.7, 14), disc(0, 0.3, '#6cc8ff', 1, 15));
  }
  const m1 = proj(30, 2, 48),
    m2 = proj(31, 2, 48),
    px = 1 / Math.max(1, m2[0] - m1[0]), // metres in one pixel: on a small screen the marks are drawn larger
    R = (round.ringR = Math.max(19 * px, round.me.spread + 0.6)),
    u = mode == 'play' && round.lit && finger && finger.spray && round.ground.find((o) => o.finger),
    a = u && (u.aim || (u.jobs && u.jobs[0] && u.jobs[0].aim)),
    c = !a && coach(),
    lay = (g, x, y, z, s) => {
      g.visible = true;
      g.quaternion.copy(cam.quaternion);
      g.position.set(x, y, z);
      g.scale.setScalar(s);
    };
  sight.visible = sight.dot.visible = false;
  const thin = smoke.material.uniforms.uThin,
    burns = round.jets.some((j) => j); // a house on fire must stay in sight
  thin.value += ((a ? 0.22 : burns ? 0.36 : 1) - thin.value) * Math.min(1, dt * 5);
  if (a) {
    const l = u.land && round.t - u.landT < 0.3 ? u.land : null,
      short = !u.cover && (!l || Math.hypot(l.x - a[0], l.y - a[1], l.z - a[2]) > 1.4),
      col = u.cover ? '#5fe08a' : '#ffffff';
    lay(sight, a[0], a[1], a[2], R);
    sight.children[2].material.color.set(col);
    sight.children[4].material.color.set(col);
    sight.children[2].material.opacity = short ? 0.45 : 1;
    if (short && l) lay(sight.dot, l.x, l.y + 0.1, l.z, Math.max(1, 9 * px));
  } else if (c && c.hold) {
    // showing how: the circle sits on the target, the hand holds below it
    lay(sight, c.x, c.y, c.z, R * (1 + 0.05 * Math.sin(time * 6)));
    sight.children[2].material.color.set('#ffffff');
    sight.children[2].material.opacity = 1;
  }
  // the flames that come out of a building: steam where the water goes in, and a tone that climbs as they get smaller
  if (mode == 'play')
    for (const J of round.jets)
      for (const j of J || []) {
        const on = j.cover > 0;
        // dark smoke pushes out hard just before the flames break through, and rolls off the top of big ones
        if (j.warn > 0 && Math.random() < dt * 26) puff(j.x + j.n[0] * 0.5, j.y + 0.2, j.z + j.n[2] * 0.5, 0.6, 2.1, 1.3, 0.75, [0.1, 0.09, 0.09], 0.8, 5);
        if (j.open && j.f > 0.3 && !on && Math.random() < dt * 9 * j.f) puff(j.x + j.n[0] * 0.8, j.y + round.jetLen(j) * 0.8, j.z, 0.9, 3.4, 2.2, 0.5, [0.12, 0.11, 0.11], 1.4, 3.5);
        if (j.open && !j.win && Math.random() < dt * 16 * j.f) chips3(j.x, j.y + 1.5, j.z, 1, [1, 0.62, 0.18], 7, 0.16);
        if (j.f > 0.08 && Math.random() < dt * (on ? 22 : 5))
          puff(j.x + j.n[0] * 0.7, j.y + 0.3, j.z + j.n[2] * 0.7, 0.5, 1.7, 1.1, on ? 0.55 : 0.4, on ? [0.92, 0.95, 0.98] : [0.2, 0.18, 0.17], on ? 0 : 1.1, 4);
        if (on && Math.random() < dt * 20) chips3(j.x + j.n[0] * 0.4, j.y, j.z + j.n[2] * 0.4, 1, [0.6, 0.85, 1], 4, 0.2);
        const step = 5 - Math.ceil(j.f * 5);
        if (on && step > (j.step ?? 9)) Snd.tone(330 + 70 * step);
        j.step = step;
      }
  // places about to catch fire: more and more smoke, a glow that grows, a red ring that fills. Water stops it
  sight.warm ??= Array.from({ length: 8 }, () => {
    const g = mark(disc(0, 1, '#ff4a10', 0.5, 6), disc(0, 0.5, '#ffc43a', 0.7, 7), disc(1.12, 1.5, '#0d2340', 0.55, 8), disc(1.18, 1.44, '#ff3b1f', 1, 9));
    g.children[3].rotation.z = Math.PI / 2;
    g.children[3].scale.x = -1;
    return g;
  });
  const W = mode == 'play' ? round.warm : [];
  sight.warm.forEach((g, i) => {
    const w = W[i];
    if (!w) return void (g.visible = false);
    const q = w.p,
      beat = calm ? 1 : 1 + 0.1 * q * Math.sin(time * (6 + 12 * q));
    lay(g, w.x, w.y + 0.5, w.z, Math.max(0.75, 9 * px));
    g.children[0].scale.setScalar((0.35 + 0.65 * q) * beat);
    g.children[1].scale.setScalar((0.2 + 0.8 * q) * beat);
    g.children[0].material.opacity = 0.25 + 0.5 * q;
    g.children[3].geometry.setDrawRange(0, Math.ceil(q * 72) * 6);
    if (Math.random() < dt * (3 + 9 * q)) puff(w.x, w.y + 0.6, w.z, 0.35 + 0.4 * q, 1.4 + q, 1.5, 0.25 + 0.35 * q, q < 0.35 ? [0.82, 0.82, 0.82] : [0.4, 0.37, 0.35], 0.6, 4);
    if (q > 0.45 && Math.random() < dt * 14 * q) chips3(w.x, w.y + 0.3, w.z, 1, [1, 0.6, 0.15], 3, 0.18);
  });
  if (W.length > warmN && !a) Snd.tone(300);
  warmN = W.length;
  if (W.length && !a) {
    if ((S.toldWarm || 0) < 4 && warmSaid < round.t) {
      warmSaid = round.t + 12;
      S.toldWarm = (S.toldWarm || 0) + 1;
      tell(W[0].edge ? 'More fire is coming up at the edge. Spray the smoke before it lights!' : 'It dried out and is getting hot again. Spray it!', 4);
    }
  }
  const P = round.popped;
  if (P) {
    round.popped = null;
    S.jets = Math.min(9, (S.jets || 0) + 1);
    pop('Got it!', P.x, P.y + 1.5, P.z, 1);
    for (let i = 0; i < 12; i++) puff(P.x + (Math.random() - 0.5) * 2, P.y, P.z + (Math.random() - 0.5) * 2, 1, 2.8, 1.5, 0.6, [0.92, 0.95, 0.98], 0.2, 5);
    chips3(P.x, P.y, P.z, 26, [0.55, 0.85, 1], 9, 0.26);
    Snd.hiss();
    Snd.tone(784);
    Snd.tone(1047, 0.09);
    if (S.jets < 4 && P.left) tell(P.left == 1 ? 'Got it! One more' : 'Got it! Now the next flames', 3);
    hintT = -3;
  }
  // say what to do, until the player has done it a few times
  if ((S.jets || 0) < 3 && burns && (hintT += dt) > 0.6) {
    const t = c && c.jet ? (c.win ? 'Hold here. Spray the flames shooting out of the window!' : 'Hold here. Spray the flames shooting out of the roof!') : a && !u.cover ? 'Aim at the big flames shooting out!' : a ? 'Keep going, they are getting smaller!' : '';
    if (t) {
      hintT = -1.2;
      tell(t, 2);
    }
  }
}
let hintT = 0,
  fizzT = 0,
  warmN = 0,
  warmSaid = 0,
  goWith = null;
function soaked(x, z, i) {
  if (i >= 0) return [Math.min(1, E.dbg(2, L.b[i][6]) * 1.3), round.state[i] ? 1 : 0]; // a building: how wet its walls are, and whether it burns
  const R = round.me.spread;
  let n = 0,
    w = 0,
    h = 0;
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      if (i * i + j * j > 10) continue;
      const X = Math.max(0, Math.min(59.9, x + (i * R) / 3)),
        Z = Math.max(0, Math.min(95.9, z + (j * R) / 3));
      n++;
      if (E.cellLit(X, Z)) h++;
      else w += E.cellFuel(X, Z) < 0.05 ? 1 : Math.min(1, E.cellWet(X, Z) / 1.05);
    }
  return [w / n, h / n];
}
let bubP = null,
  bubQ = 0;
function bubbleTick(dt) {
  const on = mode == 'play' && finger && finger.spray && finger.touch && aiming() == 'zoom',
    p = on && landing();
  if (p) {
    bubP = [p.x, p.y, p.z];
    BUB.r = Math.max(66, Math.min(112, Math.min(cw, ch) * 0.185));
    const r = BUB.r + 8,
      up = finger[1] - r - 58;
    let x = finger[0],
      y = up;
    // no room above: move to the side of the finger that has more space
    if (up - r < TOP) {
      y = TOP + r;
      const gap = finger[1] - y,
        need = Math.sqrt(Math.max(0, (r + 50) ** 2 - gap * gap));
      x += (finger[0] > cw / 2 ? -1 : 1) * need;
    }
    x = Math.max(r, Math.min(cw - r, x));
    const f = BUB.on > 0.05 ? Math.min(1, dt * 14) : 1;
    BUB.x += (x - BUB.x) * f;
    BUB.y += (y - BUB.y) * f;
    if ((bubQ -= dt) <= 0) {
      bubQ = 0.1;
      const [w, h] = soaked(p.x, p.z, p.i);
      BUB.wetTo = w;
      BUB.hot = h > 0 ? 1 : 0;
    }
    BUB.wet += ((BUB.wetTo || 0) - BUB.wet) * Math.min(1, dt * 8);
  } else BUB.wet = 0;
  BUB.on = Math.max(0, Math.min(1, BUB.on + (p ? dt : -dt * 1.4) / 0.16));
}
function bestHose(x, z) {
  const r = round,
    can = (o) => o.flow && o.st == 'ok' && !o.filling && !o.fillGo && !o.dry && o.water > o.cap * 0.04,
    far = (o) => Math.hypot(o.x - x, o.z - z) - r.handReach(o),
    u = U();
  if (u && !u.cool && can(u) && far(u) < 2) return u;
  let b = null,
    bs = 1e9;
  for (const o of r.ground) {
    if (!can(o)) continue;
    const s = Math.max(0, far(o)) * 3 - o.flow * 0.2 + (o == u ? -4 : 0);
    if (s < bs) (bs = s), (b = o);
  }
  return b;
}
// what holding the hose feels like: steam and a rising hiss while the fire under the finger goes down
let heldT = 0,
  puffT = 0,
  nearN = 0;
function hose(dt) {
  const u = round.ground.find((o) => o.finger && (o.wet || o.spray));
  if (!u || !round.lit) {
    nearN = 0;
    return false;
  }
  const a = u.aim || (u.jobs && u.jobs[0] && u.jobs[0].aim);
  if (!a) return false;
  heldT += dt;
  if (heldT > 1.5 && !(S.held > 2) && !hose.told) {
    hose.told = 1;
    S.held = (S.held || 0) + 1;
    tell('That is it! You hit much harder than they do alone', 4);
  }
  if ((puffT -= dt) < 0) {
    puffT = 0.16;
    const R = round.me.spread + 1.4;
    let n = 0;
    for (const t of round.targets) if (t.k == 1 && Math.hypot(t.x - a[0], t.z - a[2]) < R) n++;
    if (n) puff(a[0] + (Math.random() - 0.5) * R, a[1] + 0.6, a[2] + (Math.random() - 0.5) * R, 1.1, 2.6, 1.3, 0.5, [0.86, 0.89, 0.92], 0.4, 5);
    // the patch went out: say so
    if (nearN > 2 && n == 0) {
      for (let i = 0; i < 7; i++)
        puff(a[0] + (Math.random() - 0.5) * R * 2, a[1] + 0.5, a[2] + (Math.random() - 0.5) * R * 2, 1.4, 3, 1.8, 0.55, [0.92, 0.94, 0.96], 0.6, 5);
      pop(['Got it!', 'Splash!', 'Fire down!', 'Nice!'][(Math.random() * 4) | 0], a[0], a[1] + 4, a[2], 1);
      Snd.hiss();
      Snd.tone(587);
      Snd.tone(880, 0.08);
      nearN = 0;
    }
    nearN = Math.max(n, nearN * 0.97);
  }
  return true;
}
// bits of paper in all colours
function party(x, y, z, n) {
  if (calm) n /= 3;
  for (const c of [[1, 0.78, 0.15], [1, 0.32, 0.28], [0.3, 0.75, 1], [0.45, 0.88, 0.4], [1, 0.55, 0.85]]) chips3(x, y, z, Math.ceil(n / 5), c, 11, 0.34);
}
// the badge that counts the streak and fills up to turbo
let comboT = 0,
  comboK = '';
function combo(dt) {
  const q = round.run_,
    e = $('combo'),
    T = q.turbo > 0,
    on = mode == 'play' && (T || q.n > 1),
    k = on + '/' + q.n + '/' + T;
  comboT = Math.max(0, comboT - dt);
  if (k != comboK) {
    comboK = k;
    e.hidden = !on;
    e.classList.toggle('turbo', T);
    e.querySelector('b').textContent = T ? 'TURBO' : '×' + q.n;
    document.body.classList.toggle('turbo', T && mode == 'play');
  }
  if (!on) return;
  e.querySelector('u').style.width = (T ? q.turbo / TURBO.sec : q.fill / TURBO.need) * 100 + '%';
  e.style.transform = `scale(${1 + comboT})`;
  if (T && Math.random() < dt * 40) {
    const u = round.ground.find((o) => o.finger && o.land && (o.wet || o.spray));
    if (u) chips3(u.land.x, u.land.y + 0.6, u.land.z, 1, [[1, 0.85, 0.3], [0.5, 0.9, 1], [1, 0.6, 0.9]][(Math.random() * 3) | 0], 7, 0.24);
  }
}
function doBlast() {
  if (!round || mode != 'play' || !round.lit) return;
  const M = round.me;
  if (!M.kg || M.wait > 0) return Snd.tone(180);
  const h = round.ground.find((o) => o.finger),
    a = h && (h.aim || (h.jobs && h.jobs[0] && h.jobs[0].aim)),
    w = a ? { x: a[0], y: a[1], z: a[2] } : round.worst();
  if (!w || !round.blast(w.x, w.y, w.z)) return Snd.tone(180);
  pop('SPLASH!', w.x, (w.y || 0) + 5, w.z, 1);
  shake = calm ? 0 : 0.3;
  Snd.hiss();
  Snd.play('t', 0.6, 0.9);
  for (let i = 0; i < 16; i++)
    puff(w.x + (Math.random() - 0.5) * M.size * 2, w.y + 0.5, w.z + (Math.random() - 0.5) * M.size * 2, 2, 4, 2, 0.5, [0.9, 0.94, 0.98], 0.8, 5);
}
function use(dt) {
  const r = round;
  if (!finger) return;
  let v = verb(),
    u = U();
  finger.t = (finger.t || 0) + dt;
  // the first moment of a hold: if the chosen unit cannot help there (a helicopter, an empty tank, too far), the best hose takes over
  if (r.lit && !finger.spray && !finger.moved && !adj && !group && finger.t >= HOLD_T) {
    const g = aimSpray(held(finger)),
      h = g && bestHose(g[0], g[2]);
    if (h && h != u) {
      pick(h.id);
      v = verb();
      u = h;
    }
  }
  if (!adj && !DRAW() && !u.cool && !finger.moved && finger.t < HOLD_T) return; // a short tap gives an assignment; only holding or dragging takes over the hose
  const g = !adj && SPRAY() ? aimSpray(held(finger)) : aimAt(finger, DRAW() || !!adj);
  if (!g) return;
  let q = clampQ(g);
  if (adj) {
    reshape(q);
    return;
  }
  if (SPRAY()) {
    begin();
    for (const id of sel()) if (r.hold(id, q[0], g[1] + (g[3] !== undefined ? 0 : 0.3), q[1])) finger.spray = true;
    return;
  }
  if (DRAW()) {
    const s = r.safeDig(q);
    if (s !== q && !(time - noT < 1.6 && time >= noT)) {
      noT = time;
      pop('Too close to the fire!', q[0], 3, q[1]);
      Snd.tone(220);
    }
    q = r.outside(s, u.kind == 'dozer' ? 2.2 : 1.3);
  } else if (!u.cool) return;
  const l = path[path.length - 1];
  if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.8) {
    path.push(q);
    if (job) job.p.push([...q]);
    else if (DRAW() && finger.moved && far(path) > 2.6) {
      begin();
      job = round.order(
        unit,
        v == 'burn' ? 'burn' : 'dig',
        path.map((q) => [...q]),
      );
      if (!job) noDig(q);
      else {
        job.open = true;
        S['used_' + v] = 1;
      }
    }
  }
}
function drawMarks() {
  const M = new T3.Matrix4();
  let n = 0;
  const col = new T3.Color(),
    put = (x, z, s, c) => {
      if (n < 400) {
        M.makeScale(s, 1, s);
        M.setPosition(x, E.groundAt(x, Math.min(95, z)) + 0.45, z);
        marks.setMatrixAt(n, M);
        marks.setColorAt(n++, col.set(c));
      }
    };
  const along = (p, s, c) => {
    let left = 0;
    for (let i = 0; i + 1 < p.length; i++) {
      const [a, b] = p[i],
        [x, z] = p[i + 1],
        l = Math.hypot(x - a, z - b);
      while (left < l) {
        put(a + ((x - a) * left) / l, b + ((z - b) * left) / l, s, c);
        left += 1.4;
      }
      left -= l;
    }
  };
  if (round && mode != 'done')
    for (const u of round.ground) if (u.way && u.way.length && (u.id == unit || u.kind == 'truck')) along([[u.x, u.z], ...u.way], 0.3, hue(u));
  if (mode == 'ready' && demoP.length > 2) along(demoP, 0.6, '#ffffff');
  if (round && round.lit && mode != 'done') {
    for (const h of spots) {
      if (Math.random() < 0.05 * h[4] * h[4]) puff(h[0], h[1] + 1.6, h[2] - 0.6, 0.3 + 0.2 * h[4], 1, 1.8, 0.3 * h[4], [0.6, 0.58, 0.56], 0.3, 3.6);
    }
  }
  marks.count = n;
  marks.instanceMatrix.needsUpdate = true;
  if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
}
function react(ev) {
  const DRAW0 = !!job;
  for (const e of ev) {
    const b = e.i !== undefined ? L.b[e.i] : 0,
      y = b ? E.groundAt(b[1], b[2]) + 7 : 0;
    if (e.k == 'lit') {
      pop(b.boat ? 'Boat on fire!' : 'House on fire!', b[1], y, b[2], 1);
      Snd.tone(520);
      Snd.tone(390, 0.16);
    } else if (e.k == 'out') {
      pop('SAVED!', b[1], y, b[2], 1);
      party(b[1], y - 2, b[2], 40);
      [523, 659, 784, 1046].forEach((f, i) => Snd.tone(f, i * 0.08));
    } else if (e.k == 'knock') {
      // the notes climb with the streak
      const N = [0, 2, 4, 7, 9];
      Snd.tone(392 * 2 ** ((N[(e.n - 1) % 5] + 12 * Math.min(2, ((e.n - 1) / 5) | 0)) / 12));
      chips3(e.x, e.y, e.z, 7, [0.7, 0.92, 1], 6, 0.2);
      if (e.n % 5 == 0) {
        pop('×' + e.n + ' ' + ['Nice!', 'Super!', 'Wow!', 'Amazing!', 'Unstoppable!'][Math.min(4, e.n / 5 - 1)], e.x, e.y + 4, e.z, 1);
        party(e.x, e.y + 1, e.z, 14);
      }
      comboT = 0.3;
      navigator.vibrate?.(12);
    } else if (e.k == 'turbo') {
      pop('TURBO!', e.x, e.y + 5, e.z, 1);
      party(e.x, e.y + 1, e.z, 30);
      [392, 523, 659, 784, 1046, 1318].forEach((f, i) => Snd.tone(f, i * 0.05));
      Snd.hiss();
      if (!S.toldTurbo) (S.toldTurbo = 1), tell('TURBO! Extra strong water for a few seconds. Keep putting out flames to get it again', 5);
    } else if (e.k == 'gasoff') {
      const v = e.v;
      pop('Gas is off!', v.x, E.groundAt(v.x, v.z) + 5, v.z, 1);
      party(v.x, E.groundAt(v.x, v.z) + 2, v.z, 16);
      [660, 520, 390].forEach((f, i) => Snd.tone(f, i * 0.08));
      Snd.hiss();
      tell('The gas is off. Now put it out!', 4);
    } else if (e.k == 'lost') {
      pop(b.boat ? 'It sank!' : e.own ? 'Burned down' : 'Lost', b[1], y, b[2]);
      shake = calm ? 0 : 0.25;
    } else if (e.k == 'burst') {
      // the window breaks, or the roof burns through
      const j = e.j;
      chips3(j.x + j.n[0] * 0.5, j.y + 0.5, j.z + j.n[2] * 0.5, 16, j.win ? [0.8, 0.92, 1] : [0.35, 0.2, 0.12], 8, 0.22);
      chips3(j.x + j.n[0] * 0.5, j.y + 0.5, j.z + j.n[2] * 0.5, 14, [1, 0.6, 0.15], 8, 0.2);
      for (let i = 0; i < 6; i++) puff(j.x + j.n[0], j.y + 0.8 + Math.random(), j.z + j.n[2], 1, 3, 1.6, 0.6, [0.14, 0.12, 0.12], 1, 4);
      Snd.tone(j.win ? 1320 : 150);
      Snd.tone(j.win ? 1760 : 110, 0.05);
      Snd.hiss();
    } else if (e.k == 'wind') {
      pop('Wind shift!', 30, 8, 30, 1);
      $('wind').classList.add('now');
      setTimeout(() => $('wind').classList.remove('now'), 3000);
      Snd.tone(300);
      Snd.tone(450, 0.12);
    } else if (e.k == 'go') {
      const f = L.folk.reduce((a, f) => a + f.n, 0);
      tell(round.valves.length ? 'Blue flames are gas! Tap the red wheel to shut it off' : L.water && (S.toldBoat || 0) < 2 ? ((S.toldBoat = (S.toldBoat || 0) + 1), 'Try the fireboat! It never runs out of water') : f ? `${f} ${f > 1 ? 'people' : 'person'} inside! One of the crew is running in. You spray!` : 'Put it out before it spreads', 5);
    } else if (e.k == 'seen') {
      const P = L.front,
        p = P[0] || L.fires[0];
      pop('Smoke!', p[0], 6, p[1], 1);
      Snd.tone(494);
      Snd.tone(370, 0.14);
      tell(e.o ? 'The wind has turned. It is coming from there!' : 'There is the smoke. It is coming from there!', 4);
    } else if (e.k == 'hotway') {
      pop('Too hot to get closer', e.u.x, 5, e.u.z);
    } else if (e.k == 'smoke') {
      pop('Smoke here too!', b[1], y, b[2], 1);
      Snd.tone(494);
      Snd.tone(370, 0.14);
      Snd.tone(494, 0.28);
      tell(b.boat ? 'Another boat is about to burn. Send somebody!' : 'Another building is about to burn. Send somebody!', 5);
    } else if (e.k == 'cry') {
      const q = round.door(e.f);
      pop('Help!', q[0], 6, q[1], 1);
      Snd.tone(700);
      Snd.tone(560, 0.13);
    } else if (e.k == 'folkhurt') {
      const q = round.door(e.f);
      pop('Hurt!', q[0], 5, q[1]);
      tell('The medics took them to hospital', 4);
      Snd.tone(220);
    } else if (e.k == 'folkout') {
      const q = round.door(e.f);
      pop(e.f.n > 1 ? e.f.n + ' people out!' : 'Got them!', q[0], 6, q[1], 1);
      Snd.tone(523);
      Snd.tone(784, 0.1);
      Snd.tone(1046, 0.2);
    } else if (e.k == 'drop') Snd.hiss();
    else if (e.k == 'shield') {
      pop('Protected!', b[1], y, b[2], 1);
      Snd.tone(660);
      Snd.tone(990, 0.09);
    } else if (e.k == 'fire') {
      const f = L.fires[0];
      pop('Here it comes!', f[0], 5, f[1], 1);
      Snd.tone(330);
      Snd.tone(247, 0.14);
      if (DRAW0 || adj) {
        if (adj) letGo();
        if (job) job.open = false;
        job = null;
        finger = null;
        path = [];
      }
      makeTools();
      chipKey = '';
      const keep = toolList().includes(unit) ? unit : (round.ground.find((u) => u.flow) || round.units[0]).id;
      pick(keep);
      tell((round.readyN ? `Ready! +$${round.ready}. ` : 'Here it comes! ') + (S.held > 2 ? 'HOLD on the fire!' : COARSE && aiming() == 'above' ? 'HOLD just below the fire. Water lands in the circle!' : 'HOLD on the fire!'), S.held > 2 ? 5 : 9);
    } else if (e.k == 'spot') {
      pop('Ember!', e.x, 4, e.z);
      Snd.tone(494);
      Snd.tone(370, 0.14);
      if ((S.toldSpot || 0) < 2) {
        S.toldSpot = (S.toldSpot || 0) + 1;
        tell('An ember is landing. Wet it before it catches', 5);
      }
    } else if (e.k == 'fizzle') {
      // several at the edge at once: say it once
      if (!e.brew || fizzT < time) pop('Fizzled out!', e.x, 4, e.z, 1);
      if (e.brew) fizzT = time + 1.5;
    }
    else if (e.k == 'wave') {
      pop(e.side < 0 ? 'Fire from the left!' : 'Fire from the right!', e.x, 5, e.z, 1);
      Snd.tone(440);
      Snd.tone(330, 0.15);
      Snd.tone(440, 0.3);
      tell(`The wind is turning. A new front comes from the ${e.side < 0 ? 'left' : 'right'}!`, 6);
    } else if (e.k == 'surge') {
      if ((S.toldSurge || 0) < 2) {
        S.toldSurge = (S.toldSurge || 0) + 1;
        tell('More fire is coming up at the edge. Spray the smoke before it lights!', 4);
      }
    } else if (e.k == 'landed') {
      pop('Landed!', e.u.x, 5, e.u.z);
      Snd.tone(420);
    } else if (e.k == 'fill') {
      pop('Filling up', e.u.x, 6, e.u.z);
    } else if (e.k == 'nopost' || e.k == 'auto') {
    } else if (e.k == 'nodig') {
      if (finger) noDig([(finger.q || [30, 48])[0], (finger.q || [30, 48])[1]]);
    } else if (e.k == 'crewdry') {
      if ((S.toldFill || 0) < 3) {
        S.toldFill = (S.toldFill || 0) + 1;
        tell('The crew went to fill up. They come straight back', 4);
      } else pop('Filling up', e.u.x, 5, e.u.z);
    } else if (e.k == 'boxed') {
      pop('Everyone is safe!', 30, 8, 48, 1);
      Snd.tone(523);
      Snd.tone(659, 0.1);
      Snd.tone(784, 0.2);
      if ((S.toldBox || 0) < 3) {
        S.toldBox = (S.toldBox || 0) + 1;
        if (S.held > 1) tell('Everyone is safe! Put it out fast for the bonus', 5);
      }
    } else if (e.k == 'leak') {
      pop('It got out!', 30, 8, 48, 1);
      Snd.tone(392);
      Snd.tone(294, 0.14);
    } else if (e.k == 'dry') {
      pop('Tank empty!', e.u.x, 6, e.u.z, 1);
      Snd.tone(200);
    } else if (e.k == 'end') finish();
    else if (e.k == 'back') pop('Too hot!', e.u.x, 5, e.u.z);
    else if (e.k == 'blade') {
      if ((S.toldBlade || 0) < 2) {
        S.toldBlade = (S.toldBlade || 0) + 1;
        tell('The blade cannot cut pine trees without chainsaws', 5);
      }
    } else if (e.k == 'broke') {
      pop('Overheated!', e.u.x, 6, e.u.z, 1);
      tell(e.u.name + ' has to cool down. Keep it out of the flames', 5);
      Snd.tone(220);
    } else if (e.k == 'fixed') pop('Running again', e.u.x, 6, e.u.z);
    else if (e.u) {
      const u = e.u,
        w = u.kind == 'dozer',
        x = u.x,
        z = u.z;
      if (e.k == 'hot') {
        pop('Too hot! Run!', x, 5, z, 1);
        Snd.tone(620);
        Snd.tone(620, 0.18);
        if (!finger) pick(u.id);
      } else if (e.k == 'trapped') {
        pop(w ? 'Dozer is overheating!' : 'Crew trapped!', x, 5, z, 1);
        shake = calm ? 0 : 0.15;
        Snd.tone(440);
        Snd.tone(330, 0.15);
        Snd.tone(247, 0.3);
        tell(
          w
            ? 'The bulldozer has to cool down'
            : round.trucks.length
              ? 'Crew under shelters! Send a truck to them'
              : 'Crew under shelters. Let the fire pass',
          6,
        );
      } else if (e.k == 'safe') {
        bannerT = 0;
        pop(w ? 'Back to work!' : 'Crew rescued!', x, 5, z, 1);
        Snd.tone(523);
        Snd.tone(784, 0.1);
        Snd.tone(1046, 0.2);
      } else if (e.k == 'hurt') {
        pop('Crew hurt', x, 5, z, 1);
        tell('Medics have them. A fresh crew is coming', 6);
        Snd.tone(200);
      } else if (e.k == 'newcrew') tell('A fresh crew is here', 4);
    } else if (e.k == 'timber') {
      Snd.play(0, 0.7, 0.7);
    }
  }
}
let phaseKey = '';
function phase() {
  const r = round,
    p = $('phase'),
    b = p.firstChild,
    e = $('early'),
    M = $('meter');
  M.hidden = !r.lit;
  if (!M.hidden) {
    const q = E.fireInfo(3),
      k = fireNow;
    fireNow += (q - fireNow) * 0.03;
    firePeak = Math.max(firePeak, fireNow, 4000);
    fireDir += (Math.sign(fireNow - k) * (Math.abs(fireNow - k) > firePeak * 0.0004 ? 1 : 0) - fireDir) * 0.02;
    const g = fireDir > 0.35 ? 'up' : fireDir < -0.35 ? 'down' : '';
    if (M.className != g) M.className = g;
    M.querySelector('u').style.transform = `scaleX(${Math.min(1, Math.sqrt(fireNow / firePeak))})`;
    const t = r.bonusOn && r.bonus > 0 ? '$' + Math.ceil(r.bonus / 5) * 5 : '';
    if (M.lastChild.textContent != t) M.lastChild.textContent = t;
  }
  p.hidden = r.lit;
  if (p.hidden) e.hidden = true;
  else {
    const t = r.prep0 ? (r.seen || r.guess() < 4 ? 'Any moment!' : `Fire ~${Math.ceil(r.guess() / 5) * 5} s`) : 'It is burning!',
      btn = mode == 'play' && !r.seen && r.guess() >= 4 ? `Go +$${Math.floor(r.guess())}` : '',
      key = t + btn;
    b.firstChild.style.transform = `scaleX(${r.prep0 ? 1 - Math.min(1, r.guess() / r.prep0) : 0})`;
    if (key != phaseKey) {
      phaseKey = key;
      b.lastChild.textContent = t;
      e.hidden = !btn;
      e.textContent = btn;
    }
  }
  // with nothing to announce, the line says what the chosen unit is doing
  const u = U();
  if (mode == 'play' && bannerT <= 0 && u) {
    const t = group && u.kind == 'crew' ? 'All crews follow your next order' : `${u.name}: ${status(u)}`;
    if ($('tell').textContent != t) $('tell').textContent = t;
  }
}
let folkEl = [],
  hudN = 0;
// the wheel that shuts off a gas pipe
function valveModel() {
  const g = new T3.Group();
  cyl(g, 0.16, 0.2, 1.3, 0, 0.65, 0, '#e8b024', 8);
  g.wheel = new T3.Group();
  g.wheel.position.set(0, 1.45, 0.1);
  g.wheel.rotation.x = -0.6;
  const m = new T3.Mesh(new T3.TorusGeometry(0.62, 0.13, 6, 18), new T3.MeshLambertMaterial({ color: '#d8301f' }));
  g.wheel.add(m);
  for (let i = 0; i < 3; i++) cyl(g.wheel, 0.07, 0.07, 1.2, 0, 0, 0, '#d8301f', 6).rotation.z = (i * Math.PI) / 3;
  g.add(g.wheel);
  g.scale.setScalar(1.35);
  return g;
}
function makeFolk() {
  const used = [];
  for (const o of L.opts) {
    let b = o.front[0] || o.fires[0],
      bs = -1e9;
    for (const p of o.front) {
      let d = 16;
      for (const q of used) d = Math.min(d, Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.6));
      const s = d * 2 - Math.hypot(p[0] - o.fires[0][0], p[1] - o.fires[0][1]) * 0.5;
      if (s > bs) (bs = s), (b = p);
    }
    o.tag = b;
    used.push(b);
  }
  $('folk').innerHTML =
    round.folk.map((f) => `<div class="p">${PERSON}${f.n > 1 ? `<b>${f.n}</b>` : ''}</div>`).join('') +
    L.opts.map((o) => `<div class="odd">${Math.round(o.p * 20) * 5}%</div>`).join('') +
    L.b.map(() => '<div class="hb" hidden><i>' + home_() + '<s><u></u></s></i><i class="f">' + FLAME + '<s><u></u></s></i></div>').join('');
  for (const v of round.valves) $('folk').insertAdjacentHTML('beforeend', `<div class="p wheel">${WHEEL}</div>`);
  folkEl = [...$('folk').children];
  for (const v of round.valves) {
    v.g = valveModel();
    v.g.position.set(v.x, E.groundAt(v.x, v.z), v.z);
    scene.add(v.g);
    unitG.push(v.g);
  }
  for (const f of round.folk)
    if (f.home === undefined) {
      f.g = fireman('#2f7fe0', '#ffd23a');
      f.g.scale.setScalar(1.5);
      scene.add(f.g);
      unitG.push(f.g);
    }
}
function folkHud() {
  round.valves.forEach((v, i) => {
    const e = folkEl[round.folk.length + L.opts.length + L.b.length + i],
      on = v.st == 'in' && mode != 'done';
    e.hidden = !on;
    if (v.by) v.g.wheel.rotation.z -= 0.12;
    if (!on) return;
    const [x, y] = proj(v.x, E.groundAt(v.x, v.z) + 3.4, v.z);
    v.sx = Math.max(24, Math.min(cw - 24, x));
    v.sy = y;
    e.style.transform = `translate(${v.sx - 24}px,${v.sy - 24}px)`;
    e.style.setProperty('--f', Math.round(v.p * 360) + 'deg');
    e.style.setProperty('--h', '#3fa7ff');
    e.classList.toggle('ask', !v.called);
  });
  L.opts.forEach((o, i) => {
    const e = folkEl[round.folk.length + i],
      on = !round.lit && !round.seen && o.front.length;
    if (!on) {
      if (!e.hidden) e.hidden = true;
      return;
    }
    const p = o.tag,
      [x, y] = proj(p[0], E.groundAt(p[0], p[1]) + 0.5, p[1]);
    e.style.transform = `translate(${Math.max(4, Math.min(cw - 52, x - 24))}px,${Math.max(TOP, y - 15)}px)`;
  });
  L.b.forEach((b, i) => {
    const e = folkEl[round.folk.length + L.opts.length + i],
      on = mode != 'done' && (round.state[i] == 1 || round.state[i] == 2);
    if (!on) {
      if (!e.hidden) e.hidden = true;
      return;
    }
    e.hidden = false;
    // above the roof, where the player's hand never is
    const [x, y] = proj(b[1], E.groundAt(b[1], b[2]) + roofAt(b, 0, 0), b[2]),
      big = cw > 700 ? 1.5 : 1,
      up = (round.folk.some((f) => f.st == 'in' && f.home == i) ? 76 : round.jets[i] ? 84 : 52) * big, // clear of the flames on the roof
      [f, h] = round.vital(i),
      u = e.querySelectorAll('u');
    e.style.transform = `translate(${Math.max(4, Math.min(cw - 72 * big, x - 34 * big))}px,${Math.max(TOP + 4, y - up)}px) scale(${big})`;
    u[0].style.transform = `scaleX(${h})`;
    u[0].style.background = h > 0.6 ? '#5fc14a' : h > 0.3 ? '#ffb81c' : '#ff3b1f';
    const o = (e.f = (e.f ?? f) + (f - (e.f ?? f)) * 0.08);
    u[1].style.transform = `scaleX(${o})`;
  });
  round.folk.forEach((f, i) => {
    const e = folkEl[i],
      on = f.st == 'in' && mode != 'done';
    e.hidden = !on;
    if (f.g) {
      f.g.visible = f.st == 'in';
      if (on) {
        f.g.position.set(f.x, E.groundAt(f.x, f.z) + Math.abs(Math.sin(time * 5 + i)) * 0.35, f.z);
        f.g.arm.rotation.x = 2.2 + Math.sin(time * 9) * 0.5;
      }
    }
    if (!on) return;
    const b = f.home === undefined ? null : L.b[f.home],
      [x, y] = b ? proj(b[1], E.groundAt(b[1], b[2]) + [4, 6, 4.5, 10, 4.5, 3][b[0]], b[2]) : proj(f.x, E.groundAt(f.x, f.z) + 3.6, f.z);
    e.style.transform = `translate(${x - 19}px,${y - 19}px)`;
    f.sx = x;
    f.sy = y;
    const k = f.p > 0 ? f.p : f.air;
    e.style.setProperty('--f', Math.round(k * 360) + 'deg');
    e.style.setProperty('--h', f.p > 0 ? '#3fa7ff' : f.air > 0.6 ? '#5fc14a' : f.air > 0.3 ? '#ffb81c' : '#ff3b1f');
    e.classList.toggle('cry', f.air < 0.45 && !(f.p > 0));
  });
}
function hud() {
  phase();
  folkHud();
  const out = round.folk.reduce((a, f) => a + (f.st == 'out' ? f.n : 0), 0),
    all = round.folk.reduce((a, f) => a + f.n, 0),
    s =
      round.state.join('') +
      round.safe.map((q) => +q).join('') +
      round.shift.length +
      round.C.wind[2] +
      out +
      '/' +
      round.boom +
      (round.smoke ? round.smoke.i : '');
  if (s != lastHud) {
    lastHud = s;
    const own = round.L.b.map((b, i) => i).filter((i) => round.L.b[i].own);
    $('homes').innerHTML =
      round.counted
        .map((i) => {
          const q = round.state[i];
          return q == 0 && round.safe[i] ? SAFE : home_().replace('<svg', '<svg class="s' + q + (round.smoke && round.smoke.i == i ? ' s1' : '') + '"');
        })
        .join('') +
      own.map((i, k) => BLAZE.replace('<svg', `<svg class="own${k ? '' : ' first'} o${round.state[i]}"`)).join('') +
      (all ? `<span class="n">${PERSON}${out}/${all}</span>` : '') +
      (round.tanks0 > 2 ? `<span class="n t">${TANK}${round.tanks0 - round.boom}</span>` : '');
    const W = round.C.wind;
    L.wind = W;
    $('wind').querySelector('svg').style.transform = `rotate(${(-Math.atan2(W[0], W[1]) * 180) / Math.PI}deg)`;
    $('wind').querySelector('span').textContent = Math.round(W[2] * 3.6) + ' km/h';
  }
  if ((hudN = (hudN || 0) + 1) % 12 == 0) {
    const U = W_.value.y,
      e = $('wind');
    e.querySelector('span').textContent = Math.round(U * 3.6) + ' km/h';
    e.classList.toggle('gust', G_.value.x > 1.05);
  }
  for (const b of btns()) {
    const u = round[b.dataset.t];
    let f = 0,
      wait = false,
      sos = false,
      digs = false;
    if (u.cool) {
      f = 1 - u.wait / u.cool;
      wait = u.wait > 0 || !!u.run;
    } else {
      digs = !round.lit && !!u.dig0;
      f = digs ? round.digLeft(u.id) / u.dig0 : u.cap ? u.water / u.cap : 0;
      wait = u.st == 'lost' || u.st == 'down';
      sos = u.st == 'shelter' || (u.heat || u.hot || 0) > 0.6;
    }
    b.classList.toggle('digs', digs);
    b.classList.toggle('low', round.lit && !u.cool && f < 0.12);
    b.classList.toggle('idle', round.lit && !u.cool && !u.post && !u.mark && !u.tender && u.st == 'ok');
    b.firstChild.style.transform = `scaleY(${Math.max(0, Math.min(1, f))})`;
    b.classList.toggle('wait', wait);
    b.classList.toggle('sos', sos);
    if (b.lastChild.tagName == 'EM') {
      const t = status(u);
      if (b.lastChild.textContent != t) b.lastChild.textContent = t;
    }
  }
  const B = $('blast');
  if (!B.hidden) {
    const M = round.me,
      w = !round.lit || M.wait > 0,
      t = M.wait > 0 ? Math.ceil(M.wait) + '' : 'Blast!';
    B.classList.toggle('wait', w);
    B.firstChild.style.transform = `scaleY(${1 - M.wait / M.cool})`;
    if (B.lastChild.textContent != t) B.lastChild.textContent = t;
  }
  chips();
}
// the moment the last flame is out: paper in the air over everything that was saved
function hurray() {
  const e = document.createElement('b');
  e.className = 'stamp';
  e.textContent = 'FIRE OUT!';
  $('pops').append(e);
  setTimeout(() => e.remove(), 1900);
  let k = 0;
  L.b.forEach((b, i) => {
    if (round.state[i] == 3) return;
    setTimeout(() => mode == 'done' && (party(b[1], E.groundAt(b[1], b[2]) + 5, b[2], 30), Snd.tone(523 * 2 ** ([0, 4, 7, 12, 16, 19, 24, 28][k++ % 8] / 12))), 120 + i * 130);
  });
}
// ---------- progress: stars open chapters, chapters open units ----------
const total = () => Object.values(S.stars).reduce((a, m) => a + (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1), 0),
  chOpen = (c) => total() >= CHAPTERS[c - 1].stars || (S.skip || 1) >= c,
  chNow = () => {
    let c = 1;
    while (c < 5 && chOpen(c + 1)) c++;
    return c;
  };
const callOpen = (C) => chOpen(C.ch) && (C.id % 5 == 0 || (S.stars[C.id - 1] & 1) == 1 || (S.skip || 1) > C.ch),
  nextCall = () => LEVELS.find((C) => callOpen(C) && !(S.stars[C.id] & 1)) || LEVELS.find((C) => callOpen(C) && S.stars[C.id] != 7);
// gold helmets, and today's call
const goldN = () => Object.keys(S.gold || {}).length,
  goldOpen = (C) => S.stars[C.id] == 7,
  nextGold = () => {
    const C = LEVELS.find((C) => goldOpen(C) && !(S.gold || {})[C.id]);
    return C && goldCall(C);
  },
  clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`,
  // what the player did today; a new day starts empty
  todays = (day = dayNo()) => (S.daily && S.daily.day == day ? S.daily : (S.daily = { day, stars: 0, t: 0, tries: 0 }));
const shiftOpen = () => chOpen(3),
  nightCall = () => {
    if (!S.shift) S.shift = { k: 0, seed: (Math.random() * 9999) | 0 };
    return shiftCall(S.shift.k, S.shift.seed);
  };
let after = null;
function finish() {
  mode = 'done';
  if (round.won) hurray();
  finger = null;
  job = null;
  adj = null;
  for (const u of round.ground) u.finger = false;
  const r = round,
    C = r.C,
    night = !!C.shiftNo,
    old = night || C.extra ? 0 : S.stars[C.id] || 0,
    bits = r.goals.reduce((a, g, i) => a + (g ? 1 << i : 0), 0),
    fresh_ = bits & ~old,
    nb = (fresh_ & 1) + ((fresh_ >> 1) & 1) + ((fresh_ >> 2) & 1),
    again = old & 1,
    ch0 = chNow();
  // a small diary, only on this device: on how many days it was played, how many calls, how long
  const G = (S.log ??= { days: 0, last: -1, calls: 0, sec: 0 });
  if (G.last != dayNo()) G.days++, (G.last = dayNo());
  G.calls++;
  G.sec += Math.round(r.ft);
  let first = false,
    faster = false;
  const helmet0 = C.extra == 3 && !(S.gold || {})[C.of];
  let pay_ = again ? Math.round(r.pay / 10) * 5 : r.pay,
    star$ = night || C.extra ? 0 : nb * (20 + 6 * C.ch);
  if (night) {
    if (r.won) {
      S.shift.k++;
      S.shiftBest = Math.max(S.shiftBest || 0, S.shift.k);
    } else S.shift = null;
  } else if (C.extra == 3) {
    if (r.won) (S.gold ??= {})[C.of] = 1;
  } else if (C.extra == 4) {
    const D = todays(C.day);
    first = r.won && !D.stars;
    if (first) S.dailies = (S.dailies || 0) + 1;
    if (r.won) {
      faster = D.t && r.outAt < D.t;
      if (!D.t || r.outAt < D.t) D.t = r.outAt;
      D.stars = Math.max(D.stars || 0, r.stars);
    }
    D.tries = (D.tries || 0) + 1;
  } else if (C.extra) {
    if (r.won) S.jobs[C.extra] = undefined; // a new one takes its place
    if (r.won && C.extra > 1) S.hard = (S.hard || 0) + 1;
  } else S.stars[C.id] = old | bits;
  // a little for the best streak, and the badges of this place
  const best = r.won ? r.run_.best : 0,
    bestPay = best > 4 ? Math.min(40, best) : 0,
    record = best > (S.streak || 0) && best > 4,
    at_ = placeOf(C),
    b0 = badgeOf((S.won ??= {})[at_] || 0);
  if (record) S.streak = best;
  if (r.won) S.won[at_] = (S.won[at_] || 0) + 1;
  const b1 = badgeOf(S.won[at_] || 0),
    badge = b1 > b0 ? BADGE_PAY[b0] : 0;
  // the first win of the day, and a new helmet
  const daily$ = first ? 60 + 20 * chNow() : 0,
    helmet$ = helmet0 && r.won ? 60 + 12 * LEVELS[C.of].ch : 0;
  if (C.extra == 4 && r.won && !first) pay_ = 0; // only the first time pays, the others are for the clock
  star$ += bestPay + badge + daily$ + helmet$;
  S.money += pay_ + star$;
  const xp0 = S.xp;
  S.xp += callXp(r.won, r.stars, C.extra);
  const up_ = rankOf(S.xp) > rankOf(xp0) ? RANKS[rankOf(S.xp) - 1] : null;
  save();
  const opened = chNow() > ch0 ? CHAPTERS[chNow() - 1].name : '';
  after = C.extra == 4 && r.won ? 'board' : night ? (r.won ? nightCall() : null) : !r.won ? C : boardOpen() ? 'board' : nextCall();
  setTimeout(() => {
    if (mode != 'done') return;
    $('ct').textContent = !r.won
      ? night
        ? 'The shift is over'
        : 'Not this time'
      : bits == 7
        ? 'Perfect call!'
        : r.saved == r.counted.length
          ? 'Everyone is safe!'
          : 'Fire is out';
    $('goals').innerHTML = r.goals.map((g, i) => `<li class="${g ? '' : 'no'}">${star(g)}<span>${goalText(C.goals[i], C)}</span></li>`).join('');
    const row = (n, v, l) => `<li class="${l ? 'lost' : ''}"><span>${n}</span><b>${v}</b></li>`;
    const up = r.bill.filter((b) => !b.lost && !b.own),
      gone = r.bill.filter((b) => b.lost && !b.own),
      own = r.bill.filter((b) => b.own);
    $('bill').innerHTML =
      (up.length ? row(up.length > 1 ? up.length + (L.water ? ' boats saved' : ' buildings saved') : up[0].name + ' saved', '$' + up.reduce((a, b) => a + b.pay, 0)) : '') +
      (gone.length ? row(gone.length > 1 ? gone.length + (L.water ? ' boats lost' : ' buildings lost') : gone[0].name + ' lost', '$0', 1) : '') +
      own.map((b) => row('The burning ' + b.name.toLowerCase(), b.lost ? 'gone' : '$' + b.pay, b.lost)).join('') +
      (r.folkPay ? row('People carried out', '$' + r.folkPay) : '') +
      (r.tankPay ? row('Tanks kept cool', '$' + r.tankPay) : '') +
      (r.callPay ? row('Call-out pay', '$' + r.callPay) : '') +
      (r.fee ? row('Hospital', '&minus;$' + r.fee, 1) : '') +
      (r.ready ? row('Ready in time', '$' + r.ready) : '') +
      (r.early && r.saved ? row('Went early', '$' + r.early) : '') +
      (r.bonus ? row('Fire out fast', '$' + r.bonus) : '') +
      (r.treePay ? row(r.treesUp + ' trees standing', '$' + r.treePay) : '') +
      (again ? row('Second visit', 'half pay') : '') +
      (daily$ ? row("Today's call, first win", '$' + daily$) : '') +
      (helmet$ ? row('A gold helmet!', '$' + helmet$) : '') +
      (C.extra == 2 && r.won ? row('Double pay', '$' + r.pay / 2) : '') +
      (nb && !night && !C.extra ? row(`${nb} new star${nb > 1 ? 's' : ''}`, '$' + nb * (20 + 6 * C.ch)) : '') +
      (best > 4 ? row(`Best streak ×${best}${record ? ', a record!' : ''}`, '$' + bestPay) : '') +
      (badge ? row(`Badge: ${PLACES[at_].badge[b0]}`, '$' + badge) : '');
    $('news').textContent = opened
      ? `New chapter: ${opened}!`
      : C.extra == 4 && r.won
        ? `Your time: ${clock(r.outAt)}. ${faster ? 'A new best!' : r.outAt > todays(C.day).t ? 'Best today: ' + clock(todays(C.day).t) : 'Can anybody at home beat it?'}`
      : C.extra == 3 && r.won
        ? `Gold helmets: ${goldN()} of ${LEVELS.length}`
      : !night && !C.extra && bits == 7 && old != 7
        ? 'All three stars! Now you can play it for a gold helmet.'
      : night
        ? r.won
          ? `Shift call ${S.shift.k} done. Best: ${S.shiftBest}`
          : `Your best shift: ${S.shiftBest || 0} calls`
        : !r.won
          ? 'Clear the first goal to move on'
          : '';
    $('rank').innerHTML = rankBar(xp0).replace(/button/g, 'div') + (up_ ? `<p class="up">New rank: ${up_[0]}!<small>New at your station: ${up_[2][0].toLowerCase() + up_[2].slice(1)}</small></p>` : '') + (badge ? `<p class="up badge m${b1}">${PICON[at_]}<span>${PLACES[at_].badge[b0]}<small>${['Bronze', 'Silver', 'Gold'][b0]} badge: ${BADGE_AT[b0]} calls won, ${PLACES[at_].name.toLowerCase()}</small></span></p>` : '');
    $('rank').className = '';
    $('next').hidden = !after;
    $('next').textContent = !r.won && !night ? 'Try again' : 'Next call';
    $('card').hidden = false;
    $('card').scrollTop = 0;
    $('bar').hidden = true;
    $('tell').textContent = '';
    Snd.ding(r.won);
    let k = 0;
    const T = $('total'),
      go = () => {
        k = Math.min(1, k + 0.05);
        T.textContent = '+ $' + Math.round((pay_ + star$) * k);
        if (k < 1) requestAnimationFrame(go);
      };
    go();
    // then the bar of the rank fills
    setTimeout(() => {
      if (mode != 'done') return;
      const u = $('rank').querySelector('u'),
        q = document.createElement('div');
      q.innerHTML = rankBar().replace(/button/g, 'div');
      u.style.width = up_ ? '100%' : q.querySelector('u').style.width;
      if (!up_) return;
      setTimeout(() => {
        if (mode != 'done') return;
        $('rank').querySelector('.rank').replaceWith(q.firstChild);
        $('rank').className = 'show';
        [523, 659, 784, 1046].forEach((f, i) => Snd.tone(f, i * 0.09));
      }, 700);
    }, 700);
  }, r.won ? 1900 : 900);
}
// the three cards of the shop: what you have, and one button for the next thing
const CARDS = [
    ['hose', 'Your hose', 'power'],
    ['crews', 'Crews', 'crew'],
    ['trucks', 'Trucks', 'engine'],
  ],
  card_ = ([t, name, icon], ch) => {
    const q = nextStep(S, t, ch),
      shut = q.cost === undefined,
      can = !shut && S.money >= q.cost,
      pic = shut ? LOCK : ICON[q.k == 'train' ? 'crew' : q.k == 'jump' ? 'jumpers' : q.k];
    return (
      `<section class="track ${t}">${ICON[icon]}<div><h2>${name}</h2><i class="got" role="img" aria-label="${q.n} of ${q.of}"><u style="width:${(q.n / q.of) * 100}%"></u></i></div>` +
      (q.n >= q.of
        ? '<p class="all">All done. The best there is!</p>'
        : `<button data-t="${t}" class="${can ? 'can' : ''}" ${can ? '' : 'aria-disabled="true"'}>${pic}<span><b>${q.name}</b><small>${shut ? '' : q.say}</small></span><em>${shut ? 'Chapter ' + q.open : $$(q.cost)}</em></button>`) +
      '</section>'
    );
  };
// where the player is on the ladder, and what comes next
const rankBar = (xp = S.xp) => {
  const r = rankOf(xp),
    top = r == RANKS.length,
    a = rankXp(r),
    k = top ? 100 : Math.max(3, ((xp - a) / (rankXp(r + 1) - a)) * 100);
  return `<button class="rank" data-ranks="1"><b class="no">${r}</b><span><b>${RANKS[r - 1][0]}</b><i class="got"><u style="width:${k}%"></u></i></span><small>${top ? 'Top rank!' : 'Next<br>' + RANKS[r][2]}</small></button>`;
};
const dots = (l, n) =>
  `<span class="pips" aria-label="Level ${l} of ${n}">${Array.from({ length: n }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span>`;
const $$ = (n) => '$' + n.toLocaleString(),
  starN = (m, sz = '') => `<span class="st ${sz}">${[0, 1, 2].map((i) => star((m >> i) & 1)).join('')}</span>`;
function station() {
  mode = 'home';
  round = null;
  for (const g of unitG) g.visible = false;
  $('folk').innerHTML = '';
  folkEl = [];
  $('hud').hidden = $('bar').hidden = $('card').hidden = $('sheet').hidden = $('map').hidden = true;
  $('tell').textContent = '';
  $('arcade').hidden = $('station').hidden = false;
  $('hand').setAttribute('hidden', '');
  showBase();
  $('cash').textContent = $$(S.money);
  const ch = chNow();
  $('gear').innerHTML = rankBar() + CARDS.map((c) => card_(c, ch)).join('');
  const c = nextCall(),
    need = ch < 5 ? CHAPTERS[ch].stars - total() : 0,
    gate = ch < 5 && !LEVELS.some((C) => callOpen(C) && !(S.stars[C.id] & 1));
  $('answer').innerHTML = boardOpen()
    ? `Answer a call<small>${todays().stars ? '3 calls are waiting' : "Today's call is new!"}</small>`
    : c
    ? `Answer the call<small>${gate ? `${need} more star${need > 1 ? 's' : ''} to open ${CHAPTERS[ch].name}` : `Chapter ${c.ch}: ${c.name}`}</small>`
    : 'Night shift<small>Every star is yours</small>';
  $('calls').innerHTML = `${star(1)}<span>${total()}/75</span><small>All calls</small>`;
  cw = 0;
}
// ---------- the map of calls, and the page you read before going ----------
function map() {
  $('arcade').hidden = true;
  $('map').hidden = false;
  const nx = nextCall(),
    T = total(),
    ch = chNow();
  $('map').innerHTML =
    `<div role="dialog" aria-label="All calls"><header><button class="sq" data-close="1" aria-label="Back"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4l-8 8 8 8"/></svg></button><h2>All calls</h2><b class="tot">${goldN() ? `<i class="hel on">${HELMET}</i>${goldN()} ` : ''}${star(1)}${T}</b></header>` +
    CHAPTERS.map((c, i) => {
      const o = chOpen(i + 1),
        L5 = LEVELS.slice(i * 5, i * 5 + 5),
        got = L5.reduce((a, C) => {
          const m = S.stars[C.id] || 0;
          return a + (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
        }, 0);
      return `<section class="${o ? '' : 'shut'}"><h3>${i + 1}. ${c.name}<span>${o ? got + '/15' : `${LOCK}${c.stars} stars`}</span></h3><p>${c.say}</p><div class="row">${L5.map(
        (C) => {
          const q = o && callOpen(C),
            m = S.stars[C.id] || 0;
          return `<button data-c="${C.id}" class="${C == nx ? 'now' : ''}" ${q ? '' : 'aria-disabled="true"'} aria-label="${C.name}${m == 7 ? ', gold helmet' : ''}">${q ? KICON[C.kind] : LOCK}${m == 7 ? `<span class="hel ${(S.gold || {})[C.id] ? 'on' : ''}">${HELMET}</span>` : starN(m)}</button>`;
        },
      ).join('')}</div></section>`;
    }).join('') +
    `<section class="${shiftOpen() ? '' : 'shut'}"><h3>Night shift<span>${shiftOpen() ? 'Best ' + (S.shiftBest || 0) : LOCK + 'Chapter 3'}</span></h3><p>New calls that nobody has seen, each harder than the last. How many can you clear in a row?</p>${shiftOpen() ? `<button class="go" data-night="1">${S.shift && S.shift.k ? 'Go on: call ' + (S.shift.k + 1) : 'Start a shift'}</button>` : ''}</section></div>`;
  const n = $('map').querySelector('.now');
  if (n) n.closest('section').scrollIntoView({ block: 'nearest' });
}
function brief(C) {
  const nt = !!C.shiftNo,
    m = nt ? 0 : S.stars[C.id] || 0,
    own = (k) => (k in GEAR ? S.kit[k] : k == 'crew' ? true : k == 'jumpers' ? S.crews.includes(k) : S.bays.some((b) => b && b.t == k)),
    D = UNITS[C.tip] || GEAR[C.tip],
    f = C.folk ? (C.folk.own || 0) + (C.folk.near || 0) + (C.folk.lost || 0) : 0,
    n = C.homes.length - (C.burn || 0),
    facts = [
      C.less ? 'one unit less' : '',
      C.burn ? `${C.burn > 1 ? C.burn + (C.kind == 'harbour' ? ' boats' : ' buildings') : C.kind == 'harbour' ? '1 boat' : '1 building'} already burning` : '',
      C.kind == 'harbour' ? n + (n > 1 ? ' boats to protect' : ' boat to protect') : n + (n > 1 ? ' buildings to protect' : ' home to protect'),
      f ? `${f} ${f > 1 ? 'people' : 'person'} ${C.folk.lost ? 'to find' : 'inside'}` : '',
      C.leak ? 'gas leak' : '',
      C.tanks ? C.tanks + ' tanks' : '',
      C.oil ? 'burning oil' : '',
      C.kind == 'harbour' ? 'a fireboat for you' : C.kind == 'city' || C.kind == 'depot' || C.kind == 'house' ? 'no digging' : C.wild ? 'no road' : '',
      C.hydN === 0 ? 'no hydrants' : '',
      (C.fires || 0) > 1 ? C.fires + ' fires at once' : C.front >= 24 ? 'very wide fire' : '',
      C.wind[2] >= 6 ? 'fierce wind' : C.wind[2] >= 4.5 ? 'strong wind' : '',
      C.homes.includes(3) ? 'tall building' : '',
      (C.woods || 0) > 3 ? 'pine woods' : '',
      C.steep > 1.4 ? 'steep hills' : '',
      C.hay ? 'hay bales' : '',
      C.embers > 3 ? 'lots of embers' : '',
      C.night ? 'at night' : '',
      (C.shift || []).length ? 'wind turns' : '',
      (C.waves || 0) > 1 ? 'fire from the sides' : '',
    ].filter(Boolean);
  $('sheet').innerHTML =
    `<div role="dialog" aria-label="${C.name}" class="brief"><div class="top"><i>${KICON[C.kind]}</i><div><h2>${C.name}</h2><p class="alarm">${FLAME.repeat(alarms(C))}<b>${alarms(C)}-alarm fire</b></p><p>${nt ? `Night shift, call ${C.shiftNo}` : `${C.extra == 4 ? "Today's call" : C.extra == 3 ? 'Gold helmet' : C.extra ? 'Extra call' : 'Chapter ' + C.ch}: ${KNAME[C.kind]}`}</p></div></div><p class="say">${C.say}</p>${pages(C).length && !C.team ? '<button class="sell how" data-how="1">Show me how</button>' : ''}<p class="facts">${facts.map((t) => `<span>${t}</span>`).join('')}</p><ul class="goals">${C.goals.map((g, i) => `<li>${star((m >> i) & 1)}<span>${goalText(g, C)}</span></li>`).join('')}</ul>${own(C.tip) || D.open > chNow() ? '' : `<p class="tip">${ICON[C.tip]}<span>Would help here: <b>${D.name}</b></span></p>`}<div id="send"></div><button class="sell" data-close="1">Not yet</button></div>`;
  $('sheet').hidden = false;
  $('sheet').call = C;
  // the same call again: the same units. Otherwise choose anew, unless everybody fits anyway
  if (C.team) {
    $('send').innerHTML = `<h3>Today's team</h3><div class="who">${team_(C)}</div><button class="go" data-go="1">Go!</button>`;
    return;
  }
  if (!nt && !C.extra && goldOpen(C)) $('send').insertAdjacentHTML('beforebegin', `<button class="gold${(S.gold || {})[C.id] ? ' won' : ''}" data-gold="${C.id}">${HELMET}<span><b>${(S.gold || {})[C.id] ? 'Gold helmet won!' : 'Play for the gold helmet'}</b><small>Harder: ${goldCall(C).twists[0].toLowerCase()}</small></span></button>`);
  const all = ready_(C),
    cap = dispatchCap(C, S.kit),
    last = S.sent && S.sent.id === (nt ? 'n' + C.shiftNo : C.id) ? S.sent.who.filter((k) => all.some((o) => o.key == k)) : [];
  send = all.length <= cap ? all.map((o) => o.key) : last.slice(0, cap);
  dispatch(C);
}
// ---------- dispatch: who comes along? ----------
let send = [];
// the team that everybody gets for today's call
const team_ = (C) =>
  [...C.team.crews.map((t) => ({ t, l: C.team.train, n: 3 })), ...C.team.bays.map((b) => ({ ...b, n: UNITS[b.t].cost.length }))]
    .map((o, i) => `<button class="on fixed" disabled style="--c:${UC[i]}">${ICON[o.t]}<b>${UNITS[o.t].name}</b>${dots(o.l, o.n)}</button>`)
    .join('') + (C.kind == 'harbour' ? `<button class="on fixed" disabled style="--c:${VC[2]}">${ICON.fireboat}<b>Fireboat</b></button>` : '');
// everybody at the station but crew 1, best for this call first
const ready_ = (C) =>
    [
      ...S.crews.map((t, i) => i && { key: 'c' + i, t, l: S.train, n: 3, c: UC[i], name: (t == 'crew' ? 'Crew ' : 'Jumpers ') + (i + 1) }),
      ...S.bays.map(
        (b, i) =>
          b && { key: 'b' + i, t: b.t, l: b.l, n: UNITS[b.t].cost.length, c: VC[S.bays.slice(0, i).filter(Boolean).length % 6], name: UNITS[b.t].name },
      ),
    ]
      .filter(Boolean)
      .map((o) => ({ ...o, fit: suits(C, o.t) }))
      .sort((a, b) => b.fit[0] - a.fit[0] || b.l - a.l),
  spare = () => {
    const C = $('sheet').call;
    return Math.min(dispatchCap(C, S.kit), ready_(C).length) - send.length;
  };
function dispatch(C) {
  const all = ready_(C),
    cap = dispatchCap(C, S.kit),
    left = spare(),
    one = S.crews[0];
  $('send').innerHTML =
    `<h3>Who do you send?<span class="slots" aria-label="${send.length} of ${cap} chosen">${Array.from({ length: cap }, (_, i) => `<i class="${i < send.length ? 'on' : ''}"></i>`).join('')}</span></h3>` +
    `<div class="who"><button class="on fixed" disabled style="--c:${UC[0]}">${ICON[one]}<b>${one == 'crew' ? 'Crew 1' : 'Jumpers 1'}</b><em>Always goes</em></button>` +
    all
      .map(
        (o) =>
          `<button data-send="${o.key}" aria-pressed="${send.includes(o.key)}" class="${send.includes(o.key) ? 'on' : ''} f${o.fit[0]}" style="--c:${o.c}">${ICON[o.t]}<b>${o.name}</b>${dots(o.l, o.n)}<em>${o.fit[1]}</em></button>`,
      )
      .join('') +
    `</div>${all.length ? (all.length <= cap ? '<p>There is room for everybody.</p>' : `<p>This fire is big enough for ${cap === 1 ? 'one more unit' : cap + ' more units'}.</p>`) : '<p>Only crew 1 works here so far. Buy more units at the station.</p>'}` +
    `<button class="go${left ? ' pick' : ''}" data-go="1">${left ? `Pick ${left} more<small>or tap here and we choose</small>` : 'Go!'}</button>`;
}
// ---------- which call? the next one of the story, an extra one, or a tough one ----------
const boardOpen = () => LEVELS.filter((C) => S.stars[C.id] & 1).length >= 3 || (S.skip || 1) > 1,
  extra = (l) => {
    S.jobs ??= {};
    const c = nextCall(),
      taken = [c && placeOf(c), S.jobs[3 - l] !== undefined && extraPlace(3 - l, S.jobs[3 - l])];
    // three calls in three different places
    while (S.jobs[l] === undefined || S.jobs[l] === null || (S.jobs[l].fresh && taken.includes(extraPlace(l, S.jobs[l].seed)))) S.jobs[l] = { seed: (Math.random() * 99999) | 0, fresh: 1 };
    if (S.jobs[l].fresh) S.jobs[l] = S.jobs[l].seed;
    return extraCall(l, c && !S.stars[c.id] ? c.h : LEVELS[chNow() * 5 - 1].h, S.jobs[l], S.hard || 0);
  };
let offers = [];
function board() {
  offers = [nextCall() || nextGold() || nightCall(), extra(1), extra(2), dailyCall(dayNo())];
  save();
  const D = todays();
  const small = (C) => (C.extra == 4 ? (D.t ? `Your time: ${clock(D.t)}. Can you beat it?` : 'Same call, same team for everybody. Who is fastest?') : C.extra == 3 ? 'For the gold helmet: ' + C.twists[0].toLowerCase() : C.extra ? PLACES[placeOf(C)].name + ': ' + C.twists.join(', ').toLowerCase() : C.shiftNo ? 'Night shift, call ' + C.shiftNo : C.say),
    pays = (C) => (C.extra == 4 ? (D.stars ? starN((1 << D.stars) - 1) : 'New!') : C.extra ? (C.extra == 2 ? 'Double pay' : '') : C.shiftNo ? 'Best ' + (S.shiftBest || 0) : starN(S.stars[C.id] || 0));
  $('sheet').innerHTML =
    '<div role="dialog" aria-label="Which call?" class="board"><h2>Which call?</h2>' +
    offers
      .map((C, i) => `<button data-offer="${i}" class="l${C.extra || 0} p-${placeOf(C)}"><i>${C.extra == 4 ? TODAY : C.extra == 3 ? HELMET : C.kind == 'house' || C.kind == 'depot' ? KICON[C.kind] : PICON[placeOf(C)]}</i><span><b>${C.extra == 4 ? "Today's call" : C.name}</b><small>${small(C)}</small></span><em>${pays(C)}</em></button>`)
      .join('') +
    '<button class="sell" data-close="1">Back</button></div>';
  $('sheet').hidden = false;
}
// every rank and what it brings
function ranks() {
  const r = rankOf(S.xp);
  $('sheet').innerHTML =
    '<div role="dialog" aria-label="Ranks" class="ranks"><h2>Your badges</h2><ul class="badges">' +
    PLACE_ORDER.map((p) => {
      const n = (S.won || {})[p] || 0,
        b = badgeOf(n);
      return `<li class="m${b}">${PICON[p]}<b>${PLACES[p].name}</b><small>${b > 2 ? 'All won!' : `${n} of ${BADGE_AT[b]} calls`}</small></li>`;
    }).join('') +
    '</ul><h2>Your ranks</h2><p>Every call you answer counts, won or lost.</p><ol>' +
    RANKS.map((q, i) => `<li class="${i < r ? 'on' : i == r ? 'next' : ''}"><b class="no">${i + 1}</b><span>${q[0]}</span><small>${q[2] || 'You start here'}</small></li>`).join('') +
    '</ol><button class="sell" data-close="1">Close</button></div>';
  $('sheet').hidden = false;
  const n = $('sheet').querySelector('.next');
  if (n) n.scrollIntoView({ block: 'center' });
}
// ---------- a few pictures before a call that brings something new ----------
let introN = 0,
  introP = [];
// the pages for this call: all of them, or (fresh) only what this player has not seen yet
function pages(C, fresh) {
  const seen = S.seen || {},
    truck = (C.burn || C.kind == 'house') && (fresh ? goWith.bays : S.bays.map((b, i) => i)).some((i) => S.bays[i] && ['brush', 'engine'].includes(S.bays[i].t)),
    P = INTRO[C.id] && !(fresh && seen[C.id] >= (INTRO_V[C.id] || 1)) ? [...INTRO[C.id]] : [];
  if (truck && !(fresh && seen.roof)) P.splice(P.length > 2 ? 2 : P.length, 0, INTRO.roof);
  return P;
}
function intro(C, n, start) {
  const P = introP,
    p = P[n],
    lift = p.hold && COARSE && aiming() == 'above';
  introN = n;
  $('sheet').call = C;
  $('sheet').dataset.start = start ? 1 : '';
  $('sheet').innerHTML =
    `<div role="dialog" aria-label="How to: ${C.name}" class="brief intro"><div class="pic"><img src="intro/${p.pic}.jpg" alt="" width="720" height="460">` +
    (p.at ? `<i class="${p.hold ? 'hold' : 'tap'}" style="left:${p.at[0]}%;top:${p.at[1]}%"><svg viewBox="0 0 64 64" style="margin-top:${lift ? '20.7cqw' : 0}">${$('hand').innerHTML}</svg></i>` : '') +
    (p.line
      ? `<b class="wind" style="left:${(p.line[0] + p.line[1]) / 2}%;top:${p.line[2] - 17}%">${'<svg viewBox="0 0 40 24"><path d="M5 5l15 13L35 5"/></svg>'.repeat(3)}</b><s class="cut" style="left:${p.line[0]}%;width:${p.line[1] - p.line[0]}%;top:${p.line[2]}%"><u></u></s><i class="draw" style="--a:${p.line[0]}%;--b:${p.line[1]}%;top:${p.line[2]}%"><svg viewBox="0 0 64 64">${$('hand').innerHTML}</svg></i>`
      : '') +
    `</div><h2>${p.t}</h2><p class="say">${(lift && p.above) || p.say}</p><p class="pages">${P.map((_, i) => `<i class="${i == n ? 'on' : ''}"></i>`).join('')}</p>` +
    `<button class="go" data-next="1">${n + 1 < P.length ? 'Next' : start ? "Let's go!" : 'Got it'}</button></div>`;
  $('sheet').hidden = false;
}
// settings: how to aim with a finger
function settings() {
  $('sheet').innerHTML =
    `<div role="dialog" aria-label="Settings"><h2>Where does the water go?</h2><div class="list aims">` +
    Object.entries(AIMS)
      .map(([k, a]) => `<button data-aim="${k}" class="can" aria-pressed="${aiming() == k}">${star(aiming() == k)}<span><b>${a[0]}</b></span><p>${a[1]}</p></button>`)
      .join('') +
    `</div><p class="grown">For grown-ups: played on ${(S.log || {}).days || 0} ${(S.log || {}).days == 1 ? 'day' : 'days'}, ${(S.log || {}).calls || 0} calls, ${Math.round(((S.log || {}).sec || 0) / 60)} minutes of firefighting. This stays on this device.</p><button class="sell" data-close="1">Done</button></div>`;
  $('sheet').hidden = false;
}
$('opts').onclick = settings;
const no_ = () => Snd.tone(180),
  pay = (n) => {
    if (n === undefined || S.money < n) {
      no_();
      return false;
    }
    S.money -= n;
    Snd.ding(true);
    return true;
  };
const redraw = () => {
  save();
  const top = $('gear').scrollTop;
  station();
  $('gear').scrollTop = top;
};
$('sheet').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) {
    if (e.target == $('sheet')) $('sheet').hidden = true;
    return;
  }
  const D = b.dataset;
  if (D.close) {
    $('sheet').hidden = true;
    return;
  }
  if (D.offer) return brief(offers[+D.offer]);
  if (D.gold) return brief(goldCall(LEVELS[+D.gold]));
  if (D.how) {
    introP = pages($('sheet').call);
    return intro($('sheet').call, 0);
  }
  if (D.next) {
    const C = $('sheet').call,
      start = !!$('sheet').dataset.start;
    Snd.tone(520);
    if (introN + 1 < introP.length) return intro(C, introN + 1, start);
    if (!start) return brief(C);
    S.seen ??= {};
    if (INTRO[C.id]) S.seen[C.id] = INTRO_V[C.id] || 1;
    if (introP.includes(INTRO.roof)) S.seen.roof = 1;
    save();
    load(C, goWith);
    return;
  }
  if (D.aim) {
    S.aim = D.aim;
    save();
    Snd.tone(560);
    settings();
    return;
  }
  if (D.go && $('sheet').call.team) return load($('sheet').call);
  if (D.go) {
    const C = $('sheet').call,
      left = spare();
    // not everybody chosen yet: fill the free places with the best of the rest, and let the player look before going
    if (left) {
      for (let k = 0; k < left; k++) send.push(ready_(C).filter((o) => !send.includes(o.key))[0].key);
      Snd.tone(560);
      dispatch(C);
      return;
    }
    S.sent = { id: C.shiftNo ? 'n' + C.shiftNo : C.id, who: send };
    const at = (c) => send.filter((k) => k[0] == c).map((k) => +k.slice(1));
    goWith = { crews: at('c'), bays: at('b') };
    introP = pages(C, true);
    if (introP.length) return intro(C, 0, true);
    load(C, goWith);
    return;
  }
  if (D.send) {
    const k = D.send,
      cap = dispatchCap($('sheet').call, S.kit);
    if (send.includes(k)) send = send.filter((q) => q != k);
    else {
      if (send.length >= cap) send.shift(); // full: the one chosen first stays home
      send.push(k);
    }
    Snd.tone(send.includes(k) ? 520 : 330);
    dispatch($('sheet').call);
    return;
  }
};
$('gear').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const D = b.dataset;
  if (D.ranks) return ranks();
  const q = D.t && nextStep(S, D.t, chNow());
  if (!q || !pay(q.cost)) return;
  takeStep(S, q);
  redraw();
  $('gear')
    .querySelector('.' + D.t)
    .classList.add('new');
};
$('answer').onclick = () => (boardOpen() ? board() : brief(nextCall() || nightCall()));
$('calls').onclick = map;
$('home').onclick = station;
$('back').onclick = () => {
  if (round && round.C.shiftNo && mode == 'play') (S.shift = null), save();
  station();
};
$('next').onclick = () => {
  const C = after;
  station();
  if (C == 'board') board();
  else if (C) brief(C);
};
$('map').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const D = b.dataset;
  if (D.close) {
    $('map').hidden = true;
    $('arcade').hidden = false;
    return;
  }
  if (D.night) {
    brief(nightCall());
    return;
  }
  if (b.getAttribute('aria-disabled')) {
    no_();
    return;
  }
  brief(LEVELS[+D.c]);
};
let sure = 0;
$('reset').onclick = () => {
  if (Date.now() - sure < 4000) {
    S = fresh();
    save();
    sure = 0;
    $('reset').textContent = 'Start over';
    station();
  } else {
    sure = Date.now();
    $('reset').textContent = 'Tap again to wipe it';
  }
};
$('tools').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  pick(b.dataset.t);
};
$('blast').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  doBlast();
});
$('blast').onclick = (e) => e.detail == 0 && doBlast(); // from the keyboard
$('early').onclick = () => {
  if (round && mode == 'play' && round.goEarly()) Snd.tone(600);
};
$('acts').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b || !round) return;
  const D = b.dataset;
  if (D.x == 'all') {
    group = !group;
    press();
    Snd.tone(group ? 560 : 420);
    if (group) tell('Your next order goes to every crew', 2.5);
  } else if (D.x == 'run') {
    for (const id of sel()) if (round[id].heat > 0.3 || id == unit) round.flee(id);
    Snd.tone(500);
  } else if (D.x == 'free') {
    for (const id of sel()) round.send(id, null);
    Snd.tone(300);
  } else {
    if (adj) letGo();
    for (const id of sel()) if (round.cancel(id)) Snd.tone(300);
  }
  chips(true);
};
const cv = $('view'),
  touches = new Map();
const dropJob = () => {
  if (adj) letGo();
  if (!job) return;
  const u = round[unit];
  if (u && u.jobs && u.jobs[0] == job) round.cancel(unit);
  job = null;
};
const begin = () => {
  if (mode == 'ready') {
    mode = 'play';
    round.start();
    bannerT = 0;
    demoP = [];
  }
};
cv.addEventListener('pointerdown', (e) => {
  if (!round || (mode != 'ready' && mode != 'play')) return;
  e.preventDefault();
  try {
    cv.setPointerCapture(e.pointerId);
  } catch (x) {}
  // a finger the browser never told us had lifted must not block the next one
  if (e.isPrimary && e.pointerType != 'mouse') touches.clear();
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size > 1 || e.button > 0) return;
  finger = [e.clientX, e.clientY];
  finger.x0 = e.clientX;
  finger.y0 = e.clientY;
  finger.moved = false;
  finger.t = 0;
  finger.touch = e.pointerType != 'mouse';
  path = [];
  const v = verb();
  adj = mode == 'play' ? grabPlan(finger) : null;
  if (adj) return;
  {
    const u = U();
    if (!u.cool && !group && (u.st == 'lost' || u.st == 'shelter' || u.st == 'down')) {
      pop(
        u.st == 'lost'
          ? 'New crew on the way'
          : u.st == 'down'
            ? 'It has to cool down'
            : u.kind == 'dozer'
              ? 'It has to cool down'
              : 'They are trapped!',
        u.x,
        5,
        u.z,
      );
      finger = null;
      return;
    }
  }
  use(0);
});
cv.addEventListener('pointermove', (e) => {
  const t = touches.get(e.pointerId);
  if (!t) return;
  t[0] = e.clientX;
  t[1] = e.clientY;
  if (!finger || e.isPrimary === false) return;
  finger[0] = e.clientX;
  finger[1] = e.clientY;
  if (!finger.moved && Math.hypot(e.clientX - finger.x0, e.clientY - finger.y0) > 9) {
    finger.moved = true;
  }
  if (!finger.moved) return;
  use(0);
});
const busy = (k, q) => {
  const h = round[k];
  pop(h.run ? (h.run.said ? 'Dropping now' : 'On its way') : round.lit ? `Refilling: ${Math.ceil(h.wait)}` : 'Still flying in', q[0], 4, q[1]);
};
// the fire under the finger, measured on the screen so that tall flames are easy to hit
const fireAt = (f) => {
  if (!round.lit) return null;
  let b = null,
    bs = 22;
  for (const t of round.targets) {
    if (t.k == 2) continue;
    const [x, y] = proj(t.x, t.y + (t.h || 0) * 0.35, t.z),
      d = Math.hypot(x - f[0], y - f[1]) + (t.k ? 0 : 3);
    if (d < bs) (bs = d), (b = t);
  }
  return b && { ...b, px: bs };
};
const lift = (e) => {
  if (!touches.has(e.pointerId)) return;
  touches.delete(e.pointerId);
  if (e.isPrimary === false) return;
  const f = finger;
  finger = null;
  if (!round) return;
  if (f && f.spray) {
    for (const u of round.ground) round.release(u.id);
    if (!f.moved && f.t < 0.6) f.spray = false;
  }
  const v = verb(),
    ok = e.type == 'pointerup',
    was = adj;
  if (adj) letGo();
  if (was && f && f.moved) {
  } else if (job) {
    const a = path[0],
      b = path[path.length - 1];
    let l = 0;
    for (let i = 1; i < path.length; i++) l += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    if (b && v != 'burn' && l > 14 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 6.5) job.p.push([...a], [...path[1]]);
    job.open = false;
    job = null;
    hintAdjust();
  } else if (f && f.spray) {
  } else if (ok && f && !f.moved) {
    const g = aimAt(f);
    const wheel = mode != 'done' && round.valves.find((v) => v.st == 'in' && Math.hypot(v.sx - f[0], v.sy - f[1]) < 32);
    if (wheel) {
      begin();
      if (round.turnOff(wheel)) {
        S.gas = Math.min(9, (S.gas || 0) + 1);
        pop('On it!', wheel.x, E.groundAt(wheel.x, wheel.z) + 4, wheel.z);
        tell('A crew is running to shut off the gas. Keep the flames small!', 4);
        Snd.tone(520);
        Snd.tone(660, 0.09);
      } else tell('Somebody is on the way already', 2);
    } else if (g) {
      const help = round.folk.find((p) => p.st == 'in' && p.home === undefined && p.sx !== undefined && Math.hypot(p.sx - f[0], p.sy - f[1]) < 24),
        q = help ? [help.x, help.z] : clampQ(g),
        u = U(),
        home = help ? -1 : g[3] === undefined ? -1 : L.b.findIndex((b) => b[6] == g[3]),
        other =
          home < 0 &&
          round.ground.find(
            (o) => o != u && o.st != 'plane' && o.st != 'lost' && toolList().includes(o.id) && Math.hypot(o.x - q[0], o.z - q[1]) < 1.4,
          ),
        ids = sel(),
        hot = (() => {
          if (help) return null;
          const t = fireAt(f);
          if (home >= 0 && (!t || t.px > 13)) {
            const b = round.targets.find((t) => t.k == 2 && t.i == home);
            return b || null;
          }
          return t;
        })(),
        busyAt = !!hot,
        mine = was && (home < 0 || (u.post && u.post.home == home));
      if (mine && !group) tell('Drag it to change it', 2.5);
      else if (other && !u.cool && !busyAt && !group) pick(other.id);
      else if (v == 'plane') tell(TELL.plane, 2.5);
      else if (v == 'heli') {
        begin();
        S.used_heli = 1;
        const a = hot ? [hot.x, hot.z] : q;
        round.send(unit, home >= 0 ? { home } : { x: a[0], z: a[1] });
        const now = round.lit && (home < 0 || hot) && (round.redirect(unit, { x: a[0], z: a[1] }) || round.pass(unit, a, a));
        pop(now ? 'On its way' : 'Next drop goes here', a[0], 5, a[1]);
        Snd.tone(420);
      } else if (hot && u.flow) {
        begin();
        S['used_' + v] = 1;
        let n = 0;
        for (const id of ids) if (round.attack(id, hot)) n++;
        if (n) pop('On it!', hot.x, (hot.y || 2) + 3, hot.z);
        Snd.tone(520);
      } else if (home >= 0) {
        begin();
        S['used_' + v] = 1;
        const j = ids.length > 1 ? round.protectAll(ids, home) : round.protect(unit, home);
        if (j) {
          pop(j.shared ? 'Everyone dig!' : j.guard ? (u.tender ? 'Water is coming' : 'On guard!') : 'On it!', L.b[home][1], 8, L.b[home][2]);
          Snd.tone(460);
          if (!j.guard && !j.shared) hintAdjust();
        }
      } else if (u.kind == 'dozer') tell(TELL.dig, 2.5);
      else {
        begin();
        S['used_' + v] = 1;
        const h = u.kind == 'truck' && L.hyd.find((h) => Math.hypot(h[0] - q[0], h[1] - q[1]) < 3);
        if (h) {
          u.fillGo = true;
          u.aim = null;
          u.way = [];
          u.think = 0;
          u.back = 0;
          pop('Fill her up!', h[0], 4, h[1]);
        } else {
          for (const id of ids) round.send(id, { x: q[0], z: q[1] });
          pop('On our way!', q[0], 4, q[1]);
        }
        Snd.tone(420);
        if (u.kind == 'truck' && !u.off && !h && round.roadGap(q[0], q[1]) > 5 && (S.toldRoad || 0) < 2) {
          S.toldRoad = (S.toldRoad || 0) + 1;
          tell('The engine stays on the road and gets close', 5);
        }
      }
    }
  } else if (ok && f && (v == 'heli' || v == 'plane') && path.length > 1) {
    begin();
    S['used_' + v] = 1;
    if (!round.pass(unit, path[0], path[path.length - 1])) busy(unit, path[0]);
    else hintAdjust();
  }
  path = [];
  save();
};
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
let kx = 30,
  kz = 30,
  kj = null;
cv.addEventListener('keydown', (e) => {
  if (!round) return;
  const ks = [...btns()].map((b) => b.dataset.t),
    d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
  if (ks[+e.key - 1]) {
    pick(ks[+e.key - 1]);
    return;
  }
  if (e.key == 'b') return doBlast();
  if (e.key == 'a') {
    group = !group;
    press();
    return;
  }
  if (e.key == 'z' || e.key == 'Escape') {
    round.cancel(unit) || round.send(unit, null);
    return;
  }
  if (!d && e.key != ' ') return;
  e.preventDefault();
  if (mode == 'ready') {
    begin();
    [kx, kz] = L.fires[0] || [30, 48];
  }
  const o = [kx, kz];
  if (d) {
    [kx, kz] = clampQ([kx + d[0], 0, kz + d[1]]);
  }
  const v = verb();
  if (d && DRAW() && e.shiftKey) round.order(unit, v == 'burn' ? 'burn' : 'dig', [o, [kx, kz]]);
  else if (e.key == ' ') {
    const i = L.b.findIndex((b) => Math.hypot(b[1] - kx, b[2] - kz) < 5);
    if (v == 'plane') round.pass(unit, [kx, kz], [kx + 20, kz]);
    else if (i >= 0 && v != 'heli') round.protect(unit, i);
    else {
      round.send(unit, { x: kx, z: kz });
      if (v == 'heli') round.pass(unit, [kx, kz], [kx, kz]);
    }
  }
  ringAt(goalRing, kx, kz, 1.4);
});
addEventListener('contextmenu', (e) => e.preventDefault());
for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => Snd.start(), true);
const spk = () => {
  for (const b of document.querySelectorAll('.snd')) {
    b.setAttribute('aria-pressed', sound);
    b.innerHTML = `<svg width="27" height="27" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v6h4l6 5V5L8 10z" fill="currentColor"/>${sound ? '<path d="M18 9.500a5 5 0 0 1 0 7M21 6.500a9 9 0 0 1 0 13"/>' : '<path d="M18 10l6 6M24 10l-6 6"/>'}</svg>`;
  }
};
for (const b of document.querySelectorAll('.snd'))
  b.onclick = () => {
    sound = !sound;
    save();
    spk();
    if (Snd.ctx) {
      Snd.out.gain.setTargetAtTime(sound ? 0.9 : 0, Snd.ctx.currentTime, 0.04);
      if (sound) Snd.ctx.resume();
    } else Snd.start();
  };
spk();
function tick(dt) {
  if (!round) {
    time += dt;
    if (bp.chop) bp.chop.r.rotation.y = time * 0.6;
    baseTick(calm ? 0 : time);
    return;
  }
  for (const f of round.lit || !round.seen ? [] : L.front)
    if (Math.random() < dt * 0.5) puff(f[0] - L.wind[0] * 2, 2, f[1] - 3, 1.4, 1.8, 3.4, 0.4, [0.3, 0.28, 0.27], 0.7, 4);
  if (mode == 'play' || mode == 'done') {
    use(dt);
    const still = mode == 'play' && round.lit && round.lull > 1.4 && !finger && !touches.size && !round.land.length && !round.busy();
    idle = still ? idle + dt : 0;
    const quick = idle > (round.bonus > 0 ? 9 : 3);
    const n = quick ? 5 : 1;
    if (quick && warned == 0) {
      warned = 1;
      pop('Burning out', 30, 6, 48);
    }
    for (let i = 0; i < n; i++) {
      const ev = round.tick(dt);
      engineEvents();
      react(ev);
      if (mode == 'done' && i) break;
    }
    if (round) L.wind = round.C.wind;
  }
  if (bannerT > 0 && mode == 'play') {
    bannerT -= dt;
    0;
  }
  effects(dt);
  vehicles(dt);
  decoTick(calm ? 0 : time, dt);
  const mine = hose(dt);
  combo(dt);
  bubbleTick(dt);
  sightTick(dt);
  shake = Math.max(0, shake - dt);
  sync(false);
  hud();
  drawMarks();
  drawPlans();
  {
    const u = U();
    if (u && u.finger && u.far && u.kind == 'truck' && (farT += dt) > 0.5) {
      farT = -3;
      pop('Too far', u.aim[0], 4, u.aim[2]);
    }
  }
  const q = E.fireInfo(3);
  Snd.fire(
    mode == 'play' || mode == 'done' || mode == 'ready' ? Math.min(1, Math.sqrt(q / 160000)) : 0,
    Math.max(mine ? 1.3 : round.ground.some((u) => u.wet || u.spray) ? 0.5 : 0, Math.max(0, Math.min(0.4, (G_.value.x - 0.7) * 0.45))),
    round.air.some((u) => u.kind == 'heli' && u.run) ? 1 : 0,
    round.air.some((u) => u.kind == 'plane' && u.run) ? 1 : 0,
  );
}
function draw() {
  if (!round) {
    if (size()) R.shadowMap.needsUpdate = true;
    bcam();
    for (let k = 1; k < 5; k++) bp['f' + k].position.y = 0.08 + Math.max(0, Math.sin(time * 2.4 + k * 1.9)) * 0.1;
    R.render(base, cam);
    Snd.fire(0, 0, 0, 0);
    return;
  }
  frame();
  if (shake > 0) {
    cam.position.x += (Math.random() - 0.5) * shake * 1.5;
    cam.position.y += (Math.random() - 0.5) * shake * 1.5;
    cam.updateMatrixWorld();
  }
  flames.material.uniforms.uCam.value.copy(cam.position);
  mats.water.uniforms.uCam.value.copy(cam.position);
  const hd = $('hand'),
    // until the player has got the hang of it, the hand also shows where to hold during the fire
    hf = coach(),
    dn = hf && hf.hold && COARSE && aiming() == 'above' ? LIFT : 0,
    hs = (mode == 'ready' && !finger && demoP.length) || hf;
  hd.toggleAttribute('hidden', !hs);
  if (hs) {
    const f = (time * 0.55) % 1.25,
      q = hf ? [hf.x, hf.z] : demoP[Math.min(demoP.length - 1, (f * demoP.length) | 0)],
      [x, y] = hf ? proj(hf.x, hf.y, hf.z) : proj(q[0], E.groundAt(q[0], q[1]) + 0.6, q[1]);
    hd.style.transform = `translate(${x - 17}px,${y - 3 + dn}px)`;
    hd.classList.toggle('press', !!hf);
    hd.style.opacity = hf ? 1 : demoP.length > 2 ? (f > 1.05 ? 0 : 1) : f % 0.62 < 0.4 ? 1 : 0.55;
  }
  if (BUB.on > 0 && bubP) bubble(bubP, Math.round(BUB.r * 2 * R.getPixelRatio()));
  R.render(scene, cam);
  if (BUB.on > 0 && bubP) showBubble();
}
let last = 0,
  fr = 0,
  sl = 0;
function loop(t) {
  requestAnimationFrame(loop);
  const raw = Math.min(0.1, (t - last) / 1000);
  last = t;
  acc += raw;
  if (acc < 1 / 60 - 0.003) return;
  let n = 0;
  while (acc >= 1 / 60 - 0.003 && n < 2) {
    acc -= 1 / 60;
    tick(1 / 60);
    n++;
  }
  if (acc > 1 / 30) acc = 0;
  draw();
  if (raw < 0.09) {
    fr++;
    if (raw > 0.026) sl++;
    if (fr >= 80) {
      if (sl > 40 && qual > 0.5) {
        qual = Math.max(0.5, qual * 0.8);
        cw = 0;
        if (qual < 0.8) R.shadowMap.type = T3.PCFShadowMap;
      }
      fr = sl = 0;
    }
  }
}
async function boot() {
  const say = (t) => ($('boot').textContent = t);
  try {
    const s = atob(self.ENGINE_WASM),
      b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    const m = await WebAssembly.compile(b),
      im = {};
    for (const i of WebAssembly.Module.imports(m)) (im[i.module] ??= {})[i.name] = () => 0;
    // the engine's rare log lines must be answered with a byte count, or its print loop never ends
    for (const k in im)
      if (im[k].fd_write)
        im[k].fd_write = (fd, p, c, o) => {
          const v = new DataView(E.memory.buffer);
          let n = 0;
          for (let i = 0; i < c; i++) n += v.getUint32(p + i * 8 + 4, true);
          v.setUint32(o, n, true);
          return 0;
        };
    E = (await WebAssembly.instantiate(m, im)).exports;
    E._initialize?.();
  } catch (e) {
    console.error(e);
    say('The physics engine could not start in this browser.');
    return;
  }
  let a, b;
  try {
    [a, b] = await Promise.all([loadImg('flame.jpg'), loadImg('smoke.png')]);
  } catch (e) {
    say('The flame pictures did not load. Please open the page again.');
    return;
  }
  try {
    setup(a, b);
  } catch (e) {
    console.error(e);
    say('This game needs WebGL graphics, which this browser has switched off.');
    return;
  }
  $('boot').hidden = true;
  station();
  self.game = {
    get E() {
      return E;
    },
    get R() {
      return R;
    },
    cam,
    view,
    pick,
    get unit() {
      return unit;
    },
    act: () => act,
    status,
    load,
    station,
    get round() {
      return round;
    },
    get L() {
      return L;
    },
    S,
    tick,
    draw,
    proj,
    mode: () => mode,
    step: (n, d = 1 / 60) => {
      for (let i = 0; i < n; i++) tick(d);
      draw();
    },
  };
  if (self.manual) draw();
  else
    requestAnimationFrame((t) => {
      last = t;
      loop(t);
    });
}
boot();
