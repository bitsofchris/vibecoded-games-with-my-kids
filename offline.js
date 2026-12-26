// "Play offline" for the arcade home page: saves whole games onto the device.
// What belongs to each game is listed in offline-files.json, which is written by
// tools/build-offline.py. sw.js serves the saved files when there is no internet.
(() => {
  const btn = document.getElementById('offline-btn');
  if (!('serviceWorker' in navigator) || !window.caches) return;
  const box = document.getElementById('offline');
  const rows = document.getElementById('offline-rows');
  const all = document.getElementById('offline-all');
  const note = document.getElementById('offline-note');
  const DONE = '/.saved';
  const name = (slug, version) => `saved|${slug}|${version}`;
  let list = null;
  let have = new Map(); // slug → version
  const busy = new Map(); // slug → 0..1

  navigator.serviceWorker.register('sw.js').catch(() => {});
  btn.hidden = false;

  /** A save only counts once its marker is in, so a half-finished one is never trusted. */
  async function look() {
    const found = new Map();
    for (const key of await caches.keys()) {
      const [kind, slug, version] = key.split('|');
      if (kind !== 'saved') continue;
      if (await (await caches.open(key)).match(DONE)) found.set(slug, version);
    }
    have = found;
  }

  async function grab(url) {
    for (let go = 0; ; go++) {
      try {
        const r = await fetch(url, { cache: 'no-cache', mode: 'cors', credentials: 'omit' });
        if (!r.ok) throw new Error(`${r.status} ${url}`);
        return r;
      } catch (err) {
        if (go === 2) throw err;
        await new Promise((ok) => setTimeout(ok, 500 * (go + 1)));
      }
    }
  }
  async function sha(buf) {
    const d = new Uint8Array(await crypto.subtle.digest('SHA-1', buf));
    return [...d.slice(0, 5)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function save(slug) {
    const g = list[slug];
    busy.set(slug, 0);
    draw();
    const temp = name(slug, `${g.version}-part`);
    await caches.delete(temp);
    try {
      const cache = await caches.open(temp);
      const jobs = [...Object.entries(g.files), ...g.libs.map((u) => [u, null])];
      const total = jobs.length;
      let done = 0;
      let fresh = true;
      const worker = async () => {
        while (jobs.length) {
          const [path, hash] = jobs.pop();
          const url = new URL(path, location.href).href;
          const r = await grab(url);
          if (/fonts\.googleapis\.com/.test(url)) {
            // Only the plain Latin letters: the rest of the alphabet soup isn't used
            const css = await r.clone().text();
            const blocks = css.split('/* ').filter((b) => b.startsWith('latin */'));
            for (const u of (blocks.join('') || css).matchAll(/url\((https:[^)]+)\)/g)) {
              if (!(await cache.match(u[1]))) await cache.put(u[1], await grab(u[1]));
            }
          }
          if (hash && (await sha(await r.clone().arrayBuffer())) !== hash) fresh = false;
          await cache.put(url, r);
          busy.set(slug, ++done / total);
          draw();
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
      // Move into place under the real name. If the site was mid-update, remember that and try again next time.
      const version = fresh ? g.version : `${g.version}-old`;
      const real = await caches.open(name(slug, version));
      for (const req of await cache.keys()) await real.put(req, await cache.match(req));
      await real.put(DONE, new Response('ok'));
      for (const key of await caches.keys()) if (key.startsWith(`saved|${slug}|`) && key !== name(slug, version)) await caches.delete(key);
      have.set(slug, version);
    } finally {
      await caches.delete(temp);
      busy.delete(slug);
      draw();
    }
  }

  async function saveMany(slugs) {
    navigator.storage?.persist?.().catch(() => {});
    note.textContent = '';
    try {
      if (have.get('home') !== list.home.version) await save('home');
      for (const s of slugs) await save(s);
    } catch (err) {
      console.warn('offline save failed', err);
      note.textContent = 'Hmm, that stopped part way. Check the internet and tap it again.';
    }
    draw();
  }
  /** Only when asked twice, and never without internet: it couldn't be fetched back. */
  function maybeForget(slug) {
    if (navigator.onLine && confirm(`Remove ${list[slug].title} from this device?`)) forget(slug);
  }
  async function forget(slug) {
    for (const key of await caches.keys()) if (key.startsWith(`saved|${slug}|`)) await caches.delete(key);
    have.delete(slug);
    draw();
  }

  const mb = (n) => `${n < 1e6 ? Math.max(0.1, n / 1e6).toFixed(1) : Math.round(n / 1e6)} MB`;
  const games = () => Object.keys(list ?? {}).filter((s) => s !== 'home');
  function draw() {
    for (const card of document.querySelectorAll('.games-grid .game-card, .featured-grid .game-card')) {
      const slug = card.getAttribute('href').replace(/[./]/g, '');
      card.classList.toggle('is-saved', have.has(slug));
    }
    document.body.classList.toggle('no-net', !navigator.onLine);
    if (!list || !box.open) return;
    const working = busy.size > 0;
    for (const slug of games()) {
      let row = rows.querySelector(`[data-slug="${slug}"]`);
      if (!row) {
        row = document.createElement('div');
        row.className = 'off-row';
        row.dataset.slug = slug;
        const icon = document.createElement('i');
        icon.textContent = list[slug].icon;
        const title = document.createElement('span');
        title.textContent = list[slug].title;
        const b = document.createElement('button');
        b.addEventListener('click', () => (have.has(slug) ? maybeForget(slug) : saveMany([slug])));
        row.append(icon, title, b);
        rows.append(row);
      }
      const b = row.lastChild;
      const text = busy.has(slug) ? `${Math.round(busy.get(slug) * 100)}%` : have.has(slug) ? '✅ Saved' : `⬇️ ${mb(list[slug].bytes)}`;
      if (b.textContent !== text) b.textContent = text;
      b.disabled = working;
      b.setAttribute('aria-label', `${have.has(slug) ? 'Remove saved' : 'Save'} ${list[slug].title}`);
    }
    const left = games().filter((s) => !have.has(s));
    all.disabled = working || !left.length;
    all.textContent = working ? 'Saving… keep this open' : left.length ? `⬇️ Save ${left.length === games().length ? 'all games' : 'the rest'} (${mb(left.reduce((n, s) => n + list[s].bytes, 0))})` : '✅ All saved. Have a great trip!';
  }

  const apple = /iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const asApp = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  document.getElementById('offline-ios').hidden = !(apple && !asApp);

  btn.addEventListener('click', () => {
    box.showModal();
    if (!list) note.textContent = 'Needs the internet for a moment to see the list of games.';
    draw();
  });
  box.addEventListener('click', (e) => {
    if (e.target === box || e.target.closest('.off-close')) box.close();
  });
  all.addEventListener('click', () => saveMany(games().filter((s) => !have.has(s))));
  addEventListener('online', draw);
  addEventListener('offline', draw);

  (async () => {
    await look();
    draw();
    list = await (await fetch('offline-files.json')).json();
    note.textContent = '';
    draw();
    // Quietly bring saved games up to date whenever the home page is opened online
    if (!navigator.onLine) return;
    for (const slug of [...have.keys()]) {
      if (!list[slug]) await forget(slug);
      else if (have.get(slug) !== list[slug].version && !busy.size) await save(slug);
    }
  })().catch(() => {});
})();
