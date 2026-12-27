import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { GameAudio } from './audio.js';
import { kit, toyMaterial, uTime } from './batch.js';
import { FURS, HATS, MISCHIEF, QUESTS, RANKS, SMASH_SOUND } from './config.js';
import { CONFETTI } from './fx.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { loadSave, saveNow, saveSoon } from './save.js';
import { buildSky, HORIZON } from './sky.js';
import { Tongue, Toys } from './toys.js';
import { UI } from './ui.js';
import { BoardwalkWorld } from './world.js';
import { burrowFloorY } from './world_expansion.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const DT = 1 / 60;
const save = loadSave();
const audio = new GameAudio(save.muted);

async function boot() {
  // ---------- renderer ----------
  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HORIZON);
  scene.fog = new THREE.Fog(HORIZON, 88, 255);
  const camera = new THREE.PerspectiveCamera(56, 1, 0.12, 330);
  const hemi = new THREE.HemisphereLight(0xe8f6ff, 0xffdca0, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1cf, 2.6);
  sun.castShadow = true;
  const coarse = matchMedia('(pointer: coarse)').matches;
  sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
  const half = 30;
  Object.assign(sun.shadow.camera, { near: 2, far: 110, left: -half, right: half, top: half, bottom: -half });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const sky = buildSky(scene);

  let width = 1;
  let height = 1;
  const maxRatio = Math.min(devicePixelRatio || 1, 2);
  let ratio = Math.min(maxRatio, 1.75);
  let baseFov = 56;
  const resize = () => {
    width = innerWidth;
    height = innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    baseFov = camera.aspect < 0.8 ? 70 : camera.aspect < 1.1 ? 62 : 56;
    camera.fov = baseFov;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  // ---------- state ----------
  let world;
  let player;
  let toys;
  let tongue;
  let ready = false;
  let screen = 'title';
  let queued = null;
  let panel = null;
  let thumbs = null;
  let shake = 0;
  let kick = 0;
  let zoomies = 0.35;
  let hitstop = 0;

  const say = (text) => {
    if (save.muted || !window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.95;
    u.pitch = 1.15;
    speechSynthesis.speak(u);
  };

  const ui = new UI({
    start: (pet) => {
      audio.unlock();
      queued = pet;
      ui.chosen(pet);
      if (ready) begin();
    },
    swap: () => swapPet(),
    panel: (name) => setPanel(name),
    feel: (values) => setFeel(values),
    feelOpen: (on = document.getElementById('feel').hidden) => {
      audio.play('ui_click');
      ui.showFeel(on);
    },
    mute: () => {
      audio.unlock();
      save.muted = !save.muted;
      audio.setMuted(save.muted);
      if (save.muted) window.speechSynthesis?.cancel();
      ui.muted(save.muted);
      saveSoon(save);
    },
    sayQuest: () => {
      const q = QUESTS[save.quest];
      audio.play('ui_click');
      say(q ? q.text : 'You did it all!');
    },
    say,
    hat: pickHat,
    fur: pickFur,
  });
  ui.muted(save.muted);
  ui.stars(save.stars);
  const feel = save.feel;
  function setFeel(values) {
    Object.assign(feel, values);
    ui.feel(feel);
    saveSoon(save);
  }
  ui.feel(feel);

  const input = new Input(canvas, {
    anyTap: () => audio.unlock(),
    key: (code) => {
      if (screen === 'title') {
        if (code === 'Enter' || code === 'Space') document.querySelector(`.pick[data-pet="${save.pet}"]`).click();
        return;
      }
      audio.unlock();
      if (code === 'Escape') return panel ? setPanel(null) : ui.showFeel(false);
      if (code === 'KeyH') return setPanel(panel === 'shop' ? null : 'shop');
      if (code === 'KeyB') return setPanel(panel === 'book' ? null : 'book');
      if (code === 'KeyM') return document.getElementById('btn-mute').click();
      if (code === 'KeyC' || code === 'Tab') return swapPet();
      if (code === 'Space') input.jump = true;
      if (code === 'KeyE') act('lick');
      if (code === 'KeyF') act('special');
      if (code === 'KeyZ') act('zoom');
      if (code === 'KeyX') act('paw');
    },
    act: (name) => act(name),
  });

  // ---------- scoring, combos and quests ----------
  const levelNeed = (l) => 250 + l * 200;
  let level = 0;
  let into = save.points;
  while (into >= levelNeed(level)) into -= levelNeed(level++);
  ui.rank(level, into / levelNeed(level));

  function addPoints(n) {
    save.points += n;
    into += n;
    zoomies = Math.min(1, zoomies + n / 700);
    if (into >= levelNeed(level)) {
      into -= levelNeed(level++);
      const p = player.pos.clone().setY(player.pos.y + 1.5);
      world.fx.confetti(p, 70, 8);
      world.spill(p, 5, 6);
      audio.play('fanfare');
      ui.banner(`${RANKS[Math.min(level, RANKS.length - 1)]} NAUGHTY!`);
    }
    ui.rank(level, into / levelNeed(level));
    saveSoon(save);
  }

  function addStars(n) {
    save.stars += n;
    ui.stars(save.stars);
    ui.hatGlow(HATS.some((h) => !h.secret && !save.hats.includes(h.id) && h.cost <= save.stars));
    saveSoon(save);
  }

  let questPause = 0;
  function countQuest(type, kind) {
    const q = QUESTS[save.quest];
    if (!q || questPause > 0 || q.on !== type || (q.kind && q.kind !== kind)) return;
    save.questCount++;
    ui.quest(q, save.questCount);
    saveSoon(save);
    if (save.questCount >= q.n) finishQuest(q);
  }
  function finishQuest(q) {
    questPause = 2.4;
    ui.questDone();
    ui.banner(`${q.icon} YAY!`);
    audio.play('fanfare');
    const p = player.pos.clone().setY(player.pos.y + 1.4);
    world.fx.confetti(p, 90, 9);
    world.fx.firework(p.clone().add(V(0, 8, 0)), CONFETTI[save.quest % 7]);
    addStars(5);
    save.quest++;
    save.questCount = 0;
    zoomies = 1;
    if (save.quest === QUESTS.length) {
      save.furs.push('gold');
      save.fur = { cat: 'gold', dog: 'gold' };
      player.buildRig('cat', 'gold');
      player.buildRig('dog', 'gold');
      for (let i = 0; i < toys.rockets.length; i++) toys.lightRocket({ pos: player.pos.clone().add(V(i * 2 - 5, 0, 3)), cool: 0, mesh: new THREE.Object3D() });
      setTimeout(() => ui.banner('🏆 SOLID GOLD!'), 1900);
    }
    saveNow(save);
  }
  function showQuest(speak = true) {
    const q = QUESTS[save.quest];
    // Cave hats found before this quest came up still count
    if (q?.on === 'secret') save.questCount = Math.max(save.questCount, world.expansion.pedestals.filter((p) => p.collected).length);
    ui.quest(q, save.questCount);
    if (speak && q) say(q.text);
    if (q && save.questCount >= q.n) finishQuest(q);
  }

  /** One place where every happening in the game turns into sound, points, words and quest progress. */
  function emit(type, pos, extra) {
    if (type === 'sound') return near(pos, extra);
    if (type === 'react') return ui.popup(extra, extraPos(pos), 1.5);
    if (type === 'stomp') {
      shake = Math.max(shake, 0.1 + extra * 0.14);
      return audio.play('stomp', { vol: Math.min(1, 0.5 + extra * 0.4) });
    }
    if (type === 'hopout') return hopOut();
    if (type === 'partyend') return audio.musicMood(1);
    if (type === 'grab') return audio.play('pop');
    if (type === 'throw') {
      audio.play('throw');
      ui.popup('+20', pos);
      addPoints(20);
    }
    if (type === 'cannon') {
      audio.play('cannon');
      ui.banner('KABOOM!');
      ui.flash();
      shake = 0.7;
      kick = 1;
      addPoints(40);
    }
    if (type === 'giant') {
      audio.play('grow');
      ui.banner('🦖 GIANT!');
    }
    if (type === 'zoom') {
      audio.play('zoom');
      ui.banner('⚡ ZOOMIES!');
      kick = 1;
    }
    if (type === 'float') {
      audio.play('boing');
      ui.popup('🪶', pos, 1.8);
    }
    if (type === 'firework') audio.play('fuse');
    if (type === 'party') {
      audio.play('jackpot');
      audio.musicMood(1.28, 0.55);
      ui.banner('💃 DANCE!');
      addPoints(50);
    }
    if (type === 'ufo') {
      ui.flash();
      audio.play('zoom');
      unlockHat('antenna', pos);
      addPoints(80);
    }
    countQuest(type, extra);
  }
  const extraPos = (v) => V(v.group.position.x, v.group.position.y + 1.6 * v.size, v.group.position.z);
  const near = (pos, key) => {
    const d = player ? pos.distanceTo(player.pos) : 0;
    if (d < 70) audio.play(key, { vol: 1 - d / 90 });
  };

  function onMischief(type, pos, combo, kind) {
    const [base, sound, icon] = MISCHIEF[type];
    const pts = base * Math.min(5, combo);
    if (type !== 'balloon' || combo < 3) ui.popup(`${icon} +${pts}`, pos, Math.min(1.5, 0.85 + combo * 0.06));
    else ui.popup(`+${pts}`, pos);
    const key = kind && type === 'smash' ? SMASH_SOUND[kind] : sound;
    audio.play(key, { rate: type === 'balloon' ? 1 : 1 + Math.min(0.35, combo * 0.02), jitter: 0.1 });
    if (combo % 5 === 0) {
      addStars(2);
      ui.popup('⭐⭐', pos.clone().setY(pos.y + 1.2), 1.3);
    }
    if (combo === 10 || combo === 20 || combo === 35) ui.banner(['🔥 WILD!', '🌈 BONKERS!', '👑 LEGEND!'][combo === 10 ? 0 : combo === 20 ? 1 : 2]);
    const d = pos.distanceTo(player.pos);
    if (d < 14) {
      const heavy = type === 'visitor' || type === 'smash' || type === 'car' || type === 'truck' || type === 'strike';
      shake = Math.max(shake, heavy ? 0.22 : 0.09);
      if (heavy && hitstop <= 0) hitstop = 0.045;
    }
    if (type === 'strike') ui.banner('🎳 STRIKE!');
    if (type === 'goal') ui.banner('⚽ GOAL!');
    addPoints(pts);
    countQuest(type, kind);
  }

  function unlockHat(id, pos) {
    const h = HATS.find((x) => x.id === id);
    if (save.hats.includes(id)) return;
    save.hats.push(id);
    save.equipped[h.slot] = id;
    player.wearHats(save.equipped);
    audio.play('unlock');
    ui.banner(`🎁 ${h.name}!`);
    world.fx.confetti(pos, 60, 8);
    saveNow(save);
  }

  // ---------- load ----------
  const loader = new GLTFLoader();
  const [models] = await Promise.all([Player.load(loader), RAPIER.init()]);
  const physics = new RAPIER.World({ x: 0, y: -20, z: 0 });
  physics.timestep = DT;
  world = await BoardwalkWorld.create(scene, loader, new THREE.TextureLoader(), RAPIER, physics, {
    onMischief,
    onTokenCollect: () => {
      addStars(1);
      audio.play('token');
      countQuest('token');
    },
    onSwimGate: (pos, n, total, all) => {
      audio.play(all ? 'goal' : 'token');
      ui.popup(all ? '🏊 🎉' : `${n}/${total}`, pos, 1.5);
      addPoints(all ? 150 : 30);
      addStars(all ? 8 : 1);
      if (all) ui.banner('🏊 SPLASHY!');
      countQuest('swimring');
    },
    onBouncePad: (tag) => {
      audio.play('boing', { rate: tag === 'drum' ? 0.7 : 1 });
      addPoints(5);
    },
    onPetted: (v) => {
      audio.play('purr');
      ui.popup('💗', extraPos(v), 2);
      addStars(1);
      countQuest('petted');
    },
    onReact: (v, emoji) => ui.popup(emoji, extraPos(v), 1.3),
    onSplash: (pos) => {
      near(pos, 'splash');
      addPoints(30);
    },
    onBumpSound: () => audio.play('bump'),
    isHatUnlocked: (id) => save.hats.includes(id),
    onUnlockHiddenOutfit: (id, _n, _c, pos) => {
      if (save.hats.includes(id)) return;
      unlockHat(id, pos.clone().setY(pos.y + 1));
      addPoints(120);
      countQuest('secret');
    },
  }, (f) => ui.progress(f * 0.85));

  player = new Player(models, scene, RAPIER, physics, V(0, 0.62, 2.2), (handle, impulse, point) => {
    if (player.car) hitWithCar(handle);
    world.applyImpulseToHandle(handle, impulse, point);
  });
  player.feel = feel;
  player.buildRig('cat', save.fur.cat);
  player.buildRig('dog', save.fur.dog);
  player.setPet(save.pet);
  player.wearHats(save.equipped);
  toys = new Toys(world, player, models, emit);
  tongue = new Tongue(world, player, emit);

  // The golden arrow that points at whatever the quest needs
  const arrow = new THREE.Mesh(kit([
    [new THREE.ConeGeometry(0.34, 0.62, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), 0xffd447, [0, 0, 0.45], { glow: 0.7, scale: [1, 0.45, 1] }],
    [new THREE.BoxGeometry(0.24, 0.14, 0.55), 0xff9f1c, [0, 0, -0.05], { glow: 0.6 }],
  ]), toyMaterial);
  arrow.userData.dyn = true;
  arrow.visible = false;
  scene.add(arrow);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 26, 20, 1, true).translate(0, 13, 0), new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  beacon.userData.dyn = true;
  beacon.visible = false;
  scene.add(beacon);

  world.finish();

  // ---------- cars ----------
  function nearCar() {
    if (player.car || player.size > 1.5) return null;
    let best = null;
    let bd = 3.3;
    for (const c of world.parkedCars) {
      const d = Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z);
      if (d < bd && Math.abs(c.pos.y - player.pos.y) < 2.2) {
        bd = d;
        best = c;
      }
    }
    return best;
  }
  function hopIn(car) {
    tongue.drop();
    car.driven = true;
    car.collider.setEnabled(false);
    player.car = car;
    player.yaw = car.group.rotation.y;
    player.pos.set(car.pos.x, car.group.position.y + car.minY + 0.05, car.pos.z);
    player.prev.copy(player.pos);
    player.vx = player.vz = player.vy = 0;
    player.fitShape();
    audio.play('engine');
    audio.play('car_honk');
    ui.banner('🚗 VROOM!');
    camYaw = player.yaw + Math.PI;
    emit('drive', player.pos);
  }
  function parkCar(car) {
    car.driven = false;
    car.yaw = player.yaw;
    car.pos.set(player.pos.x, player.pos.y, player.pos.z);
    car.bodyGroup.rotation.z = 0;
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), car.yaw);
    const rb = car.collider.parent();
    rb.setTranslation({ x: car.pos.x, y: car.pos.y + 0.72, z: car.pos.z }, true);
    rb.setRotation(q, true);
    car.collider.setEnabled(true);
  }
  function hopOut() {
    const car = player.car;
    if (!car) return;
    parkCar(car);
    player.car = null;
    player.pos.y += 1.75;
    player.prev.copy(player.pos);
    player.fitShape();
    player.launch(8);
    audio.play('jump');
  }
  /** Cars left somewhere silly find their own way home. */
  function tidyCars() {
    for (const c of world.parkedCars) {
      if (c.driven || (c.pos.x === c.home.x && c.pos.z === c.home.z)) continue;
      if (Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z) < 85 || Math.hypot(c.home.x - player.pos.x, c.home.z - player.pos.z) < 60) continue;
      c.pos.set(c.home.x, c.home.y, c.home.z);
      c.yaw = c.home.yaw;
      c.group.position.set(c.home.x, c.home.y - c.minY, c.home.z);
      c.group.rotation.set(0, c.yaw, 0);
      const rb = c.collider.parent();
      rb.setTranslation({ x: c.pos.x, y: c.pos.y + 0.72, z: c.pos.z }, true);
      rb.setRotation(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), c.yaw), true);
    }
  }
  function hitWithCar(handle) {
    const other = world.colliderToCar.get(handle);
    if (other && player.speed > 5) shake = Math.max(shake, 0.3);
  }

  // ---------- actions ----------
  function specialAction() {
    const p = player.pos;
    if (player.flight || player.lift) return null;
    if (player.car) return { icon: '🚪', run: hopOut };
    const e = world.expansion;
    const at = (pos, r) => Math.hypot(p.x - pos.x, p.z - pos.z) < r && Math.abs(p.y - pos.y) < 2.6;
    if (at(world.hatStandPos, 2.6)) return { icon: '👒', run: () => setPanel('shop') };
    for (const b of toys.boxes) if (at(b.pos, 3) && world.partyTimer <= 0) return { icon: '🎵', run: () => toys.startParty(b) };
    for (const r of toys.rockets) if (at(r.pos, 2.6) && r.cool <= 0) return { icon: '🎆', run: () => toys.lightRocket(r) };
    if (at(e.foghornPos, 3)) return { icon: '📯', run: () => e.triggerFoghorn() };
    if (at(e.strikerPos, 3)) return { icon: '🔔', run: () => e.triggerStrikerBell() };
    if (at(world.arcadePos, 2.8)) return { icon: '🕹️', run: () => { player.chomp = 1; world.triggerArcadeMachine(); } };
    if (at(world.vendingPos, 2.8)) return { icon: '🥤', run: () => { player.chomp = 1; world.triggerVendingMachine(); } };
    const car = nearCar();
    if (car) return { icon: '🚗', run: () => hopIn(car) };
    return null;
  }

  function act(name) {
    if (screen !== 'play' || panel) return;
    if (name === 'special') {
      specialAction()?.run();
      return;
    }
    if (name === 'zoom') {
      if (zoomies >= 1) {
        zoomies = 0;
        toys.givePower('zoom', 8);
      } else audio.play('ui_click');
      return;
    }
    if (player.flight || player.lift) return;
    if (name === 'lick') {
      if (!player.car) tongue.press();
      return;
    }
    if (player.actionCooldown > 0) return;
    const p = player.pos;
    const f = player.forward();
    if (player.car) {
      player.actionCooldown = 0.35;
      audio.play('car_honk');
      const c = p.clone().addScaledVector(f, 2).add(V(0, 0.5, 0));
      world.fx.ring(c.x, p.y + 0.3, c.z, 0.5, 6, 0.4, 0xffe14d, 0.7);
      world.applyAreaImpulse(c, f, 4.5, 10, 5, false);
      return;
    }
    const cat = player.pet === 'cat';
    const s = player.size;
    player.pounce();
    audio.play(cat ? 'meow' : 'bark', { rate: s > 1.5 ? 0.62 : 1 });
    const c = p.clone().addScaledVector(f, cat ? 1.05 * s : 0.3).add(V(0, 0.35, 0));
    const r = (cat ? 2.4 : 3.9) * (0.5 + s * 0.5);
    world.fx.burst(c, cat ? 0xffb703 : 0x3bf0e4, 8, 3.4);
    world.fx.ring(p.x, p.y + 0.14, p.z, 0.4, r, 0.34, cat ? 0xffd447 : 0x3bf0e4, 0.8);
    world.applyAreaImpulse(c, f, r, (cat ? 8 : 14) * s, 4.6 * s, cat);
    toys.shock(c, r);
    if (player.swimming) world.spawnWaterSplash(p, 1);
  }

  function swapPet() {
    if (screen !== 'play') return;
    audio.unlock();
    save.pet = player.pet === 'cat' ? 'dog' : 'cat';
    player.setPet(save.pet);
    ui.pet(save.pet);
    audio.play('swap');
    audio.play(save.pet === 'cat' ? 'meow' : 'bark');
    world.fx.dust(player.pos.clone().setY(player.pos.y + 0.4), 12, 1.6);
    player.startFlip();
    saveSoon(save);
  }

  // ---------- hats and fur ----------
  function setPanel(name) {
    if (screen !== 'play') return;
    panel = name;
    input.reset();
    ui.showFeel(false);
    if (name || !document.getElementById('title').hidden) audio.play('ui_click');
    if (name === 'shop') {
      thumbs ??= hatPictures(renderer, player.hatGeo);
      ui.shop(save, thumbs);
    }
    if (name === 'book') ui.book(save.quest);
    ui.panel(name);
  }
  function pickHat(h, el) {
    if (!save.hats.includes(h.id)) {
      if (h.secret || save.stars < h.cost) {
        ui.no(el);
        audio.play('bump');
        if (h.secret) say(h.id === 'antenna' ? 'Find the flying saucer!' : 'This one is hidden in a cave!');
        return;
      }
      addStars(-h.cost);
      save.hats.push(h.id);
      save.equipped[h.slot] = h.id;
      audio.play('unlock');
      world.fx.confetti(player.pos.clone().setY(player.pos.y + 1.4), 50, 7);
    } else if (save.equipped[h.slot] === h.id) {
      delete save.equipped[h.slot];
      audio.play('ui_click');
    } else {
      save.equipped[h.slot] = h.id;
      audio.play('swap');
    }
    player.wearHats(save.equipped);
    addStars(0);
    ui.shop(save, thumbs);
    saveNow(save);
  }
  function pickFur(f, el) {
    if (!save.furs.includes(f.id)) {
      if (f.prize || save.stars < f.cost) {
        ui.no(el);
        audio.play('bump');
        if (f.prize) say('Finish the sticker book to win this one!');
        return;
      }
      addStars(-f.cost);
      save.furs.push(f.id);
      audio.play('unlock');
    } else audio.play('swap');
    save.fur[save.pet] = f.id;
    player.buildRig(save.pet, f.id);
    ui.shop(save, thumbs);
    saveNow(save);
  }

  // ---------- quest arrow ----------
  const FIND = {
    tip: () => world.props.filter((p) => !p.tipped && ['chair', 'cup', 'trash', 'cone', 'umbrella'].includes(p.kind)).map((p) => p.mesh.position),
    grab: () => world.props.filter((p) => !p.held).map((p) => p.mesh.position),
    visitor: () => world.visitors.filter((v) => v.state !== 'knocked').map((v) => v.pos),
    token: () => world.tokens.map((t) => t.pos),
    pins: () => [toys.pinPos],
    gull: () => world.seagulls.filter((g) => g.state === 'perched').map((g) => g.pos),
    sandcastle: () => world.breakables.filter((b) => b.kind === 'sandcastle' && !b.broken).map((b) => b.pos),
    vending: () => [world.vendingPos],
    arcade: () => [world.arcadePos],
    boombox: () => toys.boxes.map((b) => b.pos),
    car: () => world.parkedCars.filter((c) => c !== player.car).map((c) => c.pos),
    cannon: () => toys.cannons.map((c) => c.pos),
    balloon: () => toys.balloons.filter((b) => b.off <= 0).map((b) => b.home),
    fountain: () => [world.expansion.fountainPos],
    giant: () => toys.bubbles.filter((b) => b.type === 'giant' && b.off <= 0).map((b) => b.g.position),
    goal: () => world.goals.map((g) => g.center),
    rocket: () => toys.rockets.map((r) => r.pos),
    duck: () => [toys.duckPos],
    swimring: () => world.swimGates.filter((g) => !g.cleared).map((g) => g.pos),
    bell: () => [world.expansion.strikerPos],
    foghorn: () => [world.expansion.foghornPos],
    ufo: () => [toys.ufo],
    secret: () => world.expansion.pedestals.filter((p) => !p.collected).map((p) => p.def.pos),
  };
  let guideTimer = 0;
  let guideTo = null;
  function updateGuide(dt) {
    guideTimer -= dt;
    if (guideTimer <= 0) {
      guideTimer = 0.5;
      const q = QUESTS[save.quest];
      guideTo = null;
      let best = 1e9;
      if (q && questPause <= 0 && screen === 'play') {
        for (const t of FIND[q.find]()) {
          const d = t.distanceTo(player.pos);
          if (d < best) {
            best = d;
            guideTo = t;
          }
        }
      }
    }
    const g = guideTo;
    const d = g ? Math.hypot(g.x - player.pos.x, g.z - player.pos.z) : 0;
    arrow.visible = Boolean(g) && d > 5 && !player.flight && !player.lift;
    beacon.visible = Boolean(g) && d > 9;
    if (arrow.visible) {
      const a = Math.atan2(g.x - player.pos.x, g.z - player.pos.z);
      const r = 0.25 + Math.sin(uTime.value * 6) * 0.14;
      const b = player.group.position;
      arrow.position.set(b.x + Math.sin(a) * r, b.y + 1.15 * player.size + 0.45, b.z + Math.cos(a) * r);
      arrow.rotation.set(0.6, a, 0, 'YXZ');
      arrow.scale.setScalar(0.45 + player.size * 0.25);
    }
    if (beacon.visible) beacon.position.set(g.x, g.y - 1, g.z);
  }

  // ---------- simulation ----------
  let camYaw = 0.25;
  let camPitch = 0.3;
  let camDist = save.feel.dist;
  let lookX = 0;
  let lookY = 0;
  let manual = 0;
  let sprinting = false;
  let secondTick = 0;
  const camTarget = V(0, 1.5, 2.2);
  const water = world.getWaterQuery();
  const move = { x: 0, z: 0, sprint: false, jump: false };

  // Nobody stays wedged under a ramp: remember open ground, and hop back there if pushing gets us nowhere
  const openSpot = V(0, 0.62, 2.2);
  const pushFrom = V(0, 0, 0);
  let pushing = 0;
  let spotTick = 0;
  const upRay = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  function headroom(far) {
    Object.assign(upRay.origin, { x: player.pos.x, y: player.pos.y + 0.3, z: player.pos.z });
    return physics.castRay(upRay, far, true, fixedOnly, undefined, player.collider)?.timeOfImpact ?? far;
  }
  function freeIfWedged(playing) {
    const p = player.pos;
    if (!playing || player.car || player.flight || player.lift || Math.hypot(move.x, move.z) < 0.4) {
      pushing = 0;
      return;
    }
    if (pushing === 0 || p.distanceTo(pushFrom) > 0.6) {
      pushing = 0;
      pushFrom.copy(p);
      spotTick += DT;
      if (spotTick > 0.5 && player.grounded && !player.swimming && player.speed > 2) {
        spotTick = 0;
        if (headroom(8) === 8) openSpot.copy(p);
      }
    }
    pushing += DT;
    if (pushing < 1.6) return;
    pushing = 0;
    if (headroom(8) > 1.7 * player.size) return; // just leaning on a wall
    world.fx.dust(p, 14, 1.6);
    player.teleport(openSpot.x, openSpot.y + 0.3, openSpot.z);
    player.launch(6);
    world.fx.ring(p.x, p.y, p.z, 0.3, 2.4, 0.4, 0xffffff, 0.8);
    audio.play('jump', { rate: 0.8 });
    game.freed++;
  }

  function step() {
    const playing = screen === 'play' && !panel;
    const cy = Math.cos(camYaw);
    const sy = Math.sin(camYaw);
    move.x = playing ? cy * input.x + sy * input.y : 0;
    move.z = playing ? -sy * input.x + cy * input.y : 0;
    move.sprint = playing && (input.sprint || toys.power.zoom > 0);
    move.jump = playing && input.jump;
    input.jump = false;
    if (move.sprint && !sprinting && Math.hypot(move.x, move.z) > 0.2) audio.play('dash');
    sprinting = move.sprint;

    const r = player.step(DT, move, water);
    const p = player.pos;
    if (!player.flight && !player.lift && !player.car) {
      const up = world.checkBouncePads(p);
      if (up !== null) player.launch(up * (player.size > 1.5 ? 1.15 : 1));
    }
    freeIfWedged(playing);
    if (r.enteredWater) {
      audio.play('splash');
      world.spawnWaterSplash(p, r.splash);
    } else if (r.jumped) {
      if (r.waterHop) {
        audio.play('splash');
        world.spawnWaterSplash(p, 0.8);
      } else {
        audio.play('jump', { rate: r.airJump ? 1.3 : player.size > 1.5 ? 0.6 : 1 });
        world.fx.dust(p, r.airJump ? 6 : 4, player.size);
        if (r.airJump) world.fx.ring(p.x, p.y, p.z, 0.2, 1.4, 0.3, 0xffffff, 0.8);
      }
    }
    if (r.landed > 5) {
      world.fx.dust(p, Math.min(12, r.landed | 0), 1.3 * player.size);
      if (player.size > 1.8) toys.stomp(1.5);
      else if (player.car) {
        shake = Math.max(shake, 0.25);
        audio.play('bump');
      }
    }
    if (r.flightDone) {
      const wet = water.hasWaterAt(p.x, p.z) && !water.isOverWalkableDeck(p.x, p.y, p.z);
      if (wet) world.spawnWaterSplash(p, 2);
      else {
        world.fx.dust(p, 16, 2.6);
        world.fx.ring(p.x, p.y + 0.1, p.z, 0.5, 6, 0.5, 0xffffff, 0.8);
      }
      audio.play(wet ? 'splash' : 'stomp');
      shake = 0.5;
      world.applyAreaImpulse(p.clone().add(V(0, 0.3, 0)), player.forward(), 5, 10, 6, false);
    }
    if (r.paddle) {
      audio.play('paddle');
      world.spawnWaterRipple(p.x, p.z, 0.35 * player.size, 1.35 * player.size, 0.55);
    } else if (r.wade) world.spawnWaterRipple(p.x, p.z, player.car ? 1 : 0.25, player.car ? 4 : 0.95, 0.5);
    if (r.crash > 9) {
      shake = Math.max(shake, 0.35);
      audio.play('crumble', { vol: 0.7 });
      world.fx.dust(p, 8, 2);
    }
    if (player.car && player.drift > 3 && player.grounded && Math.random() < 0.4) world.fx.dust(p, 1, 1.4);

    tongue.update(DT);
    toys.update(DT);
    physics.step();
    const speed = player.flight || player.lift ? 0 : player.speed;
    world.update(DT, p, speed, {
      reach: player.car ? 0.85 : Math.max(0, (player.size - 1) * 0.55),
      calm: playing,
      scary: playing && ((player.size > 2 && speed > 0.5) || (player.car && speed > 7) || toys.power.zoom > 0),
    });
    questPause = questPause > 0 ? questPause - DT : 0;
    if (questPause <= 0 && screen === 'play' && ui.cache.quest !== (QUESTS[save.quest]?.id ?? 'end')) {
      if (QUESTS[save.quest]) showQuest();
      else {
        ui.cache.quest = 'end';
        ui.quest(null);
      }
    }
    secondTick += DT;
    if (secondTick > 1) {
      secondTick = 0;
      tidyCars();
    }
  }

  // ---------- camera ----------
  const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  const want = V(0, 0, 0);
  const dir = V(0, 0, 0);
  const notThin = (c) => !world.thinColliders.has(c.handle);
  let camLen = 6;
  let gaze = 0;
  // Smart boom: when something is in the way, tilt over (or in caves swing round) to a clearer view
  let tilt = 0;
  let tiltGoal = 0;
  let swing = 0;
  let peek = 0;
  let snug = 0; // 0..1: caves bring the camera in a little
  const TILTS = [0, 0.2, 0.42, 0.65, -0.16];
  const SWINGS = [0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4];
  const fixedOnly = RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC;
  const aim = (yaw, pitch) => dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  /** How far back from the pet the camera can sit in this direction. */
  function reach(yaw, pitch, len) {
    aim(yaw, pitch);
    Object.assign(ray.origin, { x: camTarget.x, y: camTarget.y, z: camTarget.z });
    Object.assign(ray.dir, { x: dir.x, y: dir.y, z: dir.z });
    const hit = physics.castRay(ray, len, true, fixedOnly, undefined, player.collider, undefined, notThin);
    return hit && hit.timeOfImpact > 0.35 ? Math.max(0.6, hit.timeOfImpact - 0.32) : len;
  }
  const tiltBy = (pitch, t) => clamp(pitch + t, 0.05, 1.25);
  function findView(pitch, len) {
    let best = -9;
    for (const t of TILTS) {
      const score = reach(camYaw, tiltBy(pitch, t), len) / len - Math.abs(t) * 0.35 + (t === tiltGoal ? 0.1 : 0);
      if (score > best) {
        best = score;
        tiltGoal = t;
      }
    }
    swing = 0;
    if (best > 0.4 || !world.expansion.inCave || manual > 0 || input.looking) return;
    for (const a of SWINGS) {
      const score = reach(camYaw + a, tiltBy(pitch, 0), len) / len - Math.abs(a) * 0.12;
      if (score > best + 0.1) {
        best = score;
        swing = a;
      }
    }
  }
  let titleT = 0.4;
  function updateCamera(dt) {
    const p = player.group.position;
    const s = player.size;
    if (screen === 'title') {
      titleT += dt;
      const portrait = camera.aspect < 0.8;
      const d = portrait ? 4.6 : 4.1;
      const a = Math.PI + Math.sin(titleT * 0.35) * 0.3;
      camera.position.set(p.x + Math.sin(a) * d, p.y + 1.15, p.z + Math.cos(a) * d);
      camera.lookAt(p.x, p.y + (portrait ? 0.1 : 0.75), p.z);
      camYaw = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
      return;
    }
    if (input.lookX || input.lookY) manual = 1.7;
    lookX += input.lookX * feel.look;
    lookY += input.lookY * feel.look;
    // Glide to where the swipe asked for rather than jerking there
    const glide = 1 - Math.exp(-20 * dt);
    camYaw -= lookX * glide * 0.0062;
    camPitch = clamp(camPitch + lookY * glide * 0.0046, 0.08, 1.15);
    lookX -= lookX * glide;
    lookY -= lookY * glide;
    input.lookX = input.lookY = 0;
    if (input.zoom) setFeel({ dist: clamp(feel.dist + input.zoom * 0.006, 3.4, 13) });
    input.zoom = 0;
    camDist += (feel.dist - camDist) * (1 - Math.exp(-10 * dt));
    manual = Math.max(0, manual - dt);
    const speed = player.speed;
    if (!input.looking && manual <= 0 && speed > 0.65 && !player.lift) {
      const d = Math.atan2(Math.sin(player.yaw + Math.PI - camYaw), Math.cos(player.yaw + Math.PI - camYaw));
      const steer = Math.abs(input.x) > 0.12;
      // Follow round behind the pet, but never whip round when it runs at the camera
      if (player.car || steer || (input.y <= 0.15 && Math.abs(d) < 2.6)) camYaw += d * (1 - Math.exp(-(player.car ? 2.2 : steer ? 1.9 : 1.5) * feel.follow * clamp(speed / 6, 0.35, 1.3) * (input.y > 0.6 ? 0.25 : 1) * dt));
    }
    want.set(p.x, p.y + 0.9 * s + (player.car ? -0.4 : 0), p.z);
    camTarget.lerp(want, 1 - Math.exp(-(player.flight ? 18 : 13) * dt));
    const portrait = camera.aspect < 0.8 ? 1.15 : 1;
    snug += ((world.expansion.inCave ? 1 : 0) - snug) * (1 - Math.exp(-3 * dt));
    const len = THREE.MathUtils.lerp(camDist, Math.min(camDist, 5.6), snug) * portrait * (0.45 + s * 0.55) * (player.car ? 1.5 : player.flight ? 1.7 : 1);
    const pitch = player.flight ? Math.max(camPitch, 0.4) : THREE.MathUtils.lerp(camPitch, 0.06, gaze);
    let safe = len;
    if (player.flight) {
      tilt = tiltGoal = swing = 0;
      aim(camYaw, pitch);
    } else {
      peek -= dt;
      if (peek <= 0) {
        peek = 0.12;
        findView(pitch, len);
      }
      tilt += (tiltGoal - tilt) * (1 - Math.exp(-6 * dt));
      const turn = swing * (1 - Math.exp(-2.5 * dt));
      camYaw += turn;
      swing -= turn;
      safe = reach(camYaw, tiltBy(pitch, tilt), len);
    }
    // Pull in fast, ease back out
    camLen += (safe - camLen) * (1 - Math.exp(-(safe < camLen ? 22 : 4) * dt));
    camera.position.copy(camTarget).addScaledVector(dir, camLen);
    // Stay above the ground: the burrow's own floor when we are down in it, else the sand
    const c = camera.position;
    const floor = burrowFloorY(c.x, c.y, c.z) ?? Math.max(world.getSeabedY(c.x, c.z), -0.1);
    c.y = Math.max(c.y, floor + 0.3);
    shake = Math.max(0, shake - dt * 1.6);
    if (shake > 0) {
      const a = shake * shake * 0.9;
      camera.position.x += (Math.random() - 0.5) * a;
      camera.position.y += (Math.random() - 0.5) * a;
    }
    // Tilt up to enjoy the fireworks
    const show = toys.shows.some((f) => f.r.pos.distanceTo(player.pos) < 26);
    gaze += ((show ? 1 : 0) - gaze) * (1 - Math.exp(-2.5 * dt));
    camera.lookAt(camTarget.x, camTarget.y + gaze * 2.6, camTarget.z);
    kick = Math.max(0, kick - dt * 1.4);
    const fast = clamp((speed - 8) / 16, 0, 1);
    const fov = baseFov + fast * 11 + kick * 12;
    if (Math.abs(fov - camera.fov) > 0.05) {
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-8 * dt));
      camera.updateProjectionMatrix();
    }
  }

  const texel = (half * 2) / sun.shadow.mapSize.x;
  const sx = V(0, 0, 0);
  function updateSun() {
    // Slide the shadow box in whole texels so edges never shimmer
    const p = player.group.position;
    const reach = 1 + (player.size - 1) * 0.3;
    sx.set(p.x - Math.sin(camYaw) * 9 * reach, p.y, p.z - Math.cos(camYaw) * 9 * reach);
    sx.x = Math.round(sx.x / texel / 4) * texel * 4;
    sx.y = Math.round(sx.y * 2) / 2;
    sx.z = Math.round(sx.z / texel / 4) * texel * 4;
    sun.target.position.copy(sx);
    sun.position.set(sx.x + 27, sx.y + 45, sx.z + 24);
  }

  // ---------- frame ----------
  let acc = 0;
  let last = 0;
  let slowFrames = 0;
  let fastFrames = 0;
  const stats = { frames: 0, ms: 0 };
  function hudTick() {
    ui.combo(world.comboTimer > 0 ? world.comboCount : 0);
    ui.zoomMeter(toys.power.zoom > 0 ? 0 : zoomies);
    ui.special(screen === 'play' && !panel ? specialAction()?.icon ?? null : null);
    ui.lick(Boolean(tongue.look || tongue.held), Boolean(tongue.held));
    ui.driving(Boolean(player.car));
    const t = [];
    if (toys.power.giant > 0) t.push(['🦖', toys.power.giant / 16]);
    if (toys.power.float > 0) t.push(['🪶', toys.power.float / 16]);
    if (toys.power.zoom > 0) t.push(['⚡', Math.min(1, toys.power.zoom / 10)]);
    ui.timers(t);
  }
  function draw(dt) {
    if (screen === 'title') {
      // Both pets pose together until one is picked
      for (const k of ['cat', 'dog']) {
        player.pet = k;
        player.animate(k === 'cat' ? 0 : dt, 1, false);
        player.rigs[k].root.visible = true;
        player.rigs[k].root.position.x = k === 'cat' ? -0.5 : 0.5;
      }
      for (const v of world.visitors) v.group.visible = !v.group.userData.far && v.pos.distanceTo(player.pos) > 6;
    } else player.animate(dt, clamp(acc / DT, 0, 1), sprinting);
    updateCamera(dt);
    updateSun();
    updateGuide(dt);
    tongue.render(uTime.value);
    world.fx.updateRainbow(dt, Boolean(player.flight) || (toys.power.zoom > 0 && player.speed > 3), player.group.position, player.yaw, player.size);
    world.render(dt, camera, player.group.position);
    sky.update(dt, camera);
    hemi.intensity = 1.5 + world.expansion.caveLight.intensity * 0.17;
    hudTick();
    ui.updatePopups(dt, camera, width, height);
    renderer.render(scene, camera);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000;
    last = now;
    if (raw > 0.5 || raw <= 0) return; // came back from another tab
    const dt = Math.min(raw, 0.07);
    stats.frames++;
    stats.ms += raw * 1000;
    input.poll(dt);
    if (hitstop > 0) hitstop -= dt;
    else acc += dt;
    let n = 0;
    while (acc >= DT && n < 5) {
      if (!game.paused) step();
      acc -= DT;
      n++;
    }
    if (n === 5) acc = 0;
    draw(dt);
    // Trade sharpness for smoothness on slower tablets, and take it back if there's room
    if (raw > 1 / 42) slowFrames++;
    else if (raw < 1 / 56) fastFrames++;
    if (slowFrames + fastFrames > 90) {
      if (slowFrames > 50 && ratio > 0.8) {
        ratio = Math.max(0.8, ratio - 0.25);
        resize();
      } else if (slowFrames < 3 && ratio < maxRatio && !game.lowered) {
        ratio = Math.min(maxRatio, ratio + 0.25);
        resize();
      }
      if (slowFrames > 50) game.lowered = true;
      slowFrames = fastFrames = 0;
    }
  }

  function begin() {
    if (screen === 'play') return;
    screen = 'play';
    save.pet = queued;
    for (const k in player.rigs) player.rigs[k].root.position.x = 0;
    for (const v of world.visitors) {
      v.group.visible = !v.group.userData.far;
      v.petCooldown = 6;
    }
    player.setPet(queued);
    ui.pet(queued);
    ui.play();
    addStars(0);
    audio.play(queued === 'cat' ? 'meow' : 'bark');
    player.startFlip();
    player.vy = 7;
    player.grounded = false;
    world.fx.confetti(player.pos.clone().setY(2), 60, 8);
    if (!save.played) {
      save.played = true;
      saveSoon(save);
    }
    camLen = 6;
    camYaw = Math.atan2(camera.position.x - player.pos.x, camera.position.z - player.pos.z);
    camTarget.copy(player.pos).y += 0.9;
  }

  // Handy for testing from the console
  const game = (window.game = {
    paused: false,
    lowered: false,
    freed: 0,
    THREE, scene, camera, renderer, world, player, toys, tongue, input, save, ui, physics, stats, audio,
    act, emit, setPanel,
    get screen() { return screen; },
    get panel() { return panel; },
    get zoomies() { return zoomies; },
    set zoomies(v) { zoomies = v; },
    get ratio() { return ratio; },
    get guide() { return guideTo; },
    teleportTo(x, y, z, yaw) {
      player.teleport(x, y, z);
      if (yaw !== undefined) {
        camYaw = yaw;
        player.yaw = yaw + Math.PI;
      }
      camTarget.set(x, y + 0.9, z);
      camLen = 6.4;
      manual = 0;
    },
    sim(seconds) {
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        input.poll(DT);
        step();
        if (i % 6 === 0) {
          player.animate(DT * 6, 1, sprinting);
          updateCamera(DT * 6);
        }
      }
    },
    draw: () => draw(DT),
  });

  // Compile every shader now so the first bark doesn't hitch
  player.animate(DT, 1, false);
  updateCamera(DT);
  updateSun();
  world.render(DT, camera, player.pos);
  await renderer.compileAsync(scene, camera).catch(() => {});
  ui.progress(1);
  ready = true;
  addEventListener('pagehide', () => saveNow(save));
  requestAnimationFrame((t) => {
    last = t;
    requestAnimationFrame(frame);
  });
  if (queued) begin();
}

/** Little portraits for the hat shop, drawn once from the real 3D hats. */
function hatPictures(renderer, geos) {
  const N = 128;
  const rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 });
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight(0xffffff, 0xffe8c8, 1.5));
  const l = new THREE.DirectionalLight(0xffffff, 1.7);
  l.position.set(2, 3, 4);
  sc.add(l);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d');
  const px = new Uint8Array(N * N * 4);
  const out = {};
  const clear = renderer.getClearAlpha();
  const gamma = Uint8ClampedArray.from({ length: 256 }, (_, i) => 255 * (i / 255) ** (1 / 2.2));
  for (const [id, geo] of geos) {
    const m = new THREE.Mesh(geo, toyMaterial);
    geo.computeBoundingSphere();
    const { center, radius } = geo.boundingSphere;
    m.position.copy(center).negate();
    sc.add(m);
    cam.position.set(radius * 1.6, radius * 1.3, radius * 3.4);
    cam.lookAt(0, 0, 0);
    renderer.setRenderTarget(rt);
    renderer.setClearAlpha(0);
    renderer.clear();
    renderer.render(sc, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, N, N, px);
    sc.remove(m);
    const img = g.createImageData(N, N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const s = ((N - 1 - y) * N + x) * 4;
        const d = (y * N + x) * 4;
        for (let k = 0; k < 3; k++) img.data[d + k] = gamma[px[s + k]];
        img.data[d + 3] = px[s + 3];
      }
    }
    g.putImageData(img, 0, 0);
    out[id] = c.toDataURL();
  }
  renderer.setRenderTarget(null);
  renderer.setClearAlpha(clear);
  rt.dispose();
  return out;
}

boot().catch((err) => {
  console.error('Boardwalk Paws failed to start:', err);
  document.getElementById('loading').outerHTML = '<div style="font-size:26px;color:#fff">Uh oh! Tap 🏠 and try again.</div>';
});
