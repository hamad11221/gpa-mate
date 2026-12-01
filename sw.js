// sw.js — caches the app files so GPA Mate opens without internet
const CACHE = 'gpamate-v2';
const FILES = ['./', './index.html', './manifest.json', './css/styles.css', './icons/icon-192.png', './icons/icon-512.png',
  './js/ui/app.js', './js/logic/gradeScale.js', './js/logic/models.js', './js/logic/validator.js',
  './js/logic/gpaCalculator.js', './js/logic/targetPlanner.js', './js/logic/gpaAdvisor.js', './js/data/storage.js'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) =>
  Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request))));
