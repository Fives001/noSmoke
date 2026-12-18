/* noSmoke 서비스 워커 - 오프라인 실행용 */
var CACHE = 'nosmoke-v38';
var MUSIC = 'nosmoke-music-v1';   // 배경음악 음원은 앱이 바뀌어도 다시 받지 않도록 따로 둔다
var ASSETS = [
  './',
  './index.html',
  './app.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './vendor/pixelfx.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return k === CACHE || k === MUSIC ? null : caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* 캐시 우선 + 백그라운드 갱신 (오프라인에서도 즉시 실행) */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* 배경음악: 한 번 받으면 저장해 두고 계속 쓴다 (구간 요청은 그냥 네트워크로) */
  if (url.pathname.indexOf('/music/') >= 0) {
    if (req.headers.get('range')) return;
    e.respondWith(caches.open(MUSIC).then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          if (res && res.status === 200) c.put(req, res.clone());
          return res;
        });
      });
    }));
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return hit || caches.match('./index.html');
      });
      return hit || net;
    })
  );
});
