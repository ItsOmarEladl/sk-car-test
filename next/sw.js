/*
 * Keeps the test on the branch laptop. Used only there: the page asks for it in sales mode.
 * Page: newest from the internet, the kept copy if the line is slow or gone. Pictures, cars and code: the kept copy first.
 * Films are never kept, they are too big.
 */
const STORE = 'sk-keep-1', SLOW = 3500, FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const still = u => u.origin === location.origin && /^\/(a|b|c|g|m)\/.+\.(js|css|webp|svg|png|jpg|json)$/.test(u.pathname);
let drill = false; /* a check can switch the internet off for this worker, to see what is left */

const good = r => r && (r.ok || r.type === 'opaque');
const net = async q => { if (drill) throw new Error('offline check'); return fetch(q); };
const keep = async (q, r) => { if (good(r)) await (await caches.open(STORE)).put(q, r.clone()); return r; };
/* old versions of the code are not needed once a new page is here */
const tidy = async html => { const c = await caches.open(STORE); for (const q of await c.keys()) { const n = new URL(q.url).pathname; if (/^\/a\/app\./.test(n) && !html.includes(n.slice(1))) await c.delete(q); } };

const page = async q => {
  const u = new URL(q.url), id = u.origin + u.pathname;
  const fresh = net(q).then(async r => { if (r.ok) { await keep(id, r); await tidy(await r.clone().text()); } return r; });
  const late = new Promise((_, no) => setTimeout(no, SLOW, new Error('slow')));
  try { return await Promise.race([fresh, late]); } catch { fresh.catch(() => {}); return await caches.match(id) || fresh; }
};
const file = async q => await caches.match(q) || net(q).then(r => keep(q, r)).catch(async e => { const old = await caches.match(q, { ignoreSearch: true }); if (old) return old; throw e; });

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('sk-keep-') && k !== STORE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return; if (q.headers.has('range')) { if (drill) e.respondWith(Response.error()); return; }
  if (q.mode === 'navigate') { if (u.pathname === '/next/' || u.pathname === '/next/index.html') e.respondWith(page(q)); return; }
  if (still(u) || FONTS.includes(u.hostname)) e.respondWith(file(q));
  else if (drill) e.respondWith(Response.error());
});
self.addEventListener('message', e => {
  const m = e.data || {}; if (m.sk === 'drill') { drill = !!m.on; return; } if (m.sk !== 'keep' || !Array.isArray(m.urls)) return;
  e.waitUntil((async () => {
    const urls = [...new Set(m.urls)].filter(s => { const u = new URL(s); return still(u) || FONTS.includes(u.hostname); }); let n = 0;
    const id = location.origin + (m.page === '/next/index.html' ? '/next/index.html' : '/next/'); try { await keep(id, await net(id)); } catch { /* next time */ }
    for (const u of urls) { try { if (!await caches.match(u)) await keep(u, await net(u)); n++; } catch { /* the next visit fetches it */ } if (n % 10 === 0 || n === urls.length) e.source?.postMessage({ sk: 'kept', n, of: urls.length }); }
    e.source?.postMessage({ sk: 'kept', n, of: urls.length });
  })());
});
