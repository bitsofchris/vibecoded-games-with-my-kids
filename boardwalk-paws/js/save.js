// Progress lives on the device only.
const KEY = 'boardwalk_paws_save_v1';
const fresh = () => ({ stars: 0, hats: [], equipped: {}, pet: 'cat', fur: { cat: 'classic', dog: 'classic' }, furs: ['classic'], muted: false, quest: 0, questCount: 0, points: 0, played: false });

export function loadSave() {
  try {
    const s = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
    s.fur = { ...fresh().fur, ...s.fur };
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
