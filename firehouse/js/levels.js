// Units, prices, calls and rules, shared by the page and the playtest bot.
const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// type: 0 timber cottage, 1 brick house, 2 shop, 3 tall flats, 4 barn, 5 shed
const KIND = {
  0: { name: 'Cottage', pay: 60, w: 7, d: 6 },
  1: { name: 'Brick house', pay: 90, w: 8.5, d: 6.5 },
  2: { name: 'Shop', pay: 80, w: 8, d: 6 },
  3: { name: 'Flats', pay: 140, w: 8, d: 8 },
  4: { name: 'Barn', pay: 70, w: 8, d: 7.5 },
  5: { name: 'Shed', pay: 30, w: 4, d: 3.6 },
  // boats: a cabin that burns (t = the building it is made of) on a hull of hw by hd that does not
  6: { name: 'Fishing boat', pay: 60, w: 4, d: 5, t: 5, hw: 5.6, hd: 10 },
  7: { name: 'House boat', pay: 80, w: 5, d: 6.4, t: 0, hw: 6.6, hd: 11.5 },
  8: { name: 'Ferry', pay: 130, w: 6.6, d: 11, t: 2, hw: 8.4, hd: 17.5 },
};
self.KIND = KIND;
self.kindOf = (b) => KIND[b.boat || b[0]];
// every kind of unit; each number list is level 1, 2, 3; open = the chapter that brings it to the shop
self.UNITS = {
  crew: {
    name: 'Hose crew',
    short: 'Crew',
    kind: 'crew',
    open: 1,
    cost: [0],
    say: 'Three people. They dig before the fire, spray during it, and carry people out',
    v: [4.2, 5.4, 7],
    half: [1.15, 1.35, 1.7],
    flow: [12, 18, 27],
    cap: [240, 360, 520],
    reach: [12, 14, 16],
    dig: [50, 66, 84],
    tol: [13, 16, 20],
  },
  jumpers: {
    name: 'Smokejumpers',
    short: 'Jumpers',
    kind: 'crew',
    jump: true,
    open: 4,
    cost: [300],
    say: 'Three people who parachute in anywhere, find their own water and stand more heat',
    v: [5.5, 7, 9],
    half: [1.15, 1.3, 1.6],
    flow: [12, 18, 26],
    cap: [190, 280, 400],
    reach: [11, 12.5, 14],
    dig: [46, 60, 78],
    tol: [20, 24, 28],
    self: [15, 22, 31],
  },
  brush: {
    name: 'Brush truck',
    short: 'Brush',
    kind: 'truck',
    off: true,
    open: 1,
    cost: [160, 220, 460],
    say: 'Small and quick. Drives anywhere and picks up lost hikers',
    flow: [15, 23, 34],
    cap: [280, 430, 640],
    reach: [18, 22, 26],
    v: [11, 14, 17],
  },
  engine: {
    name: 'Fire engine',
    short: 'Engine',
    kind: 'truck',
    open: 1,
    cost: [260, 320, 560],
    say: 'The strongest hose, and it reaches tall buildings. Roads only',
    flow: [25, 40, 60],
    cap: [650, 950, 1400],
    reach: [25, 30, 38],
    v: [10, 11, 12],
  },
  // not for sale: waits at the pier on every call in the harbour, and never runs dry
  fireboat: {
    name: 'Fireboat',
    short: 'Fireboat',
    kind: 'truck',
    off: true,
    boat: true,
    cost: [0],
    say: 'All the water in the sea',
    flow: [20, 32, 48],
    cap: [500, 700, 900],
    reach: [20, 24, 28],
    v: [7, 8.5, 10],
  },
  tender: {
    name: 'Water tender',
    short: 'Tender',
    kind: 'truck',
    off: true,
    open: 2,
    cost: [220, 280],
    say: 'A hydrant on wheels. It follows the others, fills them up and sprays what comes close',
    cap: [3000, 6500],
    flow: [12, 22],
    reach: [17, 22],
    v: [10, 13],
  },
  dozer: {
    name: 'Bulldozer',
    short: 'Dozer',
    kind: 'dozer',
    open: 2,
    cost: [240, 320],
    say: 'Digs more than twice as far as a crew, before the fire',
    v: [7, 9.5],
    half: [1.9, 2.5],
    dig: [125, 185],
    tol: 34,
  },
  heli: {
    name: 'Helicopter',
    short: 'Copter',
    kind: 'heli',
    open: 3,
    cost: [420, 520, 900],
    say: 'Reaches any fire in seconds and keeps dropping where you send it',
    kg: [2600, 4300, 6800],
    cool: [15, 13, 10],
    len: [12, 18, 26],
    size: [1, 1.2, 1.4],
  },
  plane: {
    name: 'Tanker plane',
    short: 'Plane',
    kind: 'plane',
    open: 4,
    cost: [650, 850],
    say: 'Swipe to paint a red line that fire will not cross',
    len: [30, 46],
    cool: [24, 15],
  },
};
self.UNIT_ORDER = ['brush', 'engine', 'tender', 'dozer', 'heli', 'plane'];
self.CREW_ORDER = ['crew', 'jumpers'];
self.BAYS = [0, 90, 180, 320, 500, 750]; // what each bay costs to build. Cheap, because only a few units can go to each call
self.ROOMS = [0, 150, 450]; // three crews of three; the price of each new crew
self.TRAIN = [240, 650]; // training makes every crew better at once
// things the whole station shares
self.GEAR = {
  saw: {
    name: 'Chainsaws',
    open: 1,
    cost: [110, 240],
    say: ['Crews and dozers dig a third further, and cut the trees along their lines', 'Two thirds further, and much faster cutting'],
    time: [1.2, 0.4],
    more: [1.33, 1.66],
  },
  tower: {
    name: 'Lookout tower',
    open: 3,
    cost: [220, 480],
    say: [
      'Fires are spotted sooner: smaller, fewer embers, and one second fire never starts',
      'Smaller still, hardly any embers, and two second fires never start',
    ],
    prep: [20, 25, 30],
    size: [1, 0.78, 0.6],
  },
  foam: { name: 'Foam', open: 3, cost: [450], say: ['Water puts out burning buildings and cools tanks twice as well'] },
};
self.GEAR.radio = {
  name: 'Dispatch radio',
  open: 2,
  cost: [280, 750],
  say: ['Bring one more unit to every call', 'Bring two more units to every call'],
};
self.GEAR_ORDER = ['radio', 'saw', 'tower', 'foam'];
// ---------- the player's own hose: works with any hose the player takes over by holding a finger on the screen ----------
// each list starts with level 0. `mul` = how much stronger the water is
self.HERO = {
  power: {
    name: 'Power nozzle',
    cost: [90, 280, 650, 1600],
    mul: [1, 1.6, 2.4, 3.6, 4.8],
    say: ['60% stronger water', 'More than twice the water', 'Over three times the water', 'Nearly five times the water'],
  },
  wide: {
    name: 'Wide spray',
    cost: [110, 260, 560, 1300],
    spread: [1.6, 2.2, 2.9, 3.7, 4.4],
    mul: [1, 1.5, 2.1, 2.9, 3.7],
    say: ['Soak a bigger patch at once', 'Nearly twice as wide', 'A wall of water', 'The widest spray there is'],
  },
  reach: {
    name: 'Long throw',
    cost: [80, 200, 420],
    mul: [1, 1.5, 2, 2.8],
    say: ['Spray from half as far again', 'Spray from twice as far', 'Hit almost anything you can see'],
  },
  blast: {
    name: 'Water blast',
    cost: [150, 340, 700, 1500],
    kg: [0, 1500, 2700, 4600, 6500],
    size: [0, 3, 3.8, 4.8, 5.8],
    cool: [0, 24, 18, 12, 9],
    say: ['One giant splash!', 'Bigger and sooner', 'The biggest splash in town', 'A splash as big as a house'],
  },
};
self.HERO_ORDER = ['power', 'blast', 'wide', 'reach'];
// ---------- the shop: three cards, each with one button that buys the next thing on its list ----------
// A word that comes back is the next level of the same thing. What is not open yet (chapter) is passed over until it is.
self.TRACKS = {
  hose: 'power reach blast wide power foam blast wide reach power blast wide reach power blast wide'.split(' '),
  crews: 'saw crew train tower crew saw jump tower train'.split(' '),
  trucks: 'brush engine radio tender engine dozer brush heli engine heli plane radio tender brush dozer heli plane'.split(' '),
};
const EXTRA = {
  crew: { name: ['Crew 2', 'Crew 3'], cost: ROOMS.slice(1), say: ['Three more firefighters', 'Your third crew'] },
  train: { name: ['Crew training', 'Crew training 2'], cost: TRAIN, say: ['Every crew: stronger and faster', 'The best crews in the country'] },
  jump: { name: ['Smokejumpers'], open: 4, cost: UNITS.jumpers.cost, say: ['Your last crew learns to parachute in'] },
};
const have = (S, k) =>
  HERO[k] ? S.me[k] || 0
  : GEAR[k] ? S.kit[k] || 0
  : k == 'crew' ? S.crews.length - 1
  : k == 'train' ? S.train - 1
  : k == 'jump' ? +S.crews.includes('jumpers')
  : S.bays.reduce((a, b) => Math.max(a, b && b.t == k ? b.l : 0), 0);
// the next thing on a card: { k, l (level), name, say, cost, n (how many steps are done), of }. No cost: nothing to buy now
self.nextStep = (S, track, ch) => {
  const T = TRACKS[track],
    seen = {};
  let n = 0,
    next = null,
    shut = null;
  for (const k of T) {
    const l = (seen[k] = (seen[k] || 0) + 1);
    if (have(S, k) >= l) {
      n++;
      continue;
    }
    if (next || seen['!' + k]) continue;
    const line = { brush: 'Small and quick', engine: 'The strongest hose', tender: 'A hydrant on wheels', dozer: 'Digs very long lines', heli: 'Drops water anywhere', plane: 'Paints a line fire hates', radio: 'Send one more unit', saw: 'Dig longer lines', tower: 'Spot fires while small', foam: 'Water works twice as well' }[k];
    const d = HERO[k] || GEAR[k] || EXTRA[k] || UNITS[k],
      open = HERO[k] ? (l > 3 ? 5 : 1) : d.open || 1,
      unit = !!UNITS[k] && !EXTRA[k],
      empty = S.bays.includes(null),
      q = {
        k,
        l,
        open,
        name: Array.isArray(d.name) ? d.name[l - 1] : d.name + (l > 1 ? ' ' + l : ''),
        say: l == 1 && line ? line : UNITS[k] && !EXTRA[k] ? 'Stronger and faster' : GEAR[k] ? line + (k == 'radio' ? ' again' : ', even better') : d.say[l - 1],
        cost: d.cost[l - 1] + (unit && l == 1 && !empty ? BAYS[Math.min(S.bays.length, BAYS.length - 1)] : 0),
      };
    if (open > ch) {
      seen['!' + k] = 1; // and its higher levels
      if (!shut || open < shut.open) shut = q;
    } else next = q;
  }
  return { ...(next || (shut ? { ...shut, cost: undefined } : {})), n, of: T.length };
};
self.takeStep = (S, q) => {
  const { k, l } = q;
  if (HERO[k]) S.me[k] = l;
  else if (GEAR[k]) S.kit[k] = l;
  else if (k == 'crew') S.crews.push('crew');
  else if (k == 'train') S.train++;
  else if (k == 'jump') S.crews[S.crews.length - 1] = 'jumpers';
  else if (l > 1) S.bays.filter((b) => b && b.t == k).sort((a, b) => b.l - a.l)[0].l = l;
  else if (S.bays.includes(null)) S.bays[S.bays.indexOf(null)] = { t: k, l: 1 };
  else S.bays.push({ t: k, l: 1 });
};
// ---------- ranks: every call counts towards the next one, won or not, and each brings something new to the station ----------
self.RANKS = [
  ['Rookie'],
  ['Helper', 'flag', 'A flag'],
  ['Firefighter', 'dog', 'A fire dog'],
  ['Hose hero', 'flowers', 'Flower beds'],
  ['Truck driver', 'bell', 'The fire bell'],
  ['Rescue star', 'table', 'A picnic table'],
  ['Engineer', 'puppy', 'A puppy'],
  ['Team leader', 'hoop', 'A basketball hoop'],
  ['Lieutenant', 'apples', 'An apple tree'],
  ['Captain', 'fountain', 'A fountain'],
  ['Senior captain', 'lights', 'Party lights'],
  ['Fire marshal', 'cat', 'The station cat'],
  ['Wildfire boss', 'swing', 'A swing'],
  ['City boss', 'pond', 'A duck pond'],
  ['Battalion chief', 'old', 'An old steam engine'],
  ['Division chief', 'house', 'A tree house'],
  ['Deputy chief', 'slide', 'A water slide'],
  ['Assistant chief', 'balloon', 'A hot air balloon'],
  ['Fire chief', 'statue', 'A golden statue'],
  ['Legend', 'rainbow', 'A rainbow'],
];
self.rankXp = (r) => Math.round((11.6 * (r - 1) ** 2) / 5) * 5; // what rank r (1 to 20) takes in all
self.rankOf = (xp) => {
  let r = 1;
  while (r < RANKS.length && xp >= rankXp(r + 1)) r++;
  return r;
};
self.callXp = (won, stars, extra) => (won ? 10 + 5 * stars + (extra == 2 ? 10 : 0) : 5);
// ---------- dispatch: crew 1 always goes, and the size of the fire says how many more may come ----------
self.alarms = (C) => Math.min(6, 1 + (((C.h || 0) / 4) | 0));
self.dispatchCap = (C, kit) => Math.max(1, alarms(C) + ((kit && kit.radio) || 0) - (C.less || 0));
// how well a unit suits a call: 0 = no use there, 1 = meh, 2 = fine, 3 = just right, and a few words why
self.suits = (C, t) => {
  const town = C.kind == 'city' || C.kind == 'depot' || C.kind == 'harbour',
    digs = !town && !!C.front && C.kind != 'house',
    folk = C.folk ? (C.folk.own || 0) + (C.folk.near || 0) + (C.folk.lost || 0) : 0,
    tall = C.homes.includes(3);
  if (t == 'crew') return folk > 1 ? [3, 'Carries people out'] : digs ? [2, 'Digs and sprays'] : [2, 'One more hose'];
  if (t == 'jumpers') return C.wild ? [3, 'Lands anywhere'] : folk > 1 ? [3, 'Carries people out'] : [2, 'Digs and sprays'];
  if (t == 'brush') return C.folk && C.folk.lost ? [3, 'Finds lost people fast'] : C.wild ? [3, 'Needs no road'] : town ? [1, C.kind == 'harbour' ? 'Small hose' : 'Small hose for a town'] : [2, 'Quick, goes anywhere'];
  if (t == 'engine') return C.wild ? [0, 'No road: too slow'] : tall ? [3, 'Reaches tall buildings'] : town || C.kind == 'house' ? [3, 'Strongest hose'] : [2, 'Strong, stays on the road'];
  if (t == 'tender') return C.hydN === 0 ? [3, 'No hydrants there!'] : C.wild ? [2, 'Water is far away'] : [1, 'Hydrants are close'];
  if (t == 'dozer') return !digs ? [0, 'Nothing to dig there'] : C.front >= 20 ? [3, 'Wide fire: long lines'] : [2, 'Digs long lines'];
  if (t == 'heli') return C.wild || C.steep || tall ? [3, 'Gets there from above'] : [2, 'Drops water anywhere'];
  if (t == 'plane') return !C.front || C.kind == 'house' || town ? [0, 'No grass to paint'] : C.front >= 24 ? [3, 'Stops a wide fire'] : [2, 'Paints a red line'];
  return [1, ''];
};
// ---------- the campaign ----------
// kind: wild (a grass fire is coming), house (a building is already burning), city (streets, no digging), depot (tanks), camp (people lost outdoors)
// h = how hard; goals: the first one clears the call, the other two are extra stars
const G = {
  half: 'Save at least half the buildings',
  all: 'Save every building',
  folk: 'Get everybody out',
  calm: 'No crew gets trapped',
  own: 'Save the burning building too',
  tanks: 'No tank blows up',
  trees: 'Keep the trees standing',
};
// where a call is: it decides how the map is laid out and what it looks like (scene.js, dress)
self.PLACES = {
  farm: { name: 'Countryside', badge: ['Farm hand', 'Field hero', 'Harvest hero'] },
  forest: { name: 'Deep forest', badge: ['Ranger', 'Smoke spotter', 'Forest hero'] },
  city: { name: 'The city', badge: ['Street hero', 'Ladder hero', 'Skyline hero'] },
  town: { name: 'The town', badge: ['Good neighbor', 'Block captain', 'Town hero'] },
  harbour: { name: 'The harbor', badge: ['Deckhand', 'First mate', 'Sea captain'] },
};
self.PLACE_ORDER = ['farm', 'forest', 'city', 'town', 'harbour'];
self.placeOf = (C) =>
  C.place || (C.kind == 'harbour' ? 'harbour' : C.kind == 'city' || C.kind == 'depot' ? 'city' : C.grid ? 'town' : C.kind == 'camp' || (C.wild && (C.woods || 0) > 2) ? 'forest' : 'farm');
// calls won in one place earn its three badges
self.BADGE_AT = [3, 10, 25];
self.BADGE_PAY = [50, 150, 400];
self.badgeOf = (n) => BADGE_AT.filter((k) => n >= k).length;
self.goalText = (g, C) => (C && C.kind == 'harbour' ? goalText_(g).replace('building', 'boat') : goalText_(g));
const goalText_ = (g) =>
  g[0] == 'time'
    ? `Fire out in ${Math.floor(g[1] / 60)}:${String(g[1] % 60).padStart(2, '0')}`
    : g[0] == 'trees'
      ? `Keep ${g[1]} trees standing`
      : g[0] == 'tank'
        ? `Lose no more than ${g[1]} tanks`
        : g[0] == 'save'
          ? `Save at least ${g[1]} buildings`
          : g[0] == 'one'
            ? 'Save the home'
            : G[g[0]];
self.CHAPTERS = [
  { name: 'Small town', stars: 0, say: 'Grass fires, a kitchen, and a boat' },
  { name: 'Farm country', stars: 7, say: 'Dry fields, turning wind, water far away' },
  { name: 'The city', stars: 16, say: 'Tall buildings, people inside, and the fuel dock' },
  { name: 'Deep forest', stars: 26, say: 'Thick woods, no roads, people to find' },
  { name: 'Fire season', stars: 37, say: 'Everything at once' },
];
const LEVELS = [
  // 1: small town
  {
    name: 'Grass fire',
    kind: 'wild',
    h: 0,
    front: 6,
    homes: [0],
    wind: [0, 1, 3.2],
    dry: 0.95,
    brush: 0,
    woods: 0,
    seed: 31,
    goals: [['one'], ['time', 60], ['trees', 5]],
    tip: 'crew',
    sure: 1, // the first lesson: the fire always starts upwind of the home, so that a line in front of it works
    say: 'Draw a line in front of the fire so your crew digs up the grass. Then hold your finger on the flames to spray!',
  },
  {
    name: 'Back fence',
    kind: 'wild',
    h: 1,
    front: 9,
    homes: [0, 5],
    wind: [0.35, 1, 3.8],
    dry: 1,
    brush: 1,
    woods: 0,
    seed: 1017,
    goals: [['half'], ['all'], ['time', 25]],
    tip: 'crew',
    say: 'Two buildings, one crew. Which do you dig round first?',
  },
  {
    name: 'Kitchen fire',
    kind: 'house',
    h: 1,
    homes: [0, 0, 5],
    burn: 1,
    folk: { own: 2 },
    wind: [0.3, 1, 3.2],
    dry: 0.9,
    brush: 1,
    woods: 0,
    seed: 2101,
    goals: [['half'], ['own'], ['time', 60]],
    tip: 'crew',
    say: 'The house is already burning. Your crew gets the people out. You put out the flames!',
  },
  {
    name: 'Barn road',
    kind: 'wild',
    h: 3,
    embers: 1,
    gap: 14,
    front: 13,
    homes: [0, 4, 5],
    wind: [-0.45, 1, 4.2],
    dry: 1,
    brush: 2,
    woods: 1,
    seed: 2010,
    goals: [['half'], ['all'], ['time', 35]],
    tip: 'brush',
    say: 'An ember glows before it catches. Wet it in time.',
  },
  {
    name: 'Boat fire',
    kind: 'harbour',
    h: 4,
    homes: [6, 7, 6],
    burn: 1,
    oil: 1,
    later: [20],
    folk: { own: 1 },
    wind: [0.3, 1, 3.4],
    seed: 3071,
    goals: [['half'], ['all'], ['time', 75]],
    tip: 'engine',
    say: 'A boat is burning at the pier! You get a fireboat, with all the water in the sea.',
  },
  // 2: farm country
  {
    name: 'Shifting wind',
    kind: 'wild',
    h: 5,
    embers: 2,
    gap: 14,
    front: 20,
    homes: [0, 0, 2, 4],
    wind: [-0.7, 1, 5],
    shift: [[16, 0.8, 1, 5.4]],
    dry: 1.1,
    brush: 3,
    woods: 1,
    seed: 4031,
    goals: [['half'], ['all'], ['time', 45]],
    tip: 'brush',
    say: 'The wind will turn while you fight.',
  },
  {
    name: 'Hay barn',
    kind: 'house',
    h: 5,
    homes: [4, 0, 4, 5],
    burn: 1,
    folk: { own: 1 },
    hay: 1,
    wind: [0.5, 1, 4.6],
    dry: 1.15,
    brush: 2,
    woods: 0,
    seed: 5203,
    goals: [['half'], ['all'], ['time', 150]],
    tip: 'brush',
    say: 'A barn is burning in dry hay. Stop it before the fields go.',
  },
  {
    name: 'Deep woods',
    kind: 'wild',
    h: 7,
    place: 'forest',
    thick: 1,
    embers: 2,
    gap: 14,
    front: 22,
    homes: [0, 5, 0, 5],
    hydN: 0,
    wind: [0.4, 1, 5],
    dry: 1.1,
    brush: 2,
    woods: 4,
    seed: 6304,
    goals: [['half'], ['all'], ['time', 55]],
    tip: 'tender',
    say: 'Burning trees are tall and hot. No hydrants here, so a water tender helps.',
  },
  {
    name: 'Wide open',
    kind: 'wild',
    h: 8,
    embers: 2,
    gap: 13,
    front: 30,
    hay: 1,
    homes: [0, 4, 0, 5, 4],
    wind: [0, 1, 5.6],
    dry: 1.2,
    brush: 1,
    woods: 0,
    seed: 7405,
    goals: [['half'], ['all'], ['calm']],
    tip: 'dozer',
    say: 'A fire as wide as the valley. Long lines stop it.',
  },
  {
    name: 'Harvest fire',
    kind: 'wild',
    h: 9,
    embers: 3,
    gap: 12,
    front: 26,
    hay: 1,
    homes: [0, 1, 4, 0, 4, 5],
    fires: 2,
    wind: [-0.3, 1, 5.8],
    shift: [[20, 0.7, 1, 6]],
    waves: 2,
    dry: 1.25,
    brush: 3,
    woods: 1,
    gas: 1,
    seed: 8506,
    goals: [['save', 3], ['all'], ['time', 95]],
    tip: 'dozer',
    say: 'Two fires, and more coming from the side.',
  },
  // 3: the city
  {
    name: 'Corner shop',
    kind: 'city',
    plan: 'cross',
    h: 7,
    homes: [2, 1, 0, 1],
    leak: 1,
    burn: 1,
    folk: { own: 2 },
    wind: [0.3, 1, 3],
    seed: 9107,
    goals: [['half'], ['all'], ['time', 60]],
    tip: 'engine',
    say: 'The gas pipe is broken! Water alone will not put out blue flames. Shut off the gas first.',
  },
  {
    name: 'Row houses',
    kind: 'city',
    h: 7,
    homes: [0, 0, 0, 0, 0, 0],
    burn: 1,
    folk: { own: 2, near: 2 },
    wind: [-0.2, 1, 4],
    later: [26],
    seed: 9208,
    goals: [['half'], ['all'], ['time', 130]],
    tip: 'engine',
    say: 'Timber houses wall to wall. Get people out, then hold the gaps.',
  },
  {
    name: 'Gas station',
    kind: 'depot',
    h: 9,
    tanks: 5,
    homes: [2, 1, 0, 2],
    leak: 1,
    burn: 1,
    folk: { own: 1 },
    wind: [0.3, 1, 4],
    later: [24],
    seed: 9309,
    goals: [['half'], ['tanks'], ['all']],
    tip: 'foam',
    say: 'Every tank you keep cool is money. Every one you lose is a bang.',
  },
  {
    name: 'Tall flats',
    kind: 'city',
    plan: 'park',
    h: 11,
    homes: [3, 1, 3, 2, 1],
    burn: 1,
    folk: { own: 4, near: 2 },
    wind: [0.2, 1, 4.4],
    later: [22, 46],
    seed: 9410,
    night: 1,
    goals: [['half'], ['all'], ['own']],
    tip: 'engine',
    say: 'Four people upstairs. Only engines and helicopters reach the roof.',
  },
  {
    name: 'Fuel dock',
    kind: 'harbour',
    h: 11,
    tanks: 5,
    oil: 2,
    homes: [7, 6, 8, 6, 7],
    burn: 2,
    folk: { own: 2 },
    wind: [-0.3, 1, 5],
    later: [30],
    seed: 9511,
    goals: [['half'], ['all'], ['tank', 1]],
    tip: 'foam',
    say: 'Burning oil floats between the boats. Keep the fuel tanks cool!',
  },
  // 4: back country
  {
    name: 'Lost hikers',
    kind: 'camp',
    h: 9,
    wild: 1,
    place: 'forest',
    thick: 1,
    embers: 2,
    gap: 14,
    front: 22,
    homes: [5, 0, 5],
    folk: { lost: 3 },
    air: 20,
    wind: [0.3, 1, 5],
    dry: 1.15,
    brush: 3,
    woods: 2,
    seed: 10112,
    goals: [['folk'], ['all'], ['time', 62]],
    tip: 'jumpers',
    say: 'Three hikers in the path of the fire. Reach them first.',
  },
  {
    name: 'Steep hill',
    kind: 'wild',
    h: 10,
    wild: 1,
    place: 'forest',
    thick: 1,
    steep: 2.2,
    embers: 2,
    gap: 13,
    front: 26,
    homes: [0, 0, 5, 0],
    wind: [-0.5, 1, 5.4],
    shift: [[18, 0.5, 1, 6]],
    waves: 1,
    dry: 1.2,
    brush: 3,
    woods: 3,
    seed: 10213,
    goals: [['save', 3], ['all'], ['time', 70]],
    tip: 'heli',
    say: 'Fire runs uphill, and there is no road.',
  },
  {
    name: 'Campground',
    kind: 'camp',
    h: 12,
    wild: 1,
    place: 'forest',
    thick: 1,
    hydN: 0,
    embers: 3,
    gap: 12,
    front: 24,
    homes: [5, 5, 5, 0],
    folk: { lost: 2, near: 3 },
    wind: [0.4, 1, 5.4],
    waves: 1,
    dry: 1.2,
    brush: 3,
    woods: 4,
    seed: 10314,
    goals: [['folk'], ['all'], ['time', 95]],
    tip: 'jumpers',
    say: 'Campers in the cabins and on the trail, and no water at all.',
  },
  {
    name: 'Pine valley',
    kind: 'wild',
    h: 12,
    wild: 1,
    place: 'forest',
    thick: 1,
    embers: 3,
    gap: 12,
    front: 30,
    homes: [0, 1, 0, 5, 0],
    wind: [0, 1, 5.8],
    waves: 2,
    dry: 1.25,
    brush: 3,
    woods: 6,
    seed: 10415,
    goals: [['save', 4], ['all'], ['time', 80]],
    tip: 'saw',
    say: 'Pines throw fire over any line. Cut them, or paint a red line.',
  },
  {
    name: 'Canyon',
    kind: 'camp',
    h: 14,
    wild: 1,
    place: 'forest',
    thick: 1,
    steep: 2.4,
    embers: 4,
    gap: 11,
    front: 30,
    homes: [0, 0, 5, 1, 5],
    folk: { lost: 3, near: 2 },
    fires: 2,
    waves: 2,
    wind: [-0.4, 1, 6.2],
    shift: [[22, 0.8, 1, 6.4]],
    dry: 1.3,
    brush: 4,
    woods: 4,
    seed: 10516,
    goals: [['folk'], ['all'], ['calm']],
    tip: 'plane',
    say: 'Fire on two sides, people in the middle.',
  },
  // 5: fire season
  {
    name: 'Red flag day',
    kind: 'wild',
    h: 16,
    embers: 4,
    gap: 11,
    front: 32,
    homes: [0, 1, 2, 0, 4, 5],
    wind: [0.5, 1, 6.8],
    shift: [
      [15, -0.8, 1, 7],
      [36, 0.8, 1, 7.2],
    ],
    waves: 3,
    dry: 1.35,
    brush: 4,
    woods: 3,
    gas: 2,
    seed: 11117,
    goals: [['save', 4], ['all'], ['time', 100]],
    tip: 'plane',
    say: 'Hot, dry, and the wind keeps turning.',
  },
  {
    name: 'Fire in the town',
    kind: 'wild',
    h: 17,
    town: 1,
    grid: 1,
    embers: 4,
    gap: 11,
    front: 32,
    homes: [0, 1, 0, 2, 0, 1, 0, 0],
    folk: { near: 4 },
    wind: [-0.4, 1, 6.4],
    waves: 2,
    dry: 1.3,
    brush: 3,
    woods: 3,
    gas: 2,
    seed: 11218,
    goals: [['save', 5], ['folk'], ['all']],
    tip: 'heli',
    say: 'The forest fire has reached the first gardens. Save the town!',
  },
  {
    name: 'Old town',
    kind: 'city',
    plan: 'cross',
    h: 16,
    homes: [0, 2, 0, 0, 1, 0, 3, 0],
    leak: 1,
    burn: 3,
    folk: { own: 3, near: 3 },
    wind: [0.5, 1, 6.4],
    later: [18, 36, 54],
    seed: 11319,
    night: 1,
    goals: [['save', 4], ['folk'], ['all']],
    tip: 'engine',
    say: 'Two fires in the oldest streets, and a strong wind.',
  },
  {
    name: 'Harbor on fire',
    kind: 'harbour',
    h: 18,
    tanks: 6,
    oil: 4,
    homes: [8, 7, 6, 7, 8, 6],
    burn: 2,
    folk: { own: 2, near: 2 },
    wind: [0.3, 1, 6],
    later: [24, 46],
    seed: 11420,
    night: 1,
    goals: [['half'], ['folk'], ['tank', 2]],
    tip: 'foam',
    say: 'Two ferries, six fuel tanks, and oil burning on the water.',
  },
  {
    name: 'Firestorm',
    kind: 'wild',
    grid: 1,
    h: 23,
    embers: 6,
    gap: 9,
    front: 34,
    homes: [1, 0, 2, 0, 1, 0, 4, 0],
    folk: { near: 4 },
    fires: 3,
    waves: 3,
    steep: 1.7,
    wind: [0, 1, 7.8],
    shift: [
      [14, 0.9, 1, 8],
      [32, -0.9, 1, 8],
      [52, 0.6, 1, 8.2],
    ],
    dry: 1.5,
    brush: 5,
    woods: 4,
    gas: 3,
    seed: 11521,
    night: 1,
    goals: [['save', 4], ['folk'], ['all']],
    tip: 'plane',
    say: 'The big one. Everything you have.',
  },
];
// extra rounds of fire coming over the edge, 9 seconds apart, on every grass fire but the first; the time goals make room for them
self.SURGE = self.SG_ ?? 1;
LEVELS.forEach((l, i) => {
  // plenty of embers to chase with the hose
  if (l.front && l.h > 2) {
    l.embers = Math.round(((l.embers || 0) + 1) * 1.5);
    l.gap = (l.gap || 14) / 1.5;
  }
  if (l.front && l.h) l.goals = l.goals.map((g) => (g[0] == 'time' ? [g[0], g[1] + SURGE * 9] : g));
  l.n = i;
  l.ch = ((i / 5) | 0) + 1;
  l.id = i;
});
self.LEVELS = LEVELS;
// ---------- the night shift: calls made up on the spot, each harder than the one before ----------
self.shiftCall = (k, seed, at) => {
  const r = rng(seed * 7919 + k * 977 + 5),
    pick = (a) => a[(r() * a.length) | 0],
    h = 5 + k * 2,
    pool = { farm: ['wild', 'wild', 'house'], forest: ['wild', 'camp'], city: ['city', 'city', 'depot'], town: ['wild'], harbour: ['harbour'] },
    kind = pick(at ? pool[at] : k < 2 ? ['wild', 'wild', 'house', 'harbour'] : ['wild', 'wild', 'house', 'city', 'depot', 'camp', 'harbour', 'harbour']),
    where = at || (kind == 'wild' && r() < 0.35 ? 'town' : null),
    hm = Math.min(1, h / 18),
    n = Math.min(kind == 'city' ? 8 : 6, (kind == 'house' ? 3 : 4) + ((h / 6) | 0)),
    w = 4.2 + h * 0.18 + r(),
    shift = [];
  for (let i = 0, q = 12 + r() * 6; i < (kind == 'wild' || kind == 'camp' ? Math.min(4, (h / 5) | 0) : 0); i++) {
    const a = (r() - 0.5) * 2.2;
    shift.push([q, Math.sin(a), Math.cos(a), w + r() * 0.8]);
    q += 13 + r() * 8;
  }
  const T = {
      wild: [0, 1, 0, 4, 2, 5],
      house: [0, 4, 0, 5, 1, 0],
      city: [0, 1, 2, 0, 3, 0, 1, 2],
      depot: [2, 1, 2, 3, 1, 2],
      camp: [5, 0, 5, 0, 1, 5],
      harbour: [6, 7, 6, 8, 7, 6],
    }[kind].slice(0, where == 'town' ? 6 : n),
    wild = kind == 'camp' || at == 'forest' || (kind == 'wild' && !where && r() < 0.3),
    c = {
      n: 100 + k,
      shift: shift.length ? shift : undefined,
      kind,
      h,
      wild,
      homes: T,
      wind: [r() * 1.2 - 0.6, 1, Math.min(8.4, w)],
      dry: Math.min(1.6, 1 + h * 0.03),
      front: Math.min(34, 14 + h * 1.4),
      embers: Math.min(6, (h / 3) | 0),
      gap: Math.max(9, 15 - h * 0.3),
      fires: 1 + (h > 9) + (h > 18),
      waves: (h > 8) + (h > 17),
      brush: 2 + ((r() * 3) | 0),
      woods: 1 + ((r() * 4) | 0),
      steep: 1 + r() * Math.min(1.6, h * 0.12),
      gas: (r() * Math.min(4, h / 4)) | 0,
      hay: r() < 0.25,
      hydN: r() < 0.2 ? 0 : undefined,
      night: r() < 0.45,
      seed: (((seed * 131 + k * 7717) % 99991) + 99991) % 99991 + 500,
      shiftNo: k + 1,
    };
  if (where == 'town') Object.assign(c, { grid: 1, town: 1, homes: h > 14 ? [0, 1, 0, 2, 0, 1, 0, 0] : [0, 1, 0, 0, 2, 0], wild: false, hay: false, steep: 1 });
  if (kind == 'camp' || at == 'forest') Object.assign(c, { place: 'forest', thick: 1, woods: Math.max(3, c.woods), hay: false });
  if (kind == 'city' && r() < 0.6) c.plan = r() < 0.5 ? 'cross' : 'park';
  if (kind == 'house' || kind == 'city' || kind == 'depot' || kind == 'harbour') {
    Object.assign(c, { burn: 1 + (h > 12), folk: { own: 1 + ((h / 5) | 0), near: h > 10 ? 2 : 0 }, front: 0, fires: 0, embers: 0, waves: 0, gas: 0 });
    if (kind == 'depot') c.tanks = 4 + Math.min(8, (h / 2) | 0);
    if (kind == 'harbour') (c.oil = Math.min(4, (h / 6) | 0)), (c.tanks = h > 8 ? 4 : 0), (c.hydN = undefined);
    if (kind != 'house') c.later = Array.from({ length: Math.min(4, (h / 6) | 0) }, (_, i) => 24 + i * Math.max(14, 24 - h * 0.4));
  }
  if (kind == 'camp') c.folk = { lost: 2 + (h > 10), near: h > 8 ? 2 : 0 };
  c.name = {
    wild: wild ? 'Far ridge' : c.hay ? 'Dry fields' : 'Brush fire',
    house: 'House fire',
    city: 'City fire',
    depot: 'Tank fire',
    camp: 'People missing',
    harbour: h > 9 ? 'Ferry fire' : 'Boat fire',
  }[kind];
  if (where == 'town') c.name = 'Town in danger';
  else if (at == 'forest' && kind == 'wild') c.name = 'Deep woods';
  c.goals = [c.folk && c.folk.lost ? ['folk'] : ['half'], ['all'], kind == 'depot' ? ['tank', 2] : ['calm']];
  c.tip = { wild: 'dozer', house: 'crew', city: 'engine', depot: 'foam', camp: 'jumpers', harbour: 'engine' }[kind];
  c.say = 'Night shift. Clear the first goal to keep going.';
  return c;
};
// ---------- extra calls: made up on the spot around where the player is in the campaign, with a twist. 1 = extra, 2 = tough ----------
self.TWISTS = {
  storm: ['Storm wind', (C) => ((C.wind[2] = Math.min(8.8, C.wind[2] + 1.6)), (C.shift = C.shift && C.shift.map((s) => [s[0], s[1], s[2], s[3] + 1.2])))],
  night: ['At night', (C) => (C.night = true)],
  dry: ['No hydrants', (C) => (C.hydN = 0)],
  less: ['One unit less', (C) => (C.less = 1)],
  gas: ['Gas tanks', (C) => (C.gas = (C.gas || 0) + 2)],
  hay: ['Hay bales', (C) => (C.hay = true)],
  oil: ['Oil on the water', (C) => (C.oil = (C.oil || 0) + 2)],
  leak: ['Gas leak', (C) => (C.leak = 1)],
  people: ['Full house', (C) => (C.folk.own += 2)],
};
// an extra call takes you to a place of its own; the page picks the seeds so that the three offers are in three places
self.extraPlace = (level, seed) => PLACE_ORDER[(((seed * 31 + level * 7) % 5) + 5) % 5];
// hard = how many tough ones were won so far: each makes the next a little harder
self.extraCall = (level, h, seed, hard = 0) => {
  const r = rng(seed * 613 + level),
    C = shiftCall(Math.max(-1, Math.round((h - 5 + (level > 1 ? 5 + Math.min(16, hard * 0.7) : 0)) / 2)), seed, extraPlace(level, seed)),
    grass = !!C.front,
    can = ['storm', 'night', ...(C.kind == 'harbour' ? ['oil'] : C.wild || C.hydN === 0 ? [] : ['dry']), ...(alarms(C) > 1 ? ['less'] : []), ...(grass ? ['gas', 'hay'] : []), ...(C.folk && C.folk.own ? ['people'] : []), ...(canLeak(C) ? ['leak'] : [])];
  delete C.shiftNo;
  C.night = false;
  C.hay = C.hay && !grass;
  C.twists = [];
  for (let i = 0; i < level; i++) {
    const k = can.splice((r() * can.length) | 0, 1)[0];
    TWISTS[k][1](C);
    C.twists.push(TWISTS[k][0]);
  }
  C.extra = level;
  C.seed0 = seed;
  C.id = 'x' + level + '-' + seed;
  C.pays = level > 1 ? 0.8 : 0.4; // made-up calls pay well by themselves; this keeps the shop interesting for longer
  C.say = level > 1 ? 'A tough one, for double pay. Win it, and the next is tougher!' : 'Somebody needs help!';
  return C;
};
// gas needs a burning building on dry land, and a player who has met it in chapter 3
const canLeak = (C) => !!C.burn && C.kind != 'harbour' && !C.leak && C.h >= 8;
// ---------- gold helmets: every call that has all three stars comes back once more, harder and with a twist. Winning it is enough ----------
self.goldCall = (C) => {
  const grass = !!C.front,
    // the twist is always the same for the same call, and the order goes round so that neighbours differ
    can = ['storm', ...(C.night ? [] : ['night']), ...(canLeak(C) ? ['leak'] : []), ...(C.folk && C.folk.own ? ['people'] : []), ...(grass && !C.hay ? ['hay'] : []), ...(grass && !C.gas ? ['gas'] : [])],
    k = can[(C.id * 7 + 3) % can.length],
    G = { ...C, id: 'g' + C.id, of: C.id, extra: 3, pays: 0.6, h: C.h + 5, wind: [...C.wind], shift: C.shift && C.shift.map((s) => [...s]), folk: C.folk && { ...C.folk }, sure: 0 };
  TWISTS[k][1](G);
  G.twists = [TWISTS[k][0]];
  G.say = 'You know this one. Now it is harder: ' + TWISTS[k][0].toLowerCase() + '. Win it for the gold helmet!';
  return G;
};
// ---------- today's call: the same for everybody on the same day, and everybody gets the same team, so that times can be compared ----------
const TEAMS = {
  farm: { crews: ['crew', 'crew'], train: 2, bays: [{ t: 'brush', l: 2 }, { t: 'dozer', l: 1 }], me: { power: 2, wide: 1, reach: 1 } },
  forest: { crews: ['crew', 'jumpers'], train: 2, bays: [{ t: 'heli', l: 2 }, { t: 'brush', l: 2 }], me: { power: 2, wide: 2, reach: 1 } },
  city: { crews: ['crew', 'crew'], train: 2, bays: [{ t: 'engine', l: 2 }, { t: 'heli', l: 1 }], me: { power: 2, wide: 1, reach: 2 } },
  town: { crews: ['crew', 'crew'], train: 2, bays: [{ t: 'engine', l: 2 }, { t: 'heli', l: 2 }], me: { power: 2, wide: 2, reach: 1 } },
  harbour: { crews: ['crew', 'crew'], train: 2, bays: [{ t: 'engine', l: 2 }], me: { power: 2, wide: 1, reach: 1, blast: 1 } },
};
self.dayNo = (d = new Date()) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5);
self.dailyCall = (day) => {
  const at = PLACE_ORDER[((day * 3) % 5 + 5) % 5],
    C = shiftCall([0, 1, 2, 0, 1, 3, 2][((day % 7) + 7) % 7], day * 17 + 5, at);
  delete C.shiftNo;
  C.extra = 4;
  C.day = day;
  C.id = 'd' + day;
  C.pays = 0.4;
  C.roll = (((day * 0.6180339) % 1) + 1) % 1; // nothing about it is left to chance
  C.team = { kit: {}, ...TEAMS[at] };
  C.goals = [C.goals[0], ['all'], ['time', C.front ? 140 : 75]];
  C.say = 'Everybody gets this call today, with the same team. Who is the fastest?';
  return C;
};
// ---------- older saves ----------
// a rank for players from before there were ranks
self.upgradeRank = (S) => {
  // calls won in each place, for the badges
  if (!S.won) {
    S.won = {};
    for (const C of LEVELS) if ((S.stars || {})[C.id] & 1) S.won[placeOf(C)] = (S.won[placeOf(C)] || 0) + 1;
  }
  if (S.xp === undefined) S.xp = Object.values(S.stars || {}).reduce((a, m) => a + 10 + 5 * ((m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1)), 0) + ((S.shiftBest || 0) * 15);
  return S;
};
self.upgradeSave = (o) => {
  const g = o.gear || { crew: 1 },
    b = [],
    k = {};
  let m = o.money || 0;
  b.push({ t: 'crew', l: Math.min(3, g.crew || 1) });
  if ((g.crew || 1) > 3) m += 620;
  if (g.truck) {
    b.push({ t: g.truck > 1 ? 'brush' : 'engine', l: Math.max(1, Math.min(3, g.truck - 1)) });
    if (g.truck > 3) m += 1100;
  }
  const T = [110, 300, 700];
  for (let i = 0; i < Math.min(2, g.tank || 0); i++) m += T[i];
  if (g.tank > 2) k.foam = 1;
  for (const t of ['heli', 'dozer', 'plane']) if (g[t]) b.push({ t, l: g[t] });
  for (const t of ['saw', 'tower', 'torch']) if (g[t]) k[t] = g[t];
  const n = Math.max(2, b.length);
  while (b.length < n) b.push(null);
  return { ...o, money: m, bays: b, kit: k, gear: undefined };
};
self.upgradeBays = (o) => {
  const C = [],
    B = [];
  let m = o.money || 0,
    best = 1,
    spent = 0,
    top = 0;
  for (const b of o.bays || []) {
    if (b && (b.t == 'crew' || b.t == 'jumpers')) {
      const u = b.t == 'crew' ? [0, 180, 420] : [0, 380, 800],
        q = u.slice(1, b.l).reduce((a, c) => a + c, 0);
      C.push(b.t);
      best = Math.max(best, b.l);
      spent += q;
      top = Math.max(top, q);
      if (C.length > 1) B.push(null);
    } else B.push(b);
  }
  m += spent - top;
  while (C.length < 2) C.push(null);
  if (!B.length) B.push(null);
  return { ...o, money: m, crews: C, train: best, bays: B };
};
// nine crews became three; the others are paid back, and the campaign opens as far as the old game had got
self.upgradeCampaign = (o) => {
  const had = (o.crews || []).filter(Boolean),
    R = [0, 0, 80, 140, 220, 340, 500, 750, 1100],
    keep = had
      .slice()
      .sort((a, b) => (b == 'jumpers') - (a == 'jumpers'))
      .slice(0, 3),
    rest = had.slice();
  for (const k of keep) rest.splice(rest.indexOf(k), 1);
  let m = (o.money || 0) + ((o.kit || {}).torch ? 220 : 0);
  for (const t of rest) m += t == 'jumpers' ? 260 : 110;
  for (let i = 3; i < (o.crews || []).length; i++) m += R[i];
  if (!keep.length) keep.push('crew');
  if (!keep.includes('crew') && keep.length < 3) keep.push('crew');
  const bays = (o.bays || []).map((b) => (b && UNITS[b.t] ? { t: b.t, l: Math.min(b.l, UNITS[b.t].cost.length) } : null));
  while (!bays.length) bays.push(null);
  return {
    money: Math.round(m),
    crews: keep.sort((a, b) => (a == 'jumpers') - (b == 'jumpers')),
    train: o.train || 1,
    bays: bays.slice(0, 6),
    kit: { ...(o.kit || {}), torch: 0 },
    stars: {},
    skip: Math.max(1, Math.min(4, 1 + (((o.next || 0) / 6) | 0))),
    shift: null,
    shiftBest: 0,
  };
};
// ---------- lay out one call; returns everything the page needs to draw it. All of it fits on one screen ----------
self.buildCall = (E, C) => {
  const sea = C.kind == 'harbour',
    city = C.kind == 'city' || C.kind == 'depot' || sea,
    N = C.homes.length,
    r = rng(C.seed);
  let W = [34, 37, 40, 43, 45, 46, 46, 46][Math.min(7, N - 1)],
    H = W * 1.52;
  if (C.kind == 'house') (W = Math.max(38, W - 2)), (H = W * 1.42);
  // city: two rows of buildings, wall to wall, along a straight street
  let plan = null;
  const gapAt = [];
  if (city) {
    const col = [[], []],
      len = [0, 0];
    C.homes.forEach((t) => {
      const s = len[0] <= len[1] ? 0 : 1;
      col[s].push(t);
      len[s] += (KIND[t].hd || KIND[t].d) + (C.gapz || 1.7);
    });
    // a street that crosses, or a park on one side: a gap in the rows
    const cut = [C.plan == 'cross' ? 7.4 : 0, C.plan == 'cross' ? 7.4 : C.plan == 'park' ? 11 : 0];
    len[0] += cut[0];
    len[1] += cut[1];
    W = C.kind == 'depot' ? 42 : sea ? 41 : 36;
    H = Math.max(W * 1.35, Math.max(...len) + 15);
    plan = [];
    col.forEach((q, s) => {
      const n = q.length >> 1,
        l0 = q.slice(0, n).reduce((a, t) => a + KIND[t].d + (C.gapz || 1.7), 0);
      let z = 48 - len[s] / 2 + (C.kind == 'depot' ? 2 : 1);
      if (cut[0]) z = 49 - cut[0] / 2 - l0 + 0.8; // the gap has to be in the same place on both sides
      q.forEach((t, i) => {
        const k = KIND[t],
          d = k.hd || k.d;
        if (cut[s] && i == n) {
          gapAt[s] = [z - 1.7, z + cut[s]];
          z += cut[s];
        }
        const b = [k.t ?? t, 30 + (s ? 1 : -1) * (sea ? k.hw / 2 + 5.1 : k.w / 2 + 4.1), z + d / 2 + (sea ? 0.6 : 0), k.w, k.d, 0];
        if (k.hd) (b.boat = t), (b.hull = [k.hw, k.hd]);
        plan.push(b);
        z += d + (C.gapz || 1.7);
      });
    });
    if (cut[0]) {
      const e = Math.max(...plan.map((b) => Math.abs(b[2] - 48) + b[4] / 2));
      H = Math.max(H, e * 2 + 9);
    }
  }
  const X0 = 30 - W / 2,
    X1 = 30 + W / 2,
    Z0 = 48 - H / 2,
    Z1 = 48 + H / 2,
    L = { ...C, area: [X0, Z0, X1, Z1], road: [], b: [], trees: [], gasAt: [], city, cars: [], noDig: city || C.kind == 'house' };
  if (C.plan == 'cross') L.cross = (gapAt[0][0] + gapAt[0][1]) / 2;
  if (C.plan == 'park') L.park = [34.6, gapAt[1][0] + 0.6, X1 - 1.5, gapAt[1][1] - 0.6];
  if (sea) {
    // the pier runs up the middle; everything else inside the map is water
    L.pier = [25.5, Z0 + 2, 34.5];
    L.gang = plan.map((b) => [Math.min(b[1], 30 + Math.sign(b[1] - 30) * 4.4), b[2] - 0.8, Math.max(b[1], 30 + Math.sign(b[1] - 30) * 4.4), b[2] + 0.8]);
    // is this water? m = keep this far away from the pier and the boats
    L.water = (x, z, m = 0) =>
      !(x > 25.5 - m && x < 34.5 + m && z > Z0 + 2 - m) &&
      z < Z1 + 1 - m &&
      !plan.some((b) => Math.abs(x - b[1]) < b.hull[0] / 2 + m && Math.abs(z - b[2]) < b.hull[1] / 2 + m) &&
      !L.gang.some((g) => x > g[0] - m && x < g[2] + m && z > g[1] - m && z < g[3] + m);
  }
  const x0 = city || C.grid ? 30 : 26 + r() * 8,
    a = r() * 6,
    am = city || C.grid ? 0 : 3.6,
    rx = (z) => x0 + am * Math.sin(z * 0.055 + a);
  for (let z = -2; z <= 99; z += 4) L.road.push([rx(z), z]);
  L.rx = rx;
  const X = (m = 0) => X0 + m + r() * (W - 2 * m),
    Z = (f0, f1) => Z0 + H * (f0 + r() * (f1 - f0));
  E.mode(3, 30, 3, 0, 0);
  E.begin(C.seed, 0, 8);
  E.tilt(sea ? 0 : city ? 0.6 : 4.6, city ? 0 : (r() - 0.5) * 2);
  for (let i = 0; i < (city ? 0 : 4); i++) E.hill(X(), Z(0.05, 0.95), 10 + r() * 9, (r() - 0.35) * 2 * (C.steep || 1));
  E.terrain();
  E.fireBegin(C.wind[0], C.wind[1], C.wind[2], C.dry || 1);
  // where the houses stand
  let spots = [];
  if (C.grid) {
    // the town: rows of houses along a main street, with lanes between the rows, below the burning woods
    const rows = Math.ceil(N / 4),
      z0 = Z0 + H * 0.47,
      dz = Math.min(13.5, (Z1 - 6 - z0) / Math.max(1, rows - 1));
    C.homes.forEach((t, i) => {
      const k = KIND[t],
        q = i % 4,
        s = q % 2 ? 1 : -1;
      spots.push([t, 30 + s * (q < 2 ? k.w / 2 + 3.2 : 16.6), z0 + (i >> 2) * dz + (r() - 0.5) * 1.2, k.w, k.d, (r() - 0.5) * 0.06]);
    });
    L.lanes = Array.from({ length: rows }, (_, i) => z0 + i * dz + 5.6);
  } else if (plan) spots = plan;
  else
    for (const t of C.homes) {
      const k = KIND[t];
      let best = null,
        bs = -1;
      for (let i = 0; i < 420; i++) {
        const z = N == 1 ? Z(0.6, 0.68) : C.kind == 'house' ? Z(0.24, 0.84) : Z(0.4, 0.92),
          s = r() < 0.5 ? -1 : 1,
          x = rx(z) + s * (k.w / 2 + 3.4 + r() * 13);
        if (x < X0 + k.w / 2 + 2.4 || x > X1 - 2.4 - k.w / 2 || z > Z1 - k.d / 2 - 2) continue;
        let m = 40;
        for (const b of spots) m = Math.min(m, Math.hypot((b[1] - x) * 1.05, b[2] - z) - (b[3] + k.w) * 0.42);
        for (let q = 0; q < 9; q++) {
          const zz = z - 8 + q * 2;
          if (Math.abs(rx(zz) - x) < k.w / 2 + 2.2 && Math.abs(zz - z) < k.d / 2 + 2) m = -1;
        }
        const near = C.kind == 'house' && spots.length ? -Math.abs(m - 6.5) : m;
        if (m > 3.6 && near + r() * 4 > bs - (C.kind == 'house' ? 40 : 0) && (best === null || near + r() * 4 > bs))
          (bs = near + r() * 4), (best = [t, x, z, k.w + (r() - 0.5), k.d + (r() - 0.5) * 0.6, (r() - 0.5) * 0.24]);
      }
      if (best) spots.push(best);
    }
  // the building that burns when the call comes in stands upwind of the others
  const burn = [];
  if (C.burn) {
    const o = spots.map((b, i) => i).sort((p, q) => spots[p][2] - spots[q][2]);
    if (city) {
      burn.push(o[Math.min(o.length - 1, 1)]);
      if (C.burn > 1) burn.push(o[Math.min(o.length - 1, Math.ceil(o.length * 0.6))]);
      if (C.burn > 2) burn.push(o[o.length - 1]);
    } else burn.push(0);
  }
  const own = burn.map((i) => spots[i]),
    b2 = (g) => (g[1] + g[3]) / 2;
  spots.sort((p, q) => p[2] - q[2]);
  // what covers the ground
  const F = (t, x, z, a, b, y = 0, round = 1, rag = 0.18) => E.fuel(t, x, z, a, b, y, round, rag),
    patch = (t, n, s0, s1, zm) => {
      for (let i = 0; i < n; i++) {
        const x = X(3),
          z = Z(0.05, zm),
          q = s0 + r() * (s1 - s0);
        F(t, x, z, q, q * (0.6 + r() * 0.6), r() * 3);
        (L['p' + t] ??= []).push([x, z, q]);
      }
    };
  if (sea) {
    F(6, 30, 48, 31, 49, 0, 0, 0);
    F(0, 30, (Z0 + 2 + 97) / 2, 4.5, (97 - Z0 - 2) / 2, 0, 0, 0);
    F(0, 30, Z1 + 1 + 24, 31, 24, 0, 0, 0);
    for (const b of spots) F(0, b[1], b[2], b.hull[0] / 2, b.hull[1] / 2, 0, 0, 0);
    for (const g of L.gang) F(0, (g[0] + g[2]) / 2, b2(g), (g[2] - g[0]) / 2, 0.8, 0, 0, 0);
    // oil that floats on the water and burns: beside the boats, first next to one that is on fire
    L.oil = [];
    const o = [...spots].sort((p, q) => own.includes(q) - own.includes(p) || p[2] - q[2]);
    for (let i = 0; i < (C.oil || 0); i++) {
      const b = o[i % o.length],
        s = Math.sign(b[1] - 30),
        x = b[1] + s * (b.hull[0] / 2 + 2.3),
        z = b[2] + (r() - 0.5) * 3;
      const l = 4.6 + r() * 2;
      F(5, x, z, 2, l, 0, 1, 0.25);
      L.oil.push([x, z, 2.1, l]);
    }
  } else if (city && !C.grassy) {
    F(0, 30, 48, 31, 49, 0, 0, 0);
    if (L.park) F(1, (L.park[0] + L.park[2]) / 2, (L.park[1] + L.park[3]) / 2, (L.park[2] - L.park[0]) / 2, (L.park[3] - L.park[1]) / 2, 0, 0, 0);
    for (let i = 0; i < 5; i++) F(1, i % 2 ? X1 - 2 : X0 + 2, Z(0.1, 0.9), 1.6, 3 + r() * 3);
  } else {
    F(C.hay ? 2 : 5, 30, 48, 31, 49, 0, 0, 0);
    if (C.hay) patch(5, 4, 4, 7, 0.95);
    patch(2, C.kind == 'house' ? 3 : 5 + (N >> 1), 5.5, 10, 0.95);
    patch(3, C.brush || 0, 2.3, 4.4, 0.85);
    patch(4, C.woods || 0, 4.5, 7.5, C.grid ? 0.36 : 0.72);
    if (C.thick) patch(4, C.woods > 2 ? 5 : 3, 5, C.woods > 2 ? 8 : 6.5, C.woods > 2 ? 0.9 : 0.6);
    for (const q of [
      [30, Z0 / 2 - 1, 31, Z0 / 2 + 1],
      [30, Z1 / 2 + 48.5, 31, 48.5 - Z1 / 2],
      [X0 / 2 - 1, 48, X0 / 2 + 1, 49],
      [X1 / 2 + 30.5, 48, 30.5 - X1 / 2, 49],
    ])
      F(1, ...q, 0, 0, 0);
  }
  for (const b of spots) {
    const id = E.building(...b.slice(0, 6)),
      q = [...b, id];
    q.own = own.includes(b);
    if (b.boat) (q.boat = b.boat), (q.hull = b.hull);
    if (sea) {
      L.b.push(q);
      continue;
    }
    L.b.push(q);
    if (!city) F(1, b[1], b[2], b[3] / 2 + (C.hay && q.own ? 0.6 : 2.1), b[4] / 2 + (C.hay && q.own ? 0.6 : 2), b[5], 0, 0.12);
    else if (C.grassy) F(0, b[1], b[2], b[3] / 2 + 2.2, b[4] / 2 + 1.6, 0, 0, 0);
    const g = [(rx(b[2] + b[4] / 2 + 1.4) + b[1]) / 2, b[2] + b[4] / 2 + 1.4];
    if (!C.wild && !city) F(0, g[0], g[1], Math.abs(rx(g[1]) - b[1]) / 2 + 0.8, 0.75, 0, 0, 0);
  }
  const roadF = () => {
    if (!C.wild) for (let z = 0; z <= 96; z += 0.6) F(0, rx(z), z, city ? 3.2 : 1.75, 1, 0, city ? 0 : 1, 0);
  };
  roadF();
  for (const z of L.lanes || []) F(0, 30, z, W / 2 - 3, 0.95, 0, 0, 0);
  // the fire starts upwind, but only once the time to get ready is over
  // nobody knows for sure where it will come from: a likely side, and one or two others. Which one it is gets rolled on every visit
  L.opts = [];
  L.fires = [];
  const all = L.fires,
    h_ = C.h || 0,
    sg = C.seed % 2 ? 1 : -1,
    ODDS =
      C.odds ||
      (h_ < 2
        ? [
            [0, 0.7],
            [0.5 * sg, 0.3],
          ]
        : h_ < 9
          ? [
              [0, 0.55],
              [0.62 * sg, 0.25],
              [-0.62 * sg, 0.2],
            ]
          : [
              [0, 0.45],
              [0.75 * sg, 0.3],
              [-0.75 * sg, 0.25],
            ]);
  if (C.front)
    for (const [turn, odds] of ODDS) {
      const cs = Math.cos(turn),
        sn = Math.sin(turn),
        l = Math.hypot(C.wind[0], C.wind[1]),
        W = [(C.wind[0] * cs - C.wind[1] * sn) / l, (C.wind[0] * sn + C.wind[1] * cs) / l, C.wind[2]],
        O = { p: odds, wind: W, fires: [], front: [] };
      for (let i = 0; i < (C.fires || 1); i++) {
        let at = null,
          bs = 1e9;
        for (let q = 0; q < 500; q++) {
          const t = L.b[(i + (q >> 5)) % L.b.length],
            d = 17 + r() * 14,
            x = t[1] - W[0] * d + (r() - 0.5) * q * 0.05,
            z = t[2] - W[1] * d + (r() - 0.5) * q * 0.05;
          if (x < X0 + 3 || x > X1 - 3 || z < Z0 + 2.5 || z > Z1 - 6 || E.cellFuel(x, z) < 0.25 || Math.abs(rx(z) - x) < 3.6) continue;
          let near = 99;
          for (const b of L.b) near = Math.min(near, Math.hypot(b[1] - x, b[2] - z));
          for (const f of O.fires) near = Math.min(near, Math.hypot(f[0] - x, f[1] - z) + 3);
          let apart = 99;
          for (const o of L.opts) for (const f of o.fires) apart = Math.min(apart, Math.hypot(f[0] - x, f[1] - z));
          const c =
            Math.max(0, 16 - near) * 5 + Math.abs(d - 23) + Math.max(0, 15 - apart) * 2 + Math.max(0, Math.min(x - X0, X1 - x, z - Z0) - 8) * 3;
          if (c < bs) (bs = c), (at = [x, z]);
        }
        if (!at || (turn && bs > 34)) {
          if (turn) break;
          at = [30, Z0 + 4];
        }
        O.fires.push(at);
        all.push(at);
        const w = W;
        for (const [d, q] of [
          [0, 4.2],
          [6, 4.6],
          [12, 4.4],
        ]) {
          const x = at[0] + w[0] * d,
            z = at[1] + w[1] * d;
          if (!L.b.some((b) => Math.hypot(b[1] - x, b[2] - z) < Math.hypot(b[3], b[4]) / 2 + 3.4 + q)) F(2, x, z, q, q * 0.8, r() * 3);
        }
      }
      if (O.fires.length) L.opts.push(O);
    }
  roadF();
  // a yard full of tanks beside the street
  if (C.tanks && sea) {
    // fuel tanks on the pier, in the gaps between the boats
    const at = [];
    for (const s of [-1, 1]) {
      const q = spots.filter((b) => Math.sign(b[1] - 30) == s);
      q.forEach((b, i) => at.push([30 + s * 3.5, i ? (b[2] - b.hull[1] / 2 + q[i - 1][2] + q[i - 1].hull[1] / 2) / 2 : b[2] - b.hull[1] / 2 + 0.6]));
    }
    for (const [x, z] of at.slice(0, C.tanks)) L.gasAt.push([x, z, E.prop(5, x, z, 0, 1.25)]);
  } else if (C.tanks) {
    const n = C.tanks,
      cols = n > 8 ? 4 : 3,
      sd = -1;
    const rows = Math.ceil(n / cols),
      px = 30 + 15.2,
      pz = 48;
    for (let i = 0; i < n; i++) {
      const x = (i % 2 ? 30 + 15.4 : 30 - 15.4) + ((i >> 1) % 2 ? 1.5 : -1.5),
        z = Z0 + 7 + (i >> 1) * ((H - 15) / Math.max(1, (n >> 1) - (n % 2 ? 0 : 1)));
      if (L.b.some((b) => Math.abs(b[1] - x) < b[3] / 2 + 0.9 && Math.abs(b[2] - z) < b[4] / 2 + 0.9)) continue;
      F(0, x, z, 1.4, 1.8, 0, 0, 0);
      const id = E.prop(5, x, z, 0, 1.25);
      L.gasAt.push([x, z, id]);
    }
  }
  // trees: pines in the woods, round broadleaf trees round the gardens
  const free = (x, z, m) =>
    !L.fires.some((f) => Math.hypot(f[0] - x, f[1] - z) < 2.2) &&
    x > X0 + 0.8 &&
    x < X1 - 0.8 &&
    z > Z0 + 0.8 &&
    z < Z1 - 0.8 &&
    Math.abs(rx(z) - x) > (city ? 4 : 2.9) &&
    !L.gasAt.some((g) => Math.hypot(g[0] - x, g[1] - z) < 2.6) &&
    !L.b.some((b) =>
      city
        ? Math.abs(b[1] - x) < b[3] / 2 + 1.2 && Math.abs(b[2] - z) < b[4] / 2 + 1.2
        : Math.hypot(b[1] - x, b[2] - z) < Math.hypot(b[3], b[4]) / 2 + m,
    ) &&
    !L.trees.some((t) => Math.hypot(t[0] - x, t[1] - z) < 1.7);
  const tree = (x, z, pine, s) => {
    if (!free(x, z, pine ? 1.6 : 1.1) || L.trees.length > (C.thick ? 210 : 150)) return;
    const i = E.prop(0, x, z, r() * 6, s);
    L.trees.push([x, z, pine, s, i]);
  };
  for (const [x, z, q] of L.p4 || [])
    for (let i = 0; i < q * (C.thick ? 3.4 : 2.4); i++) {
      const a = r() * 6.3,
        d = q * Math.sqrt(r()) * 0.95;
      tree(x + Math.cos(a) * d, z + Math.sin(a) * d, 1, 0.95 + r() * 0.6);
    }
  if (L.park) {
    const [a, b, c, d] = L.park;
    for (const [x, z] of [[a + 1.4, b + 1.4], [c - 1.4, b + 1.4], [a + 1.4, d - 1.4], [c - 1.4, d - 1.4], [(a + c) / 2, b + 1.2], [(a + c) / 2, d - 1.2]]) tree(x, z, 0, 0.9);
  }
  if (sea);
  else if (city) for (let i = 0; i < 9; i++) tree(i % 2 ? X1 - 2 : X0 + 2, Z0 + 4 + (i * (H - 8)) / 9, 0, 0.8 + r() * 0.3);
  else {
    for (let i = 0; i < (C.thick ? 40 : 9 + N * 2); i++) tree(X(1), Z(0.02, 0.98), r() < (C.thick ? 0.95 : 0.3) ? 1 : 0, 0.8 + r() * (C.thick ? 0.8 : 0.5));
    for (const b of L.b)
      for (let i = 0; i < 2; i++) {
        const a = r() * 6.3,
          d = Math.hypot(b[3], b[4]) / 2 + 1.7 + r() * 2.5;
        tree(b[1] + Math.cos(a) * d, b[2] + Math.sin(a) * d, 0, 0.75 + r() * 0.35);
      }
  }
  for (let i = 0; i < (C.gas || 0); i++) {
    const b = L.b[(i * 2 + 1) % L.b.length],
      s = (b[1] > 30 ? -1 : 1) * (i >= L.b.length / 2 ? -1 : 1);
    const x = b[1] + s * (b[3] / 2 + 2.6),
      z = b[2] - b[4] / 2 - 1.2;
    if (
      x > X0 + 1 &&
      x < X1 - 1 &&
      Math.abs(rx(z) - x) > 2.4 &&
      !L.gasAt.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3) &&
      !L.b.some((q) => q != b && Math.abs(q[1] - x) < q[3] / 2 + 1 && Math.abs(q[2] - z) < q[4] / 2 + 1)
    ) {
      const id = E.prop(5, x, z, 0, 1);
      L.gasAt.push([x, z, id]);
    }
  }
  for (let i = 0; i < (C.wild ? 0 : sea ? 1 : city ? 4 : Math.min(5, L.b.length + 1)); i++) {
    const z = Z(city ? 0.05 : 0.3, 0.95),
      s = r() < 0.5 ? -1 : 1;
    E.prop(1, rx(z) + s * 2.7, z, city ? 0 : (r() - 0.5) * 0.3, 1);
    L.cars.push([rx(z) + s * 2.7, z]);
  }
  // water: hydrants beside the road, ponds in the back country; on a dry call only one, far off at the bottom of the map
  L.hyd = [];
  const at = C.hydN === 0 ? [0.965] : city ? [0.1, 0.37, 0.64, 0.92] : [0.4, 0.84];
  for (const f of at) {
    let b = null,
      bs = -9;
    for (let i = 0; i < 24; i++) {
      const z = Math.min(Z1 - 1.5, Z0 + H * f + ((i % 12) - 6) * (C.hydN === 0 ? 0.2 : 0.9)),
        s = i < 12 ? -1 : 1,
        x = rx(z) + s * 2.75;
      let m = 9;
      for (const q of L.b)
        m = Math.min(
          m,
          Math.max(Math.abs(q[1] - x) - q[3] / 2, Math.abs(q[2] - z) - q[4] / 2) - (city ? 0.3 : 1),
          city ? 9 : Math.abs(q[2] + q[4] / 2 + 1.4 - z) - 0.9,
        );
      for (const q of L.cars) m = Math.min(m, Math.hypot(q[0] - x, q[1] - z) - 2.6);
      if (sea) for (const q of L.gasAt) m = Math.min(m, Math.hypot(q[0] - x, q[1] - z) - 1.6);
      for (const q of L.trees) m = Math.min(m, Math.hypot(q[0] - x, q[1] - z) - 0.8);
      if (m > bs) (bs = m), (b = [x, z]);
    }
    L.hyd.push(b);
    if (C.wild) F(6, b[0], b[1], 2.5, 2.1, r() * 3, 1, 0.1);
  }
  E.ready();
  for (const t of L.trees) E.leafy(t[4], t[2] ? 0.13 : 0.42);
  L.b.forEach((b) => {
    if (b.own) E.lightHouse(b[6], 0.95 * (C.early ? 0.35 + 0.65 * C.early : 1));
  });
  if (sea) for (const [x, z] of L.oil.slice(0, Math.max(1, C.oil >> 1))) E.ignite(x, z, 1.5, 1);
  // people: inside the burning building, inside others, or lost out on the hills
  L.folk = [];
  const fk = C.folk || {},
    inn = (b, n) => L.folk.push({ home: L.b.indexOf(b), n, x: b[1], z: b[2] });
  if (fk.own) L.b.filter((b) => b.own).forEach((b, i, a) => inn(b, Math.max(1, Math.round(fk.own / a.length))));
  if (fk.near) {
    const q = L.b.filter((b) => !b.own).sort((p, q) => p[2] - q[2]);
    for (let i = 0, k = fk.near; k > 0 && i < q.length; i++) {
      inn(q[i], Math.min(k, 2));
      k -= 2;
    }
  }
  for (let i = 0; i < (fk.lost || 0); i++) {
    let b = null,
      bs = -1;
    for (let q = 0; q < 200; q++) {
      const x = X(4),
        z = Z(0.3, 0.6);
      if (!free(x, z, 2.5) || L.fires.some((f) => Math.hypot(f[0] - x, f[1] - z) < 13)) continue;
      let m = 30;
      for (const f of L.folk) m = Math.min(m, Math.hypot(f.x - x, f.z - z));
      m += r() * 5;
      if (m > bs) (bs = m), (b = [x, z]);
    }
    if (b) L.folk.push({ n: 1, x: b[0], z: b[1] });
  }
  // a broken gas pipe: the wheel that shuts it off stands at the front corner of the building
  L.valves = [];
  L.b.filter((b) => b.own)
    .slice(0, C.leak || 0)
    .forEach((b) => {
      const s = b[1] > 30 ? -1 : 1;
      L.valves.push(city ? { i: L.b.indexOf(b), x: b[1] + s * (b[3] / 2 + 1.5), z: b[2] + b[4] / 2 - 0.4 } : { i: L.b.indexOf(b), x: b[1] + s * (b[3] / 2 + 1.4), z: b[2] + b[4] / 2 + 1.4 });
    });
  const hw = (C.front || 0) * (C.early || 1) * (C.fires > 1 ? 0.75 : 1.05);
  for (const O of L.opts) {
    O.fires.forEach((f, k) => {
      const W = O.wind;
      for (let d = 0; d <= hw; d += 1.3)
        for (const s of d ? [-1, 1] : [1]) {
          const bow = d * d * 0.012,
            x = f[0] - W[1] * d * s - W[0] * bow,
            z = f[1] + W[0] * d * s - W[1] * bow;
          if (
            x < X0 + 0.5 ||
            x > X1 - 0.5 ||
            z < Z0 + 0.5 ||
            z > Z1 - 3 ||
            E.cellFuel(x, z) < 0.05 ||
            L.b.some((b) => Math.hypot(b[1] - x, b[2] - z) < 13)
          )
            continue;
          O.front.push([x, z, d * 0.32 + k * 6, k]);
        }
    });
    O.front.sort((p, q) => p[2] - q[2]);
  }
  L.opts = L.opts.filter((O, i) => !i || (O.front.length > 5 && !C.sure));
  const sum = L.opts.reduce((a, o) => a + o.p, 0);
  let u = (C.roll ?? Math.random()) * sum;
  L.pick = 0;
  L.opts.forEach((o, i) => {
    o.p /= sum;
    if (u >= 0) L.pick = i;
    u -= o.p * sum;
  });
  L.fires = L.opts.length ? L.opts[L.pick].fires : [];
  L.front = L.opts.length ? L.opts[L.pick].front : [];
  // too close to where it may start: nobody digs there
  L.no = new Uint8Array(60 * 96);
  for (const O of L.opts)
    for (const p of O.front)
      for (let z = Math.max(0, (p[1] - 6) | 0); z < Math.min(96, p[1] + 7); z++)
        for (let x = Math.max(0, (p[0] - 6) | 0); x < Math.min(60, p[0] + 7); x++)
          if (Math.hypot(x + 0.5 - p[0], z + 0.5 - p[1]) < 5.5) L.no[z * 60 + x] = 1;
  return L;
};

// ---------- picture pages before a call that brings something new (made by dev/intro-shots.py) ----------
// at = where the hand points, in % of the picture. hold = it holds there, with the circle on the target
// line = the hand draws from here to there, and arrows show the wind blowing towards it
// v: raise it when the pages change so much that everybody should see them again
const INTRO_V = { 0: 2, 2: 4 };
const INTRO = {
  0: [
    { pic: 'dig', t: 'Dig a fire line', say: 'Wind blows the fire at the house. Draw a line in front of it. Your crew digs up the grass!', line: [4, 60, 53] },
    { pic: 'spray', t: 'Then hold to spray', say: 'Dirt does not burn, so the line holds the fire back for a while. Put your circle on the flames before they jump across!', above: 'The dirt holds the fire back for a while. Put your circle on the flames! It is just above your finger.', at: [14, 38], hold: 1 },
  ],
  2: [
    { pic: 'people', t: 'People are inside!', say: 'One firefighter runs in and brings them out, all by themselves. You take the hose!' },
    { pic: 'jets', t: 'Shoot the big flames', say: 'Hold your circle on the flames until they go out. Then the next ones. When they are all out, the house is saved!', at: [50, 38], hold: 1 },
    { pic: 'bars', t: 'Watch the bars', say: 'Green is the house. Orange is the fire. Empty the orange one!' },
  ],
  10: [
    { pic: 'gas', t: 'Blue flames are gas', say: 'Water makes them small, but they come right back. Tap the red wheel! A crew runs over and shuts off the gas.', at: [50, 38] },
  ],
  // shown the first time a truck goes to a burning building
  roof: { pic: 'roof', t: 'Trucks shoot the roof', say: 'A truck sprays from high up. Aim at the flames coming out of the roof! Crews take the windows.', at: [50, 38], hold: 1 },
};
