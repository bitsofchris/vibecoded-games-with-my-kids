'use strict';
// ---------- shared by the page: element lookup, the save game, views into the engine's memory ----------
// Loaded after levels.js, route.js and round.js, whose names (rng, LEVELS, UNITS, Round ...) it uses.
const $ = (i) => document.getElementById(i),
  NX = 180,
  NZ = 288,
  WX = 60,
  WZ = 96,
  T3 = THREE;
// inside the iPhone and iPad app (ios/): it keeps a second copy of the save, because iOS may throw away what a web page stores
const APP = self.webkit && self.webkit.messageHandlers && self.webkit.messageHandlers.save;
if (APP) document.documentElement.classList.add('app');
let E,
  sound = true,
  slow = false,
  S = null;
const fresh = () => ({ money: 0, crews: ['crew'], train: 1, bays: [null], kit: {}, me: {}, stars: {}, skip: 1, shift: null, shiftBest: 0, xp: 0 });
S = fresh();
try {
  sound = localStorage.getItem('firehouse.sound') !== '0';
  const G = (k) => {
      const t = localStorage.getItem('firehouse.v' + k);
      return t && JSON.parse(t);
    },
    v4 = G(4),
    v3 = G(3),
    v2 = G(2),
    v1 = G(1);
  if (v4 || self.SAVED) S = upgradeRank({ ...S, xp: undefined, ...(v4 || self.SAVED) });
  else {
    const o = v3 || (v2 ? upgradeBays(v2) : v1 ? upgradeBays(upgradeSave(v1)) : null);
    if (o) S = { ...S, ...upgradeCampaign(o) };
  }
} catch (e) {
  S = fresh();
}
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches,
  save = () => {
    try {
      localStorage.setItem('firehouse.v4', JSON.stringify(S));
      localStorage.setItem('firehouse.sound', sound ? '1' : '0');
    } catch (e) {}
    if (APP) APP.postMessage(JSON.stringify(S));
  };
const F32 = (p, n) => new Float32Array(E.memory.buffer, p, n),
  U16 = (p, n) => new Uint16Array(E.memory.buffer, p, n),
  U8 = (p, n) => new Uint8Array(E.memory.buffer, p, n);
