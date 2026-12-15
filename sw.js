/* ============================================================
   数学资源站 · Service Worker
   ------------------------------------------------------------
   · 页面（导航请求）：先走网络，失败时用缓存，保证更新及时
   · 静态资源（css/js/字体/图片）：先给缓存，同时后台更新
   · Supabase 接口、PDF、外部 CDN：一律不拦，避免缓存登录态和脏数据
   ============================================================ */
var VERSION = 'dadi-v48';
var CORE = [
  './',
  './index.html',
  './problems.html',
  './notes.html',
  './papers.html',
  './friends.html',
  './user.html',
  './account.html',
  './login.html',
  './register.html',
  './teaching.html',
  './assets/css/style.css',
  './assets/css/role-theme.css',
  './assets/js/auth.js',
  './assets/js/content.js',
  './assets/js/nav.js',
  './assets/js/app.js',
  './assets/js/comments.js',
  './assets/js/pwa.js',
  './assets/favicon.svg',
  './assets/icons/icon-192.png',
  './manifest.json'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) {
      /* 单个资源失败不影响整体安装 */
      return Promise.all(CORE.map(function (u) {
        return c.add(u).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== VERSION; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }

  /* 只处理本站资源 */
  if (url.origin !== self.location.origin) return;
  /* PDF 体积大，不进缓存 */
  if (/\.pdf$/i.test(url.pathname)) return;
  /* 后台管理接口不缓存 */
  if (/\/rest\/v1\/|\/auth\/v1\//.test(url.pathname)) return;

  /* 页面：网络优先 */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match('./index.html');
        });
      })
    );
    return;
  }

  /* 其他静态资源：缓存优先 + 后台刷新 */
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
