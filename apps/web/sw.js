// Lets the game run with no connection. The files below are kept after the first visit.
// Code always comes from the network when there is one, so a new version shows up at once.
// test/offline.test.js fails when a file the game needs is missing from this list.

const CACHE = "bachtobach-1";

const CODE = [
  "index.html", "levels.html", "game.html", "edit.html", "manifest.webmanifest",
  ...["base", "landing", "levels", "game", "edit"].map((name) => `css/${name}.css`),
  ...["audio", "challenge", "easy", "edit", "editor", "engine", "game", "level-maker", "levels", "map", "offline",
    "progress", "rhythm", "settings", "songs", "startup", "stave", "view"].map((name) => `scripts/${name}.js`),
  "vendor/tone.min.js",
];
// These never change, so the kept copy is used straight away.
const MEDIA = [
  "fonts/moderat_stylistic_set_01_bold.ttf",
  "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png",
  ...["note.png", "musickey.jpg", "brotherjohn.jpg", "bach.jpg", "zelda.jpg", "beatles.jpg", "queen.jpg",
    "mary.jpg", "ode.jpg", "moon.jpg", "stars.jpg", "bridge.jpg", "sleigh.jpg", "saints.jpg", "lady.jpg", "pedlar.jpg", "serenade.jpg", "storm.jpg", "mountain.jpg", "cancan.jpg", "piano.jpg", "dance.jpg", "church.jpg", "angels.jpg"].map((name) => `images/${name}`),
  ...[2, 3, 4, 5, 6].flatMap((octave) => ["C", "Ds", "Fs", "A"].map((name) => `samples/piano/${name}${octave}.mp3`)),
];

const urlOf = (path) => new URL(path, self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll([...CODE, ...MEDIA].map((path) => new Request(urlOf(path), { cache: "no-cache" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith("bachtobach-") && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const key = urlOf("") === url.origin + url.pathname ? urlOf("index.html") : url.origin + url.pathname; // ?level=... is the same page
  if (MEDIA.some((path) => urlOf(path) === key)) event.respondWith(keptFirst(request, key));
  else if (CODE.some((path) => urlOf(path) === key)) event.respondWith(networkFirst(request, key));
});

async function keptFirst(request, key) {
  return (await caches.match(key)) ?? fetch(request);
}

async function networkFirst(request, key) {
  try {
    // GitHub Pages tells browsers to keep files for ten minutes. Always ask if there is a newer one,
    // or a new page could run with an old script.
    const response = await fetch(request, { cache: "no-cache" });
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(key, copy)).catch(() => {});
      // The browser also keeps scripts in memory for as long as the site says. Tell it to ask every time.
      const headers = new Headers(response.headers);
      headers.set("cache-control", "no-cache");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    }
    return response;
  } catch (error) {
    const kept = await caches.match(key);
    if (kept) return kept;
    throw error;
  }
}
