// generado por game/pwa-plugin.ts: no editar a mano
const SHELL = 'ro-shell-a92db158671c-chris103';
const ASSETS = 'ro-assets-129-87';
const FONTS = 'ro-fonts';
const PRECACHE = JSON.parse(atob('W1siaW5kZXguaHRtbCIsNTM5ODBdLFsiYXBwLW1hbmlmZXN0Lmpzb24iLDY2NV0sWyJidWlsZC9CaXRtYXBGb250LUIyTUlxNTZOLmpzIiwxMzM2NF0sWyJidWlsZC9DYW52YXNQb29sLWJMcURXYlVxLmpzIiw3ODYyXSxbImJ1aWxkL0NhbnZhc1JlbmRlcmVyLUNWdEhtaTZZLmpzIiwxODgyN10sWyJidWlsZC9GaWx0ZXItQ2RnSFlVMHouanMiLDExMzFdLFsiYnVpbGQvUmVuZGVyVGFyZ2V0U3lzdGVtLURGdmhwNWR0LmpzIiw1NDIyNF0sWyJidWlsZC9UZXh0U3R5bGUtQ0s5TUs3dk8uanMiLDIyMTUyXSxbImJ1aWxkL1dlYkdMUmVuZGVyZXItRGphWlZQak0uanMiLDc0MTg5XSxbImJ1aWxkL1dlYkdQVVJlbmRlcmVyLURrd3drVl9TLmpzIiw1Njc3Nl0sWyJidWlsZC9icm93c2VyQWxsLTFRUXNpQXpHLmpzIiw0NDQ1NV0sWyJidWlsZC9nZXRQbzJUZXh0dXJlRnJvbVNvdXJjZS1CaUh3MDViay5qcyIsNzAwXSxbImJ1aWxkL2dldFRleGVsUmFuZ2VSZWN0cy1ENjRGZlRlVC5qcyIsMTA1NjJdLFsiYnVpbGQvbWFpbi1CNWZQWkgxTS5qcyIsMjY3NDM3N10sWyJidWlsZC9tYWluLWhPY082cHp1LmNzcyIsMjYyMDAzXSxbImJ1aWxkL3NvdWxfbGlua2VyLUpJN19aekZ3LmpzIiwzNjQ5NTU2XSxbImJ1aWxkL3RhbGVudHMtQzNxZ2VhMDMuanMiLDk0NzZdLFsiYnVpbGQvd2Vid29ya2VyQWxsLUNLT1BOTm5WLmpzIiwxNTUwMl0sWyJhcHAtaWNvbnMvYXBwLXJvLTE5Mi5wbmciLDMwOTk0XSxbImFwcC1pY29ucy9hcHAtcm8tNTEyLnBuZyIsMTM3NjU0XSxbImFwcC1pY29ucy9hcHAtcm8tYXBwbGUtMTgwLnBuZyIsMjQ1OTFdLFsiYXBwLWljb25zL2FwcC1yby1tYXNrYWJsZS01MTIucG5nIiwxMDgwNzddLFsiYXBwLWljb25zL2Zhdmljb24tcm8tNjQucG5nIiw1MDA5XSxbImZhdmljb24uaWNvIiwzNjA0MV0sWyJleHRlbnNpb25zL3NhdmVjb252L2RjLWJvb3RzdHJhcC5qcyIsMTY2OV0sWyJleHRlbnNpb25zL3NhdmVjb252L3BhbmVsLmpzIiwzMTIyNV0sWyJleHRlbnNpb25zL3NhdmVjb252L3BhbmVsLmNzcyIsMTE4M10sWyJleHRlbnNpb25zL3NhdmVjb252L2NvbnZlcnRlci5qcyIsNjE3ODFdLFsiZXh0ZW5zaW9ucy9zYXZlY29udi9jYXRhbG9nLmpzIiw4OTIyNF1d'));
const SCOPE = new URL(self.registration.scope);
const INDEX = new URL('index.html', SCOPE).href;

const TOTAL = PRECACHE.reduce((n, [, size]) => n + size, 0) || 1;

// lo que lleva bajado, a las páginas abiertas (como mucho cada 100 ms): la portada enseña «Actualizando… X%» (pwa.ts)
let loaded = 0;
let lastReport = 0;
async function report(force) {
  const now = Date.now();
  if (!force && now - lastReport < 100) return;
  lastReport = now;
  const p = Math.min(1, loaded / TOTAL);
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage({ t: 'sw-progress', p });
}

// cada archivo se cuenta mientras llega (leyendo una copia) y se guarda entero; si falla uno, falla la instalación
// (como addAll) y se queda la versión de antes
// iconos guardados como texto (app-icons-dc/X.gz.b64): se descomprimen aquí y se guardan con su nombre normal
const ICON_TXT = /^(?:app-icons\/(app-ro-[\w-]+\.png)|(favicon\.ico))$/;
async function iconFetch(u) {
  const m = u.match(ICON_TXT);
  if (!m) return fetch(new Request(u, { cache: 'reload' }));
  const name = m[1] || m[2];
  const t = await fetch(new Request('app-icons-dc/' + name + '.gz.b64', { cache: 'reload' }));
  if (!t.ok) return fetch(new Request(u, { cache: 'reload' }));
  const bin = Uint8Array.from(atob((await t.text()).trim()), (c) => c.charCodeAt(0));
  const data = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return new Response(data, { status: 200, headers: { 'content-type': name.endsWith('.ico') ? 'image/x-icon' : 'image/png' } });
}

async function precache() {
  const cache = await caches.open(SHELL);
  await Promise.all(PRECACHE.map(async ([u]) => {
    // cache: 'reload' para no meter en la caché nueva una copia vieja de la caché HTTP
    const res = await iconFetch(u);
    if (!res.ok) throw new Error(u + ': ' + res.status);
    const body = res.clone().body;
    if (body) {
      const reader = body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        loaded += value.length;
        void report(false);
      }
    }
    await cache.put(u, res);
  }));
  await report(true);
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache());
});

self.addEventListener('activate', (e) => {
  const keep = [SHELL, ASSETS, FONTS];
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ro-') && !keep.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// precarga desde la plaza (prefetch.ts): la página manda los archivos de los mapas de sus stages y aquí se bajan y
// guardan de uno en uno, sin pasar por la página (en el iPhone, la memoria de la página es la que cierra Safari).
// 'warm-stop' (al salir de la plaza) la corta para dejar la red a la partida.
let warmGen = 0;
let warmAbort = null;
async function warm(gen, urls) {
  const cache = await openCache(ASSETS);
  if (!cache) return;
  const abort = (warmAbort = new AbortController());
  for (const u of urls) {
    if (gen !== warmGen) return;
    try {
      if (await cached(cache, u, { ignoreVary: true })) continue;
      const net = new URL(u);
      net.searchParams.set('v', ASSETS);
      const res = await fetch(net.href, { signal: abort.signal, priority: 'low' });
      if (res.ok && res.status === 200 && gen === warmGen) await cache.put(u, res).catch(() => {});
    } catch {
      // cortada o sin red: lo que falte se bajará al jugar
    }
  }
}

// la página manda 'skip-waiting' cuando el jugador acepta la versión nueva
self.addEventListener('message', (e) => {
  const d = e.data;
  if (d === 'skip-waiting') self.skipWaiting();
  else if (d && (d.t === 'warm' || d.t === 'warm-stop')) {
    warmGen++;
    warmAbort?.abort();
    warmAbort = null;
    if (d.t !== 'warm' || !Array.isArray(d.urls)) return;
    const urls = d.urls.filter((u) => typeof u === 'string' && u.startsWith(SCOPE.origin + SCOPE.pathname + 'assets/'));
    e.waitUntil(warm(warmGen, urls));
  }
});

// ignoreVary: el servidor puede mandar "Vary: Origin" y los módulos JS/CSS se piden con cabecera Origin
// version: se añade a la URL al bajarlo (?v=) para que la CDN (Cloudflare) no devuelva la copia de antes del despliegue
// la caché puede fallar (borrados los datos del sitio con el worker aún vivo, almacenamiento lleno o bloqueado): entonces
// se va a la red como sin worker, en vez de dejar la página sin sus archivos
const openCache = (name) => caches.open(name).catch(() => null);
const cached = (cache, req, opts) => (cache ? cache.match(req, opts).catch(() => undefined) : undefined);
const store = (cache, req, res) => void cache?.put(req, res).catch(() => {});

async function cacheFirst(req, cacheName, version) {
  const cache = await openCache(cacheName);
  const hit = await cached(cache, req, { ignoreVary: true });
  if (hit) return hit;
  let net = req;
  if (version) {
    const u = new URL(req.url);
    u.searchParams.set('v', version);
    net = u.href;
  }
  const res = await fetch(net);
  if (res.ok && res.status === 200) store(cache, req, res.clone());
  return res;
}

// el índice de los assets va siempre a la red (la caché solo sin conexión): si se pidió mientras se subía un
// despliegue y se guardó uno viejo, con cacheFirst se quedaría atascado y el código nuevo no encontraría lo nuevo
async function networkFirst(req, cacheName) {
  const cache = await openCache(cacheName);
  try {
    const res = await fetch(req, { cache: 'no-store' });
    if (res.ok && res.status === 200) store(cache, req, res.clone());
    return res;
  } catch (err) {
    const hit = await cached(cache, req, { ignoreVary: true });
    if (hit) return hit;
    throw err;
  }
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await openCache(cacheName);
  const hit = await cached(cache, req, { ignoreVary: true });
  const net = fetch(req).then((res) => {
    if (res.ok || res.type === 'opaque') store(cache, req, res.clone());
    return res;
  });
  return hit || net;
}

// archivos binarios guardados como texto (X.gz.b64): se descomprimen aquí y se guardan en la caché de assets
const TXT_ASSET = /\/assets\/((?:maps\/anthell01\/.*|maps\/xmas\/.*|sprites\/deviruchi|sounds\/(?:ro_(?:sanctuary|safetywall|stormgust|waterball|fury|wind_magic|attack_katar)|deviruchi_\w+)|str\/textures\/[0-9a-f]+|fxtex\/tex_ro_ring_red|maps\/prontera_plaza\/(?:models|models\/t1(?:0[3-9]|1[0-4]))|sprites\/(?:andre|piere|deniro|vitata|ant_egg|giearth|maya_puple|maya|antonio|xm_celine_kimi|xm_tree|xmas_lunatic|xmas_smokey_gift|xmas_smokey_sock|gobline_xmas|orc_xmas|jakk_xmas|npc_santa|npc_trainer)|sounds\/(?:andre|vitata|ant_egg|giearth|maya)_\w+|bgm\/(?:anthell|xmas)|cards\/(?:4013|4043|4053|4087|4122|4146|4198|4168|4243|31023)|parts\/falcon\/falcon(?:\.pal)?|parts\/equip\/acc_(?:2253|5080|5081|18943|19601|19602|19603|19604|19605|19606|19607|19608)_[mf](?:\.pal)?|items\/(?:6681|5080|5081|18943|19601|19602|19603|19604|19605|19606|19607|19608|29001|29002|29003|29004|29005|29006|29007|29008|29009|29010|29011|29012|29013|29014|29015|29016)|stages\/(?:anthell|xmas)|maps\/(?:gef_fild10|xmas_fild01|lutie_story|toy_factory)\/.*|sprites\/(?:orc_baby|orc_archer|orc_lord|marin|sasquatch|garm_baby|garm|npc_xmasgift|orc_warrior_pet|orc_warrior_acc|high_orc_pet|orc_hero_pet|winter_ring_crystal|npc_catherine|xm_cookie|xm_cruiser|xm_mystcase|xm_lude|xm_hylozoist|xm_marionette|xm_teddy_bear|npc_toy_worker|npc_antonio|npc_noobasia_fallen|npc_noobasia_gate|npc_noobasia_sit|npc_noobasia|npc_granwidi|npc_kimi)|sounds\/(?:antonio_\w+|xm_celine_kimi_\w+|orc_baby_\w+|orc_archer_\w+|orc_lord_\w+|garm_baby_\w+|garm_\w+|winter_ice_wall)|bgm\/(?:lutie|toy_factory|winter_\d+)|cards\/(?:4135|4255|4256|4322|4375)|items\/(?:5007|5375|5381|5445|5738|6438|6439|7642|9017|9087|9121|10009|18850|19413|19976|20222|20526|20545|20546|20989|31440|98102|98103|98112|98119)|parts\/equip\/acc_(?:5007|5375|5381|5445|5738|18850|19413|19976|20222|31440|98102)_[mf](?:\.pal)?|parts\/equip\/acc_98103(?:\.pal)?|parts\/backs\/.*|str\/(?:str_kimi_\w+|str_winter_\w+|str_solstice_\w+)\/[\w-]+|fxtex\/(?:tex_xmas_\w+|winter-[\w-]+|toy-factory-[\w-]+|kimi-fiber-\w+|epilogue-\w+|jupitel_ball)|props\/christmas\/.*|stages\/(?:orc_village|lutie_field|toy_factory_story|toy_factory|lutie_story|christmas_eve))\.(png|jpg|wav|mp3|bin))$/;
const TXT_TYPE = { png: 'image/png', jpg: 'image/jpeg', wav: 'audio/wav', mp3: 'audio/mpeg', bin: 'application/octet-stream' };
async function textAsset(req, ext) {
  const key = req.url.split('?')[0];
  const cache = await openCache(ASSETS);
  const hit = await cached(cache, key, { ignoreVary: true });
  if (hit) return hit;
  const u = new URL(key + '.gz.b64');
  u.searchParams.set('v', ASSETS);
  const t = await fetch(u.href);
  if (!t.ok) return fetch(key);
  const bin = Uint8Array.from(atob((await t.text()).trim()), (c) => c.charCodeAt(0));
  const data = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const res = new Response(data, { status: 200, headers: { 'content-type': TXT_TYPE[ext], 'content-length': String(data.byteLength) } });
  store(cache, key, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method === 'GET') {
    const ta = new URL(req.url).pathname.match(TXT_ASSET);
    if (ta) {
      e.respondWith(textAsset(req, ta[2]));
      return;
    }
  }
  // la música va por <audio>, que pide trozos (Range): esa la sirve la red tal cual
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(staleWhileRevalidate(req, FONTS));
    return;
  }
  if (url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;

  // solo la portada es el juego; otras páginas (legal.html) van a la red como cualquier web
  if (req.mode === 'navigate' && (url.pathname === SCOPE.pathname || url.pathname === SCOPE.pathname + 'index.html')) {
    e.respondWith(caches.match(INDEX, { cacheName: SHELL, ignoreVary: true }).catch(() => undefined).then((r) => r || fetch(req)));
    return;
  }
  if (url.pathname === SCOPE.pathname + 'assets/manifest.json') {
    e.respondWith(networkFirst(req, ASSETS));
    return;
  }
  if (url.pathname.startsWith(SCOPE.pathname + 'assets/')) {
    e.respondWith(cacheFirst(req, ASSETS, ASSETS));
    return;
  }
  e.respondWith(caches.match(req, { cacheName: SHELL, ignoreSearch: true, ignoreVary: true }).catch(() => undefined).then((r) => r || fetch(req)));
});
