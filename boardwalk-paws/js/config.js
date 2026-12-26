// Everything tweakable lives here: hats, fur, pets, points and the quest list.

export const HATS = [
  { id: 'sunglasses', mesh: 'hat_sunglasses', name: 'Cool Shades', slot: 'eyes', cost: 10 },
  { id: 'sunhat', mesh: 'hat_sunhat', name: 'Sun Hat', slot: 'head', cost: 15 },
  { id: 'lei', mesh: 'hat_lei', name: 'Flower Lei', slot: 'neck', cost: 15 },
  { id: 'icecream', mesh: 'hat_icecream', name: 'Ice Cream', slot: 'head', cost: 20 },
  { id: 'snorkel', mesh: 'hat_snorkel', name: 'Snorkel', slot: 'eyes', cost: 20 },
  { id: 'visor', mesh: 'hat_visor', name: 'Lifeguard', slot: 'head', cost: 25 },
  { id: 'ducky', mesh: 'hat_ducky', name: 'Ducky', slot: 'head', cost: 30 },
  { id: 'captain', mesh: 'hat_captain', name: 'Captain', slot: 'head', cost: 35 },
  { id: 'beanie', mesh: 'hat_beanie', name: 'Beanie', slot: 'head', secret: true, at: [-122, -88] },
  { id: 'pirate_bandana', mesh: 'hat_pirate_bandana', name: 'Pirate', slot: 'head', secret: true, at: [152, -62] },
  { id: 'pith_helmet', mesh: 'hat_pith', name: 'Explorer', slot: 'head', secret: true, at: [142, -135] },
  { id: 'crystal_crown', mesh: 'hat_crystal_crown', name: 'Crystal Crown', slot: 'head', secret: true, at: [0, -224] },
  { id: 'antenna', mesh: null, name: 'Space Alien', slot: 'head', secret: true, at: [-165, -60] },
];

// main = body colour, dark = stripes / ears
export const FURS = [
  { id: 'classic', name: 'Classic', cost: 0, main: null, dark: null, swatch: '#f59a35' },
  { id: 'snow', name: 'Snowy', cost: 10, main: 0xf6f3ee, dark: 0xb9c4d6, swatch: '#f6f3ee' },
  { id: 'midnight', name: 'Midnight', cost: 10, main: 0x3b3a52, dark: 0x1f1e30, swatch: '#3b3a52' },
  { id: 'bubblegum', name: 'Bubblegum', cost: 15, main: 0xff8fc4, dark: 0xd94f98, swatch: '#ff8fc4' },
  { id: 'blueberry', name: 'Blueberry', cost: 15, main: 0x5aa9ff, dark: 0x2a63c8, swatch: '#5aa9ff' },
  { id: 'mint', name: 'Minty', cost: 15, main: 0x6fe0b4, dark: 0x2a9d7c, swatch: '#6fe0b4' },
  { id: 'gold', name: 'Solid Gold', cost: 0, prize: true, main: 0xffcf33, dark: 0xe09400, swatch: 'linear-gradient(135deg,#fff3a8,#ffb800)' },
];

export const PETS = {
  cat: { walk: 6.6, sprint: 10.8, swim: 5.0, swimDash: 7.6, jump: 9.8, gravity: 23, mass: 20, push: 5.5 },
  dog: { walk: 6.0, sprint: 10.0, swim: 5.8, swimDash: 8.6, jump: 8.6, gravity: 23, mass: 58, push: 12.5 },
};

// How the game handles: the ⚙️ sliders. key → [icon, label, lowest, highest], all multipliers except dist (metres)
export const FEEL = {
  run: ['🏃', 'Speed', 0.4, 1.2],
  turn: ['🎮', 'Quick turns', 0.3, 1.2],
  look: ['👆', 'Swipe to look', 0.15, 1.4],
  follow: ['🎥', 'Camera follows', 0, 1.3],
  dist: ['🔭', 'Zoom out', 3.4, 13],
};
export const FEEL_PRESETS = {
  calm: ['🐢', { run: 0.6, turn: 0.5, look: 0.35, follow: 0.35, dist: 8.2 }],
  normal: ['🐾', { run: 0.8, turn: 0.7, look: 0.55, follow: 0.55, dist: 7.2 }],
  zippy: ['🚀', { run: 1, turn: 1, look: 1, follow: 1, dist: 6.4 }],
};

// type → [points, sound, popup emoji]
export const MISCHIEF = {
  tip: [15, 'bump', '💥'],
  visitor: [35, 'visitor_oof', '🤪'],
  smash: [30, 'crumble', '🔨'],
  car: [40, 'car_honk', '🚗'],
  truck: [45, 'car_honk', '🚚'],
  arcade: [50, 'jackpot', '🕹️'],
  vending: [45, 'vending', '🥤'],
  gull: [25, 'squawk', '🐦'],
  crab: [25, 'bump', '🦀'],
  goal: [80, 'goal', '⚽'],
  fountain: [45, 'fountain', '⛲'],
  foghorn: [60, 'foghorn', '📯'],
  bell: [55, 'bell', '🔔'],
  balloon: [20, 'pop', '🎈'],
  strike: [150, 'goal', '🎳'],
  splash: [30, 'splash', '💦'],
  duck: [40, 'quack', '🦆'],
};
export const SMASH_SOUND = { souvenir_jar: 'shatter', sandcastle: 'crumble', coconut_stack: 'crumble', cooler: 'cooler_pop', sunglasses_rack: 'shatter' };

/*
 * Quests come one at a time. `on` is the event to count, `kind` narrows it.
 * `find` names a target list in main.js so the golden arrow knows where to point.
 * `text` is read out loud, so keep it short.
 */
export const QUESTS = [
  { id: 'tip', icon: '🪑', n: 5, on: 'tip', text: 'Knock over 5 things!', find: 'tip' },
  { id: 'bonk', icon: '🤪', n: 3, on: 'visitor', text: 'Bump into 3 people!', find: 'visitor' },
  { id: 'throw', icon: '👅', n: 3, on: 'throw', text: 'Lick something to grab it. Then throw it! Do it 3 times.', find: 'grab' },
  { id: 'stars', icon: '⭐', n: 10, on: 'token', text: 'Grab 10 gold stars!', find: 'token' },
  { id: 'pins', icon: '🎳', n: 1, on: 'strike', text: 'Knock down all the bowling pins!', find: 'pins' },
  { id: 'gull', icon: '🐦', n: 3, on: 'gull', text: 'Run at 3 seagulls!', find: 'gull' },
  { id: 'castle', icon: '🏰', n: 3, on: 'smash', kind: 'sandcastle', text: 'Smash 3 sandcastles!', find: 'sandcastle' },
  { id: 'soda', icon: '🥤', n: 1, on: 'vending', text: 'Whack the soda machine!', find: 'vending' },
  { id: 'dance', icon: '💃', n: 1, on: 'party', text: 'Turn on the boom box and start a dance party!', find: 'boombox' },
  { id: 'drive', icon: '🚗', n: 1, on: 'drive', text: 'Drive a car!', find: 'car' },
  { id: 'cannon', icon: '💣', n: 1, on: 'cannon', text: 'Jump into a cannon and blast off!', find: 'cannon' },
  { id: 'balloon', icon: '🎈', n: 5, on: 'balloon', text: 'Pop 5 balloons!', find: 'balloon' },
  { id: 'fountain', icon: '⛲', n: 1, on: 'fountain', text: 'Ride the big fountain in the town!', find: 'fountain' },
  { id: 'giant', icon: '🦖', n: 1, on: 'giant', text: 'Touch a red bubble and become a giant!', find: 'giant' },
  { id: 'honk', icon: '📢', n: 4, on: 'car', text: 'Bonk 4 parked cars to make them beep!', find: 'car' },
  { id: 'pet', icon: '💗', n: 1, on: 'petted', text: 'Be good. Stand still next to a person, and they will pet you!', find: 'visitor' },
  { id: 'arcade', icon: '🕹️', n: 1, on: 'arcade', text: 'Whack the arcade game for a jackpot!', find: 'arcade' },
  { id: 'goal', icon: '⚽', n: 1, on: 'goal', text: 'Score a goal with a beach ball!', find: 'goal' },
  { id: 'boom', icon: '🎆', n: 1, on: 'firework', text: 'Set off the fireworks!', find: 'rocket' },
  { id: 'duck', icon: '🦆', n: 1, on: 'duck', text: 'Swim out to the giant rubber duck!', find: 'duck' },
  { id: 'rings', icon: '🏊', n: 5, on: 'swimring', text: 'Swim through 5 glowing rings!', find: 'swimring' },
  { id: 'bell', icon: '🔔', n: 1, on: 'bell', text: 'Ring the big carnival bell!', find: 'bell' },
  { id: 'horn', icon: '📯', n: 1, on: 'foghorn', text: 'Climb the lighthouse and honk the horn!', find: 'foghorn' },
  { id: 'ufo', icon: '🛸', n: 1, on: 'ufo', text: 'Find the flying saucer in the sand hills!', find: 'ufo' },
  { id: 'hats', icon: '👑', n: 2, on: 'secret', text: 'Find 2 secret hats hidden in caves!', find: 'secret' },
];

export const RANKS = ['🐾', '😼', '🍌', '🌪️', '🦝', '🔥', '🦖', '🚀', '👑', '🌟'];
