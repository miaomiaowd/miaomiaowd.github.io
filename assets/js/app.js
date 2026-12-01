/* ============================================================
   林嘉潼 · 数学题库 —— 页面渲染脚本
   ============================================================ */

(function () {
  'use strict';

  var KATEX_CDN = [
    'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/',
    'https://unpkg.com/katex@0.16.11/dist/',
    'https://cdn.jsdelivr.net/npm/katex@0.15.6/dist/'
  ];

  /* ---------------- 工具 ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* 轻量排版：处理段落、换行、显示公式、**加粗** */
  function rich(text) {
    var out = '';
    var parts = String(text).split(/(\$\$[\s\S]*?\$\$)/);
    parts.forEach(function (seg) {
      if (!seg) return;
      if (/^\$\$[\s\S]*\$\$$/.test(seg)) {
        out += '<div class="math-block">' + esc(seg) + '</div>';
        return;
      }
      var t = seg.replace(/^\s*\n+/, '').replace(/\n+\s*$/, '');
      if (!t.trim()) return;
      t.split(/\n{2,}/).forEach(function (p) {
        if (!p.trim()) return;
        var html = esc(p).replace(/\n/g, '<br>');
        html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        out += '<p>' + html + '</p>';
      });
    });
    return out;
  }

  /* 去掉 LaTeX 记号，用于搜索匹配 */
  function plain(text) {
    return String(text)
      .replace(/\$\$?/g, ' ')
      .replace(/\\[a-zA-Z]+/g, ' ')
      .replace(/[{}^_&]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  /* ---------------- KaTeX ---------------- */
  var katexPromise = null;

  function addCss(href) {
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = href;
    document.head.appendChild(l);
  }

  function addScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('load fail: ' + src)); };
      document.head.appendChild(s);
    });
  }

  function ensureKaTeX() {
    if (katexPromise) return katexPromise;
    katexPromise = (function () {
      var chain = Promise.resolve(false);
      KATEX_CDN.forEach(function (base) {
        chain = chain.then(function (ok) {
          if (ok) return true;
          addCss(base + 'katex.min.css');
          return addScript(base + 'katex.min.js')
            .then(function () { return addScript(base + 'contrib/auto-render.min.js'); })
            .then(function () {
              return !!(window.katex && window.renderMathInElement);
            })
            .catch(function () { return false; });
        });
      });
      return chain;
    })();
    return katexPromise;
  }

  function typeset(root) {
    if (!root || !window.renderMathInElement) return;
    try {
      window.renderMathInElement(root, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false,
        strict: false,
        ignoredClasses: ['no-math']
      });
    } catch (e) { /* 静默降级为原始 LaTeX */ }
  }

  var mathReady = false;
  function markMathReady() {
    if (mathReady) return;
    mathReady = true;
    document.documentElement.classList.add('math-ready');
  }

  /* ---------------- 渲染：题目卡片 ---------------- */
  function diffDots(n) {
    var s = '';
    for (var i = 1; i <= 5; i++) s += '<i' + (i <= n ? ' class="on"' : '') + '></i>';
    return '<span class="prob-diff" title="难度 ' + n + '/5" aria-label="难度 ' + n + '/5">' + s + '</span>';
  }

  function probCard(p) {
    var lv = LEVELS[p.level] || {};
    var tags = (p.tags || []).map(function (t) {
      return '<span class="tag" data-tag="' + esc(t) + '">' + esc(t) + '</span>';
    }).join('');

    var sol = '';
    if (p.answer || p.solution) {
      var ans = p.answer
        ? '<div class="sol-ans"><b>答案</b><div>' + rich(p.answer) + '</div></div>'
        : '';
      var body = p.solution ? '<div class="sol-body">' + rich(p.solution) + '</div>' : '';
      sol = '<div class="sol-wrap"><div class="sol-inner"><div class="sol-content">' +
            ans + body + '</div></div></div>';
    }

    var searchKey = plain(p.id + ' ' + p.title + ' ' + (p.tags || []).join(' ') + ' ' +
      p.question + ' ' + p.answer + ' ' + p.solution);

    return '<article class="prob fade-up" id="' + esc(p.id) + '" data-search="' + esc(searchKey) + '"' +
      ' style="--cat-color:' + (lv.accent || '#1b3a5f') + '">' +
        '<div class="prob-head">' +
          '<span class="prob-id">' + esc(p.id) + '</span>' +
          '<h3 class="prob-title">' + esc(p.title) + '</h3>' +
          diffDots(p.difficulty) +
        '</div>' +
        '<div class="prob-body">' + rich(p.question) + '</div>' +
        (tags ? '<div class="prob-tags">' + tags + '</div>' : '') +
        '<div class="prob-foot">' +
          '<span>' + esc(p.source || '') + '</span>' +
          (sol ? '<button class="toggle" type="button">' +
            '<span class="toggle-text">查看解析</span><span class="caret">▼</span></button>' : '') +
        '</div>' +
        sol +
      '</article>';
  }

  function openCard(card, open) {
    if (!card) return;
    card.classList.toggle('is-open', open);
    var btn = $('.toggle-text', card);
    if (btn) btn.textContent = open ? '收起解析' : '查看解析';
  }

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    var grid = $('#cat-grid');
    if (grid) {
      grid.innerHTML = Object.keys(LEVELS).map(function (k) {
        var lv = LEVELS[k];
        var n = PROBLEMS.filter(function (p) { return p.level === k; }).length;
        return '<a class="cat-card fade-up" href="' + k + '.html" style="--cat-color:' + lv.accent + '">' +
            '<div class="cat-roman">' + lv.roman + '</div>' +
            '<h3 class="cat-name">' + lv.full + '</h3>' +
            '<div class="cat-tagline">' + lv.tagline + '</div>' +
            '<p class="cat-desc">' + lv.desc + '</p>' +
            '<div class="cat-meta"><span>共 <span class="cat-count">' + n + '</span> 题</span>' +
              '<span>查看 →</span></div>' +
          '</a>';
      }).join('');
    }

    var total = PROBLEMS.length;
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
    set('stat-total', total);
    set('stat-junior', PROBLEMS.filter(function (p) { return p.level === 'junior'; }).length);
    set('stat-senior', PROBLEMS.filter(function (p) { return p.level === 'senior'; }).length);
    set('stat-college', PROBLEMS.filter(function (p) { return p.level === 'college'; }).length);

    /* 每日一题：按日期取模，同一天固定同一题 */
    var box = $('#daily');
    if (box && total) {
      var day = Math.floor(Date.now() / 86400000);
      var p = PROBLEMS[day % total];
      var lv = LEVELS[p.level];
      box.style.setProperty('--cat-color', lv.accent);
      box.innerHTML =
        '<div class="daily-head">' +
          '<span class="daily-label">Problem of the Day</span>' +
          '<span class="prob-id" style="background:' + lv.accent + '">' + esc(p.id) + '</span>' +
        '</div>' +
        '<h3 class="daily-title">' + esc(p.title) + '</h3>' +
        '<div class="daily-body">' + rich(p.question) + '</div>' +
        '<div class="daily-foot">' +
          '<span>' + lv.full + ' · ' + (p.tags || []).join(' / ') + '</span>' +
          '<a href="' + p.level + '.html#' + p.id + '">读解答 →</a>' +
        '</div>';
    }

    /* 最新添加 */
    var latest = $('#latest-list');
    if (latest) {
      latest.innerHTML = LATEST.slice(0, 5).map(function (p) {
        var lv = LEVELS[p.level];
        return '<a class="latest-item" href="' + p.level + '.html#' + p.id + '">' +
            '<span class="latest-date">' + p.added.replace(/-/g, '.') + '</span>' +
            '<span class="latest-title">' + esc(p.title) + '</span>' +
            '<span class="latest-lv" style="--cat-color:' + lv.accent + '">' + lv.name + '</span>' +
          '</a>';
      }).join('');
    }
  }

  /* ---------------- 分类页 ---------------- */
  function renderLevel(levelKey) {
    var lv = LEVELS[levelKey];
    if (!lv) return;

    document.documentElement.style.setProperty('--cat-color', lv.accent);
    var t = $('#page-title'); if (t) t.textContent = lv.full;
    var d = $('#page-desc'); if (d) d.textContent = lv.desc;

    var list = PROBLEMS.filter(function (p) { return p.level === levelKey; });
    var wrap = $('#prob-list');
    if (!wrap) return;

    if (!list.length) {
      wrap.innerHTML = '<div class="empty">这个分类还没有题目，敬请期待。</div>';
      $('#list-meta') && ($('#list-meta').hidden = true);
      return;
    }

    wrap.innerHTML = list.map(probCard).join('');

    /* 标签筛选 */
    var tagSet = {};
    list.forEach(function (p) { (p.tags || []).forEach(function (x) { tagSet[x] = (tagSet[x] || 0) + 1; }); });
    var tagNames = Object.keys(tagSet).sort(function (a, b) { return tagSet[b] - tagSet[a]; });

    var chips = $('#chips');
    if (chips) {
      chips.innerHTML = '<button class="chip is-active" type="button" data-tag="">全部</button>' +
        tagNames.map(function (x) {
          return '<button class="chip" type="button" data-tag="' + esc(x) + '">' + esc(x) + '</button>';
        }).join('');
    }

    var state = { tag: '', q: '' };
    var countEl = $('#count');

    function apply() {
      var shown = 0;
      $$('.prob', wrap).forEach(function (card) {
        var okTag = !state.tag || (card.querySelector('.prob-tags') &&
          Array.prototype.some.call(card.querySelectorAll('.tag'), function (el) {
            return el.getAttribute('data-tag') === state.tag;
          }));
        var okQ = !state.q || (card.getAttribute('data-search') || '').indexOf(state.q) > -1;
        var vis = okTag && okQ;
        card.style.display = vis ? '' : 'none';
        if (vis) shown++;
      });
      if (countEl) countEl.textContent = shown;
      var empty = $('#empty-hint');
      if (empty) empty.hidden = shown !== 0;
    }

    if (chips) {
      chips.addEventListener('click', function (e) {
        var btn = e.target.closest('.chip');
        if (!btn) return;
        $$('.chip', chips).forEach(function (c) { c.classList.remove('is-active'); });
        btn.classList.add('is-active');
        state.tag = btn.getAttribute('data-tag') || '';
        apply();
      });
    }

    var input = $('#search-input');
    if (input) {
      input.addEventListener('input', function () {
        state.q = plain(input.value);
        apply();
      });
    }

    var expandAll = $('#expand-all');
    if (expandAll) {
      expandAll.addEventListener('click', function () {
        var anyClosed = $$('.prob', wrap).some(function (c) {
          return c.style.display !== 'none' && !c.classList.contains('is-open');
        });
        $$('.prob', wrap).forEach(function (c) {
          if (c.style.display !== 'none') openCard(c, anyClosed);
        });
        expandAll.textContent = anyClosed ? '全部收起' : '全部展开';
      });
    }

    wrap.addEventListener('click', function (e) {
      var btn = e.target.closest('.toggle');
      if (!btn) return;
      var card = btn.closest('.prob');
      openCard(card, !card.classList.contains('is-open'));
    });

    apply();

    /* 从首页/链接带 hash 打开对应题目 */
    function openHash() {
      var id = decodeURIComponent(location.hash.replace('#', ''));
      if (!id) return;
      var card = document.getElementById(id);
      if (!card) return;
      state.tag = ''; state.q = '';
      if (input) input.value = '';
      $$('.chip', chips).forEach(function (c, i) { c.classList.toggle('is-active', i === 0); });
      apply();
      openCard(card, true);
      setTimeout(function () {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    }
    window.addEventListener('hashchange', openHash);
    openHash();
  }

  /* ---------------- 入场动画 ---------------- */
  function observeFade() {
    var els = $$('.fade-up');
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    els.forEach(function (el) { io.observe(el); });
    /* 首屏元素立即显示 */
    setTimeout(function () {
      $$('.hero .fade-up').forEach(function (el) { el.classList.add('is-in'); });
    }, 60);
  }

  /* ---------------- 启动 ---------------- */
  function init() {
    var page = document.body.getAttribute('data-page') || 'home';

    if (page === 'home') renderHome();
    else renderLevel(page);

    /* 导航高亮 */
    $$('.nav-links a').forEach(function (a) {
      if (a.getAttribute('href') === page + '.html' || (page === 'home' && a.getAttribute('href') === 'index.html')) {
        a.classList.add('is-active');
      }
    });

    observeFade();

    /* 先让公式就位，再淡入正文 */
    var guard = setTimeout(markMathReady, 2200);
    ensureKaTeX().then(function (ok) {
      if (ok) typeset(document.body);
      clearTimeout(guard);
      markMathReady();
    }).catch(function () {
      clearTimeout(guard);
      markMathReady();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
