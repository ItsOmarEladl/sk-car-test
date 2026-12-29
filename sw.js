/*
 * Keeps the test on the branch laptop. Used only there: the page asks for it in sales mode.
 * Page: newest from the internet, the kept copy if the line is slow or gone. Pictures, cars and code: the kept copy first.
 * Films are never kept, they are too big.
 */
const HOME = self.registration.scope, ROOT = new URL(HOME).pathname; /* the main address and the trial copy each keep their own */
const MINE = ROOT === '/' ? 'sk-keep-main-' : 'sk-keep-next-', STORE = MINE + '1', SLOW = 3500, FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const still = u => u.origin === location.origin && /^\/(a|b|c|g|m)\/.+\.(js|css|webp|svg|png|jpg|json)$/.test(u.pathname);
let drill = false; /* a check can switch the internet off for this worker, to see what is left */

const good = r => r && (r.ok || r.type === 'opaque');
const net = async q => { if (drill) throw new Error('offline check'); return fetch(q); };
const keep = async (q, r) => { if (good(r)) await (await caches.open(STORE)).put(q, r.clone()); return r; };
/* A page is only worth keeping together with its code: the code is kept first, then the page, then the old code goes.
   If the line drops halfway, the last complete version stays. */
const whole = async (id, r) => {
  const html = await r.clone().text(), c = await caches.open(STORE);
  const code = [...new Set(html.match(/a\/app\.[\w.-]+\.(?:js|css)/g) || [])].map(p => new URL('/' + p, location.origin).href);
  for (const u of code) if (!await c.match(u)) { const f = await net(u); if (!good(f)) return; await c.put(u, f); }
  await c.put(id, r);
  for (const q of await c.keys()) if (/^\/a\/app\./.test(new URL(q.url).pathname) && !code.includes(q.url)) await c.delete(q);
};

const page = async (q, e) => {
  let copy; const fresh = net(q).then(r => { if (r.ok) copy = r.clone(); return r; });
  e.waitUntil(fresh.then(() => copy && whole(HOME, copy)).catch(() => {}));
  const late = new Promise((_, no) => setTimeout(no, SLOW, new Error('slow')));
  try { return await Promise.race([fresh, late]); } catch { return await caches.match(HOME) || fresh; }
};
const file = async q => await caches.match(q) || net(q).then(r => keep(q, r)).catch(async e => { const old = await caches.match(q, { ignoreSearch: true }); if (old) return old; throw e; });

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if ((k.startsWith(MINE) || k === 'sk-keep-1') && k !== STORE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return; if (q.headers.has('range')) { if (drill) e.respondWith(Response.error()); return; }
  if (q.mode === 'navigate') { if (u.pathname === ROOT || u.pathname === ROOT + 'index.html') e.respondWith(page(q, e)); return; }
  if (still(u) || FONTS.includes(u.hostname)) e.respondWith(file(q));
  else if (drill) e.respondWith(Response.error());
});
self.addEventListener('message', e => {
  const m = e.data || {}; if (m.sk === 'drill') { drill = !!m.on; return; } if (m.sk !== 'keep' || !Array.isArray(m.urls)) return;
  e.waitUntil((async () => {
    const urls = [...new Set(m.urls)].filter(s => { const u = new URL(s); return still(u) || FONTS.includes(u.hostname); }); let n = 0;
    try { const r = await net(HOME); if (r.ok) await whole(HOME, r); } catch { /* next time */ }
    for (const u of urls) { try { if (!await caches.match(u)) await keep(u, await net(u)); n++; } catch { /* the next visit fetches it */ } if (n % 10 === 0 || n === urls.length) e.source?.postMessage({ sk: 'kept', n, of: urls.length }); }
    e.source?.postMessage({ sk: 'kept', n, of: urls.length });
  })());
});
