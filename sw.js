// Offline helper for the whole arcade.
//
// Online: always asks the network first, so a push to main shows up right away.
// Offline (or on hopeless hotel wifi): serves whatever was saved with the
// "Play offline" button on the home page (offline.js does the saving).
const LIB_HOSTS = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const PATIENCE = 4000; // ms to wait for the network when we have a saved copy
let offlineUntil = 0; // after one failure, stop asking for a little while

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || request.cache === 'only-if-cached') return;
  const url = new URL(request.url);
  // offline.js fetches with no-cache while saving: let those go straight to the network
  if (request.cache === 'no-cache' && request.mode !== 'navigate' && !request.destination) return;
  if (url.origin === location.origin) e.respondWith(ownFile(request, url));
  else if (LIB_HOSTS.includes(url.hostname)) e.respondWith(library(request));
});

const saved = (url, own) => caches.match(url, { ignoreVary: true, ignoreSearch: own });

/** Pinned libraries and fonts never change, so a saved copy is always right. */
async function library(request) {
  return (await saved(request.url, false)) ?? fetch(request);
}

async function ownFile(request, url) {
  const path = url.pathname.replace(/index\.html$/, '');
  const copy = await saved(url.origin + path, true);
  if (!copy) {
    try {
      return await fetch(request);
    } catch (err) {
      if (request.mode !== 'navigate') throw err;
      if (!path.endsWith('/') && (await saved(`${url.origin}${path}/`, true))) return Response.redirect(`${url.origin}${path}/`);
      return notSaved();
    }
  }
  if (!navigator.onLine || Date.now() < offlineUntil) return part(request, copy);
  let timer;
  try {
    const net = await Promise.race([fetch(request), new Promise((_, no) => (timer = setTimeout(() => no(new Error('slow')), PATIENCE)))]);
    if (net.ok || net.type === 'opaqueredirect') return net;
  } catch {
    offlineUntil = Date.now() + 30000;
  } finally {
    clearTimeout(timer);
  }
  return part(request, copy);
}

/** Safari asks for sounds in byte ranges and refuses a plain full reply. */
async function part(request, copy) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!m || (!m[1] && !m[2])) return copy;
  const body = await copy.arrayBuffer();
  const size = body.byteLength;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': copy.headers.get('Content-Type') ?? 'application/octet-stream',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

function notSaved() {
  return new Response(
    `<!DOCTYPE html><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Not saved</title>
<body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;background:#0A0A12;color:#fff;font:600 22px system-ui;text-align:center">
<div style="font-size:90px">✈️🙈</div><div>This one isn't saved for offline.</div>
<a href="/" style="background:#FFE14D;color:#111;padding:16px 30px;border-radius:40px;text-decoration:none">🏠 Other games</a>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}
