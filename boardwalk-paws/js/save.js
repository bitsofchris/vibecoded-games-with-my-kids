// Progress lives on the device only.
import { FEEL, FEEL_PRESETS } from './config.js';

const KEY = 'boardwalk_paws_save_v1';
const fresh = () => ({ stars: 0, hats: [], equipped: {}, pet: 'cat', fur: { cat: 'classic', dog: 'classic' }, furs: ['classic'], muted: false, quest: 0, questCount: 0, points: 0, played: false, feel: { ...FEEL_PRESETS.normal[1] } });

export function loadSave() {
  try {
    const s = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    s.fur = { ...fresh().fur, ...s.fur };
    const feel = fresh().feel;
    for (const k in FEEL) if (Number.isFinite(s.feel?.[k])) feel[k] = Math.min(FEEL[k][3], Math.max(FEEL[k][2], s.feel[k]));
    s.feel = feel;
    return s;
  } catch {
    return fresh();
  }
}

let timer = 0;
export function saveSoon(save) {
  if (timer) return;
  timer = setTimeout(() => {
    timer = 0;
    saveNow(save);
  }, 800);
}
export function saveNow(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* private mode: play on without saving */
  }
}
