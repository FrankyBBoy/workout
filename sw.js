// Service worker : rend le site utilisable hors ligne (au gym sans réseau).
// Stratégie « réseau d'abord » : en ligne, tu as toujours la dernière version ;
// hors ligne, la dernière copie enregistrée est utilisée.
// Change VERSION pour forcer le nettoyage de l'ancien cache.
const VERSION = "v4";
const CACHE = "musculation-" + VERSION;

const CORE = [
  "./",
  "index.html",
  "css/styles.css",
  "js/main.js",
  "js/data.js",
  "js/util.js",
  "js/card.js",
  "js/profiles.js",
  "js/progress.js",
  "js/tree.js",
  "js/storage.js",
  "js/guide.js",
  "js/plan.js",
  "js/generator.js",
  "js/timer.js",
  "js/tools.js",
  "js/units.js",
  "js/journal.js",
  "js/pwa.js",
  "data/exercises.json",
  "data/guide.json",
  "data/generator.json",
  "data/standards.json",
  "data/progressions.json",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-192.png",
];

self.addEventListener("install", (event) => {
  // Chaque fichier est ajouté séparément : un fichier absent ne bloque pas l'installation.
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(CORE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("musculation-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    // « no-cache » : le navigateur revalide sa copie auprès du serveur (GitHub Pages la garde 10 min sinon).
    fetch(req, { cache: "no-cache" })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html")))
  );
});
