import * as THREE from 'three';
import { FURS, HATS, QUESTS, RANKS } from './config.js';

const $ = (id) => document.getElementById(id);
const poke = (el, cls) => {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the animation
  el.classList.add(cls);
};

/** All DOM lives here. Everything is written only when it changes. */
export class UI {
  constructor(cb) {
    this.cb = cb;
    this.cache = {};
    this.pops = [];
    for (let i = 0; i < 14; i++) {
      const el = document.createElement('div');
      $('popups').append(el);
      this.pops.push({ el, t: 0, pos: new THREE.Vector3(), life: 1 });
    }
    this.popI = 0;
    const tap = (id, fn) => $(id).addEventListener('click', (e) => { e.currentTarget.blur(); fn(); });
    tap('btn-pet', cb.swap);
    tap('btn-hats', () => cb.panel('shop'));
    tap('btn-book', () => cb.panel('book'));
    tap('btn-mute', cb.mute);
    tap('quest', cb.sayQuest);
    for (const p of document.querySelectorAll('.pick')) p.addEventListener('click', () => cb.start(p.dataset.pet));
    for (const p of document.querySelectorAll('.panel')) {
      p.addEventListener('click', (e) => {
        if (e.target === p || e.target.closest('.close')) cb.panel(null);
      });
    }
  }

  set(id, value, apply) {
    if (this.cache[id] === value) return false;
    this.cache[id] = value;
    apply(value);
    return true;
  }

  progress(f) {
    $('loading').firstElementChild.style.width = `${Math.round(4 + f * 96)}%`;
    if (f >= 1) $('loading').classList.add('done');
  }
  chosen(pet) {
    for (const p of document.querySelectorAll('.pick')) p.classList.toggle('chosen', p.dataset.pet === pet);
  }
  play() {
    $('title').classList.add('gone');
    setTimeout(() => ($('title').hidden = true), 600);
    $('hud').hidden = false;
  }

  stars(n) {
    this.set('stars', n, () => {
      $('star-count').textContent = n;
      $('shop-stars').textContent = n;
      poke($('stars'), 'bump');
    });
  }
  pet(kind) {
    this.set('pet', kind, () => {
      $('btn-pet').textContent = kind === 'cat' ? '🐶' : '🐱';
      $('b-paw').firstElementChild.textContent = kind === 'cat' ? '🐾' : '🗯️';
    });
  }
  muted(m) {
    $('btn-mute').textContent = m ? '🔇' : '🔊';
  }
  combo(n) {
    this.set('combo', n, () => {
      const el = $('combo');
      if (n >= 2) {
        el.textContent = `x${n}${n >= 15 ? '🌈' : n >= 8 ? '🔥' : ''}`;
        poke(el, 'hit');
      }
      el.classList.toggle('on', n >= 2);
    });
  }
  rank(level, f) {
    this.set('rankf', Math.round(f * 100), (v) => ($('rank-bar').firstElementChild.style.height = `${v}%`));
    if (this.set('rank', level, () => ($('rank-icon').textContent = RANKS[Math.min(level, RANKS.length - 1)]))) poke($('rank'), 'up');
  }
  zoomMeter(f) {
    this.set('zoom', Math.round(f * 50), () => {
      $('b-zoom').style.setProperty('--p', `${f * 100}%`);
      $('b-zoom').classList.toggle('full', f >= 1);
    });
  }
  special(icon) {
    this.set('special', icon, () => {
      const b = $('b-special');
      b.hidden = !icon;
      if (icon) b.firstElementChild.textContent = icon;
    });
  }
  lick(ready, holding) {
    this.set('lick', ready, () => $('b-lick').classList.toggle('ready', ready));
    this.set('hold', holding, () => {
      document.body.classList.toggle('holding', holding);
      $('b-lick').firstElementChild.textContent = holding ? '💨' : '👅';
    });
  }
  driving(on) {
    this.set('drive', on, () => document.body.classList.toggle('driving', on));
  }
  timers(list) {
    // list: [emoji, fraction]
    this.set('timers', list.map(([e, f]) => e + Math.round(f * 40)).join(), () => {
      const el = $('timers');
      while (el.children.length < list.length) {
        const d = document.createElement('div');
        d.className = 'timer';
        d.append(document.createElement('span'));
        el.append(d);
      }
      while (el.children.length > list.length) el.lastChild.remove();
      list.forEach(([e, f], i) => {
        el.children[i].firstChild.textContent = e;
        el.children[i].style.setProperty('--p', `${f * 100}%`);
      });
    });
  }

  quest(q, count) {
    if (this.cache.quest !== q?.id) $('quest').classList.remove('done');
    if (!q) {
      $('quest-icon').textContent = '🏆';
      $('quest-text').textContent = 'You did it all! Make a mess!';
      $('quest-dots').replaceChildren();
      return;
    }
    if (this.set('quest', q.id, () => {
      $('quest-icon').textContent = q.icon;
      $('quest-text').textContent = q.text;
      $('quest-dots').replaceChildren(...Array.from({ length: q.n }, () => document.createElement('i')));
    })) poke($('quest'), 'fresh');
    [...$('quest-dots').children].forEach((d, i) => d.classList.toggle('on', i < count));
  }
  questDone() {
    $('quest').classList.remove('fresh');
    poke($('quest'), 'done');
  }
  banner(text) {
    $('banner').textContent = text;
    poke($('banner'), 'show');
  }
  flash() {
    $('flash').animate([{ opacity: 0.85 }, { opacity: 0 }], 420);
  }

  /** Floating "+15" text pinned to a spot in the world. */
  popup(text, pos, big = 1) {
    const p = this.pops[this.popI++ % this.pops.length];
    p.el.textContent = text;
    p.el.style.fontSize = `${28 * big}px`;
    p.pos.copy(pos);
    p.pos.y += 0.6;
    p.t = p.life = 1;
  }
  updatePopups(dt, camera, w, h) {
    for (const p of this.pops) {
      if (p.t <= 0) continue;
      p.t -= dt;
      p.pos.y += dt * 1.6;
      if (p.t <= 0) {
        p.el.style.opacity = 0;
        continue;
      }
      _v.copy(p.pos).project(camera);
      const behind = _v.z > 1;
      const s = Math.min(1, (1 - p.t) * 7);
      p.el.style.opacity = behind ? 0 : Math.min(1, p.t * 3);
      const x = Math.max(40, Math.min(w - 40, (_v.x * 0.5 + 0.5) * w));
      const y = Math.max(140, (0.5 - _v.y * 0.5) * h);
      p.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(2)})`;
    }
  }

  panel(name) {
    $('shop').hidden = name !== 'shop';
    $('book').hidden = name !== 'book';
  }
  hatGlow(on) {
    this.set('hatglow', on, () => $('btn-hats').classList.toggle('glow', on));
  }

  shop(save, thumbs) {
    $('hat-grid').replaceChildren(
      ...HATS.map((h) => {
        const own = save.hats.includes(h.id);
        const b = document.createElement('button');
        b.className = `item${own && save.equipped[h.slot] === h.id ? ' on' : ''}${h.secret && !own ? ' secret' : ''}`;
        const img = new Image();
        img.src = thumbs[h.id];
        img.alt = '';
        const name = document.createElement('span');
        name.textContent = h.secret && !own ? '???' : h.name;
        b.append(img, name);
        if (!own) b.append(tag(h.secret ? '🔍' : `⭐${h.cost}`, h.secret || save.stars < h.cost));
        b.addEventListener('click', () => this.cb.hat(h, b));
        return b;
      })
    );
    const mine = save.fur[save.pet];
    $('fur-grid').replaceChildren(
      ...FURS.map((f) => {
        const own = save.furs.includes(f.id);
        const b = document.createElement('button');
        b.className = `item${mine === f.id ? ' on' : ''}`;
        const s = document.createElement('i');
        s.className = 'sw';
        s.style.background = f.swatch;
        const name = document.createElement('span');
        name.textContent = f.name;
        b.append(s, name);
        if (!own) b.append(tag(f.prize ? '🏆' : `⭐${f.cost}`, f.prize || save.stars < f.cost));
        b.addEventListener('click', () => this.cb.fur(f, b));
        return b;
      })
    );
  }
  no(el) {
    poke(el, 'shake');
  }

  book(done) {
    $('book-count').textContent = `${done} / ${QUESTS.length}`;
    $('book-grid').replaceChildren(
      ...QUESTS.map((q, i) => {
        const b = document.createElement('button');
        b.className = `sticker${i < done ? ' got' : ''}${i === done ? ' next' : ''}`;
        b.setAttribute('aria-label', q.text);
        const s = document.createElement('span');
        s.textContent = q.icon;
        b.append(s);
        b.addEventListener('click', () => this.cb.say(q.text));
        return b;
      })
    );
  }
}
const _v = new THREE.Vector3();
function tag(text, no) {
  const t = document.createElement('span');
  t.className = `tag${no ? ' no' : ''}`;
  t.textContent = text;
  return t;
}
