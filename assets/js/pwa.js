/* ============================================================
   把站点装到手机桌面（PWA）
   ------------------------------------------------------------
   · 注册 Service Worker（离线可看已缓存的页面）
   · Android / 桌面 Chrome、Edge：用系统安装弹窗
   · iOS Safari：没有安装 API，只提示「分享 → 添加到主屏幕」
   ============================================================ */
(function () {
  'use strict';

  var DISMISS_KEY = 'dadi.pwa.dismiss';
  var DISMISS_DAYS = 30;

  function standalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
  }

  function dismissed() {
    try {
      var t = parseInt(localStorage.getItem(DISMISS_KEY) || '0', 10);
      return t && (Date.now() - t) < DISMISS_DAYS * 864e5;
    } catch (e) { return false; }
  }

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {}
    var el = document.getElementById('pwa-tip');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function chip(opts) {
    if (standalone() || dismissed() || document.getElementById('pwa-tip')) return;
    var d = document.createElement('div');
    d.id = 'pwa-tip';
    d.className = 'pwa-tip';
    d.innerHTML =
      '<div class="pwa-tip-text"><b>' + opts.title + '</b><span>' + opts.sub + '</span></div>' +
      (opts.action ? '<button type="button" class="pwa-tip-go">' + opts.action + '</button>' : '') +
      '<button type="button" class="pwa-tip-x" aria-label="关闭">×</button>';
    document.body.appendChild(d);

    var x = d.querySelector('.pwa-tip-x');
    x.addEventListener('click', dismiss);
    var go = d.querySelector('.pwa-tip-go');
    if (go && opts.onGo) go.addEventListener('click', opts.onGo);
  }

  /* ---- Service Worker ---- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  /* ---- 安装入口 ---- */
  var deferred = null;

  function isMobile() {
    var ua = navigator.userAgent || '';
    return /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua);
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    setTimeout(function () {
      chip({
        title: isMobile() ? '装到手机桌面' : '装到电脑上',
        sub: isMobile()
          ? '以后像 App 一样点开，不用记网址'
          : '装完从开始菜单 / 程序坞直接打开，独立窗口',
        action: '安装',
        onGo: function () {
          if (!deferred) { dismiss(); return; }
          deferred.prompt();
          deferred.userChoice.then(function () { dismiss(); deferred = null; });
        }
      });
    }, 8000);
  });

  window.addEventListener('appinstalled', function () {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {}
    dismiss();
  });

  /* iOS：没有安装 API，给一次手动指引 */
  window.addEventListener('load', function () {
    var ua = navigator.userAgent || '';
    var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|MicroMessenger/.test(ua);
    if (!isIOS || !isSafari || standalone() || dismissed()) return;
    setTimeout(function () {
      chip({
        title: '装到手机桌面',
        sub: '点底部「分享」按钮 → 添加到主屏幕',
        action: '',
        onGo: null
      });
    }, 9000);
  });
})();
