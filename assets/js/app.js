/* ============================================================
   林嘉潼 · 数学资源站 —— 页面渲染脚本
   ============================================================ */

(function () {
  'use strict';

  var KATEX_CDN = [
    'assets/vendor/katex/',                              // 本地打包，优先，离线可用
    'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/',  // 备用 CDN
    'https://unpkg.com/katex@0.16.11/dist/'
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

  /* ---------------- LaTeX 归一化 ----------------
     AI 入库的内容常带三种"源码垃圾"，这里在显示前统一修正，
     保证 KaTeX 认得出、看得像数学符号：
       1) 字面 \n \t（JSON 二次转义留下的，页面上会看到 \n）
       2) \( ... \) / \[ ... \]（KaTeX 默认只认 $ / $$）
       3) 没包 $$ 的 \begin{aligned}...\end{aligned} */
  function fixMath(s) {
    var t = String(s == null ? '' : s);
    if (!t) return '';

    /* 1) 字面转义还原；\n 后跟小写字母时可能是 \nabla \neq \nu 等命令，不能动 */
    t = t.replace(/\\r\\n/g, '\n')
         .replace(/\\n(?![a-z])/g, '\n')      /* \n 后跟大写字母/数字/中文都不是 LaTeX 命令 */
         .replace(/\\t(?![a-z])/g, '  ');
    /* 有人把换行写成 "/n"（只认句读后面或紧跟括号/数字的，避免把 1/n 当换行） */
    t = t.replace(/(^|[\n。；：，、）】])\s*\/[nN](?![a-zA-Z])/g, '$1\n');
    t = t.replace(/\/(n|N)(?=\s*[(（\[【0-9])/g, '\n');

    /* 2) \[...\] → $$...$$ ，\(...\) → $...$ ；前面多一个反斜杠（\\[2mm]）时不碰 */
    t = t.replace(/(^|[^\\])\\\[([\s\S]*?)\\\]/g, function (m, pre, body) {
      return pre + '$$' + body.replace(/^\s+|\s+$/g, '') + '$$';
    });
    t = t.replace(/(^|[^\\])\\\(([\s\S]*?)\\\)/g, function (m, pre, body) {
      return pre + '$' + body.replace(/^\s+|\s+$/g, '') + '$';
    });

    /* 3) 裸环境包成显示公式：只在「数学片段之外」做，避免 $$ 套 $$ */
    var segs = t.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]*\$)/);
    for (var i = 0; i < segs.length; i++) {
      if (i % 2 === 1) continue;   /* 奇数位是已有的数学片段，跳过 */
      segs[i] = segs[i].replace(
        /(^|\n)([ \t]*)(\\begin\{(aligned|align\*?|array|matrix|pmatrix|bmatrix|vmatrix|cases|gathered|split)\}[\s\S]*?\\end\{\4\})/g,
        function (m, pre, sp, body) { return pre + sp + '$$' + body + '$$'; });
    }
    return segs.join('');
  }

  /* ---------------- 排版清理 ----------------
     只删「多余符号 / 多余空白」，不改任何内容：
       · CRLF、行尾空格、连续空行
       · 空的 $$ $$（会撑出一块空白）
       · 公式结尾多余的 \quad \, \; 之类残余间距
       · 中文标点前的空格、重复标点（。。 ，，）
     公式（$...$ / $$...$$）内部一律不动。 */
  function tidy(s) {
    var t = String(s == null ? '' : s);
    if (!t) return '';
    t = t.replace(/\r\n?/g, '\n')
         .replace(/\u00a0/g, ' ')
         .replace(/[\u200b\ufeff]/g, '')
         .replace(/[ \t]+$/gm, '')
         .replace(/\n{3,}/g, '\n\n')
         .replace(/\$\$[ \t]*\$\$/g, '')
         .replace(/[ \t]*(?:\\(?:quad|qquad|,|;|!)|\\)[ \t]*\$\$/g, '$$');
    var segs = t.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]*\$)/);
    for (var i = 0; i < segs.length; i++) {
      if (i % 2 === 1) continue;
      segs[i] = segs[i]
        .replace(/[ \t]+([，。；：、？！）】》」”’])/g, '$1')
        .replace(/([（【《「“‘])[ \t]+/g, '$1')
        .replace(/([，。；：、])\1+/g, '$1');
    }
    return segs.join('').replace(/^\s+|\s+$/g, '');
  }

  function inlineTidy(s) {
    return esc(tidy(fixMath(s))).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  }
  function inlineRaw(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  }
  function inline(s) { return inlineTidy(s); }

  function mdTable(lines) {
    var rows = lines.filter(function (l) { return /^\s*\|/.test(l); }).map(function (l) {
      return l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); });
    }).filter(function (r) {
      return !r.every(function (c) { return /^:?-{2,}:?$/.test(c); });
    });
    if (rows.length < 1) return '';
    var head = rows.shift();
    var html = '<table><thead><tr>' + head.map(function (c) {
      return '<th>' + inline(c) + '</th>';
    }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      html += '<tr>' + r.map(function (c) { return '<td>' + inline(c) + '</td>'; }).join('') + '</tr>';
    });
    return html + '</tbody></table>';
  }

  var LI_UL = /^\s*[-*+•]\s+/;
  var LI_OL = /^\s*\d{1,2}[.)、]\s+/;
  function isPh(l) { return /^\u0000\d+\u0000$/.test(String(l).trim()); }

  /* 一段（空行之间）的排版：表格 / 引用 / 列表 / 段落 */
  function renderBlock(lines) {
    var out = '', i = 0;
    while (i < lines.length) {
      var ln = lines[i];
      if (!ln || !ln.trim()) { i++; continue; }

      if (/^\s*\|/.test(ln) && i + 1 < lines.length && /^\s*\|/.test(lines[i + 1])) {
        var tl = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) { tl.push(lines[i]); i++; }
        out += mdTable(tl);
        continue;
      }

      if (/^\s*>/.test(ln)) {
        var ql = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) {
          ql.push(lines[i].replace(/^\s*>\s?/, '')); i++;
        }
        out += '<blockquote>' + ql.map(inlineRaw).join('<br>') + '</blockquote>';
        continue;
      }

      if (LI_UL.test(ln) || LI_OL.test(ln)) {
        var ordered = LI_OL.test(ln) && !LI_UL.test(ln);
        var re = ordered ? LI_OL : LI_UL;
        var lis = [], cur = null;
        while (i < lines.length) {
          var l = lines[i];
          if (!l.trim()) break;
          if (re.test(l)) { cur = [l.replace(re, '')]; lis.push(cur); i++; continue; }
          if (!cur) break;
          cur.push(l); i++;
        }
        out += (ordered ? '<ol' : '<ul') + ' class="prose-list">' + lis.map(function (arr) {
          return '<li>' + arr.map(function (x) { return isPh(x) ? x : inlineRaw(x); }).join('<br>') + '</li>';
        }).join('') + (ordered ? '</ol>' : '</ul>');
        continue;
      }

      if (isPh(ln)) { out += ln; i++; continue; }

      var pl = [];
      while (i < lines.length) {
        var l2 = lines[i];
        if (!l2 || !l2.trim()) break;
        /* 首个行一定要吃掉，否则遇到「孤零零一行 |」会死循环 */
        if (pl.length && (/^\s*\|/.test(l2) || /^\s*>/.test(l2) || LI_UL.test(l2) || LI_OL.test(l2) || isPh(l2))) break;
        pl.push(l2); i++;
      }
      if (pl.length) {
        /* 段落里夹着显示公式时要断开 <p>，否则浏览器会自己拆坏结构 */
        var cur = [];
        pl.forEach(function (line) {
          String(line).split(/(\u0000\d+\u0000)/).forEach(function (piece) {
            if (/^\u0000\d+\u0000$/.test(piece)) {
              if (cur.length) { out += '<p>' + cur.join('<br>') + '</p>'; cur = []; }
              out += piece;
            } else if (piece) {
              cur.push(inlineRaw(piece));
            }
          });
        });
        if (cur.length) out += '<p>' + cur.join('<br>') + '</p>';
      }
    }
    return out;
  }

  /* 模型画的 SVG 走 ```svg 代码块进来：只留画图用的东西，
     脚本、事件属性、外链一律剥掉 */
  function sanitizeSvg(s) {
    var t = String(s || '')
      .replace(/<\s*script[\s\S]*?<\s*\/\s*script\s*>/gi, '')
      .replace(/<\s*foreignObject[\s\S]*?<\s*\/\s*foreignObject\s*>/gi, '')
      .replace(/<\s*(animate|animateTransform|animateMotion|set|handler)\b[^>]*>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\s(?:xlink:)?href\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '');
    /* 只给了 width/height、没写 viewBox 的，补一个：
       没有 viewBox 的 svg 被 CSS 拉宽时会裁切而不是等比缩放 */
    t = t.replace(/<svg\b([^>]*)>/i, function (m, attrs) {
      if (/\bviewBox\s*=/i.test(attrs)) return m;
      var w = /\bwidth\s*=\s*['"]?\s*([\d.]+)/i.exec(attrs);
      var h = /\bheight\s*=\s*['"]?\s*([\d.]+)/i.exec(attrs);
      if (!w || !h) return m;
      return '<svg' + attrs + ' viewBox="0 0 ' + w[1] + ' ' + h[1] + '">';
    });
    return t;
  }

  /* 轻量排版：段落、换行、显示公式、表格、引用、列表、图片、**加粗**
     显示公式与图片先抽成占位符，避免被段落/列表切碎。 */
  function rich(text) {
    var t = tidy(fixMath(text));
    if (!t) return '';
    var store = [];
    /* ```svg 代码块：几何图，原样嵌进 figure */
    t = t.replace(/```svg[ \t]*\r?\n?([\s\S]*?)```/gi, function (m, code) {
      store.push('<figure class="fig fig-svg">' + sanitizeSvg(code) + '</figure>');
      return '\u0000' + (store.length - 1) + '\u0000';
    });
    t = t.replace(/\$\$[\s\S]*?\$\$/g, function (m) {
      store.push('<div class="math-block">' + esc(m) + '</div>');
      return '\u0000' + (store.length - 1) + '\u0000';
    });
    t = t.replace(/!\[([^\]]*)\]\(([^)]*)\)/g, function (m, a, b) {
      /* 本站写法是 ![图片地址](图注)；从别处粘来的标准 markdown
         是 ![图注](图片地址)，按「谁像地址就用谁当 src」自动纠正 */
      var src = a, cap = b;
      if (!/^(?:https?:|data:|\/|\.)/i.test(a) && /^(?:https?:|data:|\/|\.)/i.test(b)) {
        src = b; cap = a;
      }
      store.push('<figure class="fig"><img src="' + esc(src) + '" alt="' + esc(cap) + '" loading="lazy">' +
        (cap ? '<figcaption>' + esc(cap) + '</figcaption>' : '') + '</figure>');
      return '\u0000' + (store.length - 1) + '\u0000';
    });
    var out = '';
    t.split(/\n{2,}/).forEach(function (block) {
      if (!block.trim()) return;
      out += renderBlock(block.split('\n'));
    });
    return out.replace(/\u0000(\d+)\u0000/g, function (m, i) { return store[Number(i)] || ''; });
  }

  /* 去掉 LaTeX 记号，用于搜索匹配 */
  function plain(text) {
    return fixMath(text)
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
          { left: '\\[', right: '\\]', display: true },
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

  /* ---------------- 留言区懒加载 ----------------
     妙题页一屏只看得到一两道题，没必要给整本 381 道题都建留言框。
     滚到视口附近（前后各留 300px）才真去建、真去查。 */
  function lazyMountComments(wrap) {
    if (!window.COMMENTS || !wrap) return;
    if (typeof window.IntersectionObserver !== 'function') {
      window.COMMENTS.mount(wrap);          /* 老浏览器：还是一次全挂 */
      return;
    }
    var els = $$('[data-cmt-type]', wrap);
    if (!els.length) return;
    var io = new window.IntersectionObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (!list[i].isIntersecting) continue;
        io.unobserve(list[i].target);
        window.COMMENTS.mount(list[i].target);
      }
    }, { rootMargin: '300px 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------------- 渲染：题目卡片 ---------------- */
  /* 难度圆点。大帝登录后 renderProblems 会给它加 .is-edit，变成可点的 role=slider：
     点第 n 个圆点 = 难度改成 n；左右方向键也能调。其他人只是看，点不动。 */
  function diffDots(n, id) {
    var s = '';
    for (var i = 1; i <= 5; i++) {
      s += '<i data-v="' + i + '"' + (i <= n ? ' class="on"' : '') + '></i>';
    }
    return '<span class="prob-diff" data-diff="' + n + '"' + (id ? ' data-for="' + esc(id) + '"' : '') +
      ' title="难度 ' + n + ' / 5" aria-label="难度 ' + n + ' / 5">' + s + '</span>';
  }

  /* 小节 id → 小节名，renderProblems 每次渲染前重填 */
  var SECTION_NAMES = {};

  /* 题目 id → 答案 / 解析原文，点开解析时才用 rich() 排版（见 probCard） */
  var SOL_TXT = {};

  /* 把解析真正排进卡片；已经排过就直接返回，一组题反复展开也只排一次 */
  function fillSol(card) {
    if (!card) return;
    var box = $('.sol-content[data-sol]', card);
    if (!box) return;
    var t = SOL_TXT[card.id];
    box.removeAttribute('data-sol');
    if (!t) return;
    var html = '';
    if (t.ans) html += '<div class="sol-ans"><b>答案</b><div>' + rich(t.ans) + '</div></div>';
    if (t.body) html += '<div class="sol-body">' + rich(t.body) + '</div>';
    box.innerHTML = html;
    /* 公式还没加载好就先留着源码，加载完再补排一次 */
    if (window.renderMathInElement) typeset(box);
    else ensureKaTeX().then(function () { typeset(box); }, function () {});
    void card.offsetHeight;   /* 先把高度量出来，展开动画才知道终点 */
  }

  function probCard(p) {
    var lv = LEVELS[p.level] || {};
    var tags = (p.tags || []).map(function (t) {
      return '<span class="tag" data-tag="' + esc(t) + '">' + esc(t) + '</span>';
    }).join('');

    var secName = p.section ? (SECTION_NAMES[p.section] || '') : '';
    var secTag = '<span class="tag tag-sec" data-sec-tag' + (secName ? '' : ' hidden') +
      (secName ? ' title="小节：' + esc(secName) + '"' : '') + '>' +
      (secName ? esc(secName) : '') + '</span>';

    /* 解析区先只留一个空壳：点「查看解析」那一刻才把内容排进 DOM。
       381 道题把解析全铺进来的话，光公式就是五十多万个节点，
       批量管理里点一下、翻一页都要先重算这一大坨样式，这就是卡的根源。 */
    var sol = '';
    if (p.answer || p.solution) {
      SOL_TXT[p.id] = { ans: p.answer || '', body: p.solution || '' };
      sol = '<div class="sol-wrap"><div class="sol-inner"><div class="sol-content" data-sol="wait"></div></div></div>';
    }

    var searchKey = plain(p.id + ' ' + p.title + ' ' + (p.tags || []).join(' ') + ' ' +
      p.question + ' ' + p.answer + ' ' + p.solution);

    return '<article class="prob fade-up" id="' + esc(p.id) + '" data-search="' + esc(searchKey) + '"' +
      ' data-diff="' + (Number(p.difficulty) || 3) + '"' +
      ' data-sec="' + esc(p.section || '') + '"' +
      ' style="--cat-color:' + (lv.accent || '#1b3a5f') + '">' +
        '<div class="prob-head">' +
          /* 勾选框：平时不显示，大帝打开「批量管理」才出现（样式见 body.bulk-mode） */
          '<button class="pick" type="button" aria-pressed="false" aria-label="选中 ' + esc(p.id) +
            '" title="选中这道题"></button>' +
          '<span class="prob-id">' + esc(p.id) + '</span>' +
          '<h3 class="prob-title">' + esc(p.title) + '</h3>' +
          diffDots(Number(p.difficulty) || 3, p.id) +
        '</div>' +
        '<div class="prob-q">' +
          '<div class="prob-body">' + rich(p.question) + '</div>' +
          '<div class="prob-tags' + ((tags || secName) ? '' : ' is-empty') + '">' + secTag + tags + '</div>' +
        '</div>' +
        '<div class="prob-foot">' +
          '<span>' + esc(p.source || '') + (p.owner_name ? ' · ' + authorHtml(p.owner_id, p.owner_name) : '') + '</span>' +
          '<span class="prob-acts">' +
            '<button class="demote" type="button" data-demote="' + esc(p.id) + '"' +
              ' title="把这道题转移到别的章节 / 小节">贬谪</button>' +
            (sol ? '<button class="toggle" type="button">' +
              '<span class="toggle-text">查看解析</span><span class="caret">▼</span></button>' : '') +
          '</span>' +
        '</div>' +
        sol +
        '<div class="cmt" data-cmt-type="problem" data-cmt-id="' + esc(p.id) + '"></div>' +
      '</article>';
  }

  function openCard(card, open) {
    if (!card) return;
    if (open) fillSol(card);            /* 展开前先把解析排进去，动画才有高度 */
    card.classList.toggle('is-open', open);
    var btn = $('.toggle-text', card);
    if (btn) btn.textContent = open ? '收起解析' : '查看解析';
    if (open && window.COMMENTS) window.COMMENTS.mount(card);
  }

  /* ---------------- 首页 ---------------- */
  /* 把一道题画进首页右侧那张卡片（每日一题 / 随机秒题共用） */
  function paintDaily(p, label) {
    var box = $('#daily');
    if (!box || !p) return;
    var lv = LEVELS[p.level] || { accent: '#1b3a5f', full: p.subject || '' };
    box.style.setProperty('--cat-color', lv.accent);
    box.innerHTML =
      '<div class="daily-head">' +
        '<span class="daily-label">' + esc(label) + '</span>' +
        '<span class="prob-id" style="background:' + lv.accent + '">' + esc(p.id) + '</span>' +
      '</div>' +
      '<h3 class="daily-title">' + esc(p.title) + '</h3>' +
      '<div class="daily-body">' + rich(p.question) + '</div>' +
      '<div class="daily-foot">' +
        '<span>' + esc(p.subject || lv.full) + ' · ' + esc((p.tags || []).join(' / ')) + '</span>' +
        '<a href="problems.html#' + p.id + '">读解答 →</a>' +
      '</div>';
    typeset(box);
  }

  function renderHome() {
    /* 四个模块入口 */
    var grid = $('#module-grid');
    if (grid) {
      var mods = [
        { href: 'problems.html', roman: 'Ⅰ', name: '妙题', tagline: 'Practice', accent: '#1b3a5f',
          desc: '按科目拆散的题目，可筛选、可搜索，每题带完整解析。',
          n: PROBLEMS.length, unit: '题' },
        { href: 'notes.html', roman: 'Ⅱ', name: '妙知识点', tagline: 'Notes', accent: '#0f5f5b',
          desc: '按章节整理的妙知识点笔记，公式与易错点一并标注。',
          n: (typeof NOTES !== 'undefined' ? NOTES.length : 0), unit: '章' },
        { href: 'papers.html', roman: 'Ⅲ', name: '妙文档', tagline: 'Documents', accent: '#6d2a3c',
          desc: '完整资料的题目版与答案版 PDF，可在线阅读或下载。',
          n: (typeof PAPERS !== 'undefined' ? PAPERS.length : 0), unit: '份' },
        { href: 'teaching.html', roman: 'Ⅳ', name: '妙上课', tagline: 'Teaching', accent: '#8a5a2b',
          desc: '初中 / 高中 / 大学的备课资料，需分组密钥查看。',
          n: (typeof TEACHING !== 'undefined' ? TEACHING.reduce(function (a, g) { return a + (g.docs ? g.docs.length : 0); }, 0) : 0), unit: '份' }
      ];
      grid.innerHTML = mods.map(function (m) {
        return '<a class="cat-card fade-up" href="' + m.href + '" style="--cat-color:' + m.accent + '">' +
            '<div class="cat-roman">' + m.roman + '</div>' +
            '<h3 class="cat-name">' + m.name + '</h3>' +
            '<div class="cat-tagline">' + m.tagline + '</div>' +
            '<p class="cat-desc">' + m.desc + '</p>' +
            '<div class="cat-meta"><span>共 <span class="cat-count">' + m.n + '</span> ' + m.unit + '</span>' +
              '<span>进入 →</span></div>' +
          '</a>';
      }).join('');
    }

    var total = PROBLEMS.length;
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
    set('stat-total', total);
    set('stat-notes', (typeof NOTES !== 'undefined' ? NOTES.length : 0));
    set('stat-papers', (typeof PAPERS !== 'undefined' ? PAPERS.length : 0));

    /* 随机秒一题：直接换掉右侧卡片里的题目 */
    var rndBtn = document.getElementById('random-jump');
    if (rndBtn) {
      rndBtn.addEventListener('click', function (e) {
        e.preventDefault();
        if (!PROBLEMS.length) return;
        var cur = rndBtn.getAttribute('data-cur');
        var p = PROBLEMS[Math.floor(Math.random() * PROBLEMS.length)];
        for (var k = 0; k < 6 && PROBLEMS.length > 1 && p.id === cur; k++) {
          p = PROBLEMS[Math.floor(Math.random() * PROBLEMS.length)];
        }
        paintDaily(p, '随机秒一题');
        rndBtn.setAttribute('data-cur', p.id);
        var card = document.getElementById('daily');
        if (card) {
          card.classList.remove('is-flash');
          void card.offsetWidth;
          card.classList.add('is-flash');
          if (window.innerWidth < 900) card.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      });
    }

    /* 每日一题：按日期取模，同一天固定同一题 */
    if (total) {
      var day = Math.floor(Date.now() / 86400000);
      paintDaily(PROBLEMS[day % total], 'Problem of the Day');
    }

    /* 最新添加或修改 */
    var latest = $('#latest-list');
    if (latest) {
      latest.innerHTML = LATEST.slice(0, 5).map(function (p) {
        var lv = LEVELS[p.level];
        var stamp = (p.updated || p.added || '').replace(/-/g, '.');
        var isEdit = p.updated && p.updated !== p.added;
        return '<a class="latest-item" href="' + 'problems.html#' + p.id + '">' +
            '<span class="latest-date">' + stamp + '</span>' +
            (isEdit ? '<span class="latest-edit">修订</span>' : '') +
            '<span class="latest-title">' + esc(p.title) + '</span>' +
            '<span class="latest-lv" style="--cat-color:' + lv.accent + '">' + lv.name + '</span>' +
          '</a>';
      }).join('');
    }
  }

  /* ---------------- 分类页 ---------------- */
  /* 路径编码：支持中文、空格文件名；完整 URL（Supabase 存储）原样返回 */
  function authorHtml(ownerId, ownerName) {
    if (!ownerName) return '';
    var name = esc(ownerName);
    return ownerId
      ? '<a class="author-link" href="user.html?u=' + encodeURIComponent(ownerId) + '">' + name + '</a>'
      : name;
  }

  function encodePath(p) {
    var s = String(p == null ? '' : p);
    if (/^(?:https?:)?\/\//i.test(s) || /^data:/i.test(s)) return s;
    return s.split('/').map(encodeURIComponent).join('/');
  }

  function paintPager(el, total, page, size, onChange) {
    if (!el) return;
    var pages = Math.max(1, Math.ceil(total / size));
    if (total <= size) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    var html = '<button type="button" data-p="prev"' + (page <= 1 ? ' disabled' : '') + '>上一页</button>';
    var last = 0;
    for (var i = 1; i <= pages; i++) {
      var show = pages <= 9 || i === 1 || i === pages || Math.abs(i - page) <= 1;
      if (!show) {
        if (last !== -1) { html += '<span class="pager-info">…</span>'; last = -1; }
        continue;
      }
      html += '<button type="button" data-p="' + i + '"' + (i === page ? ' class="is-active"' : '') + '>' + i + '</button>';
      last = i;
    }
    html += '<button type="button" data-p="next"' + (page >= pages ? ' disabled' : '') + '>下一页</button>';
    html += '<span class="pager-info">第 ' + page + ' / ' + pages + ' 页</span>';
    el.innerHTML = html;
    el.onclick = function (e) {
      var b = e.target.closest('button[data-p]');
      if (!b || b.disabled) return;
      var v = b.getAttribute('data-p');
      var n = v === 'prev' ? page - 1 : v === 'next' ? page + 1 : Number(v);
      if (n < 1) n = 1;
      if (n > pages) n = pages;
      if (n !== page) onChange(n);
    };
  }

  /* 轻提示：改难度这类"小动作"不适合弹窗，用底部一条会自己消失的条 */
  var toastTimer = null;
  function toast(msg, ok) {
    var el = document.getElementById('dadi-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'dadi-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.toggle('is-err', !ok);
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2600);
  }

  /* 通用小对话框：返回 Promise —— 点确定给 {字段:值}，取消 / 点遮罩 / Esc 给 null */
  function openDialog(opt) {
    return new Promise(function (resolve) {
      var mask = document.createElement('div');
      mask.className = 'dlg';
      var fields = (opt.fields || []).map(function (f) {
        var ctrl;
        if (f.type === 'select') {
          ctrl = '<select data-f="' + esc(f.name) + '">' + (f.options || []).map(function (o) {
            return '<option value="' + esc(o.value) + '"' +
              (String(o.value) === String(f.value == null ? '' : f.value) ? ' selected' : '') + '>' +
              esc(o.label) + '</option>';
          }).join('') + '</select>';
        } else {
          ctrl = '<input data-f="' + esc(f.name) + '" type="text" value="' +
            esc(f.value == null ? '' : f.value) + '" placeholder="' + esc(f.placeholder || '') + '" autocomplete="off">';
        }
        return '<label class="dlg-field"><span>' + esc(f.label) + '</span>' + ctrl + '</label>';
      }).join('');

      mask.innerHTML = '<div class="dlg-card" role="dialog" aria-modal="true">' +
          '<h4 class="dlg-title">' + esc(opt.title || '') + '</h4>' +
          (opt.hint ? '<p class="dlg-hint">' + esc(opt.hint) + '</p>' : '') +
          fields +
          '<div class="dlg-actions">' +
            '<button class="dlg-btn" type="button" data-a="cancel">取消</button>' +
            '<button class="dlg-btn ' + (opt.danger ? 'is-go' : 'is-primary') + '" type="button" data-a="ok">' +
              esc(opt.okText || '确定') + '</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(mask);

      function val(name) {
        var el = mask.querySelector('[data-f="' + name + '"]');
        return el ? el.value : '';
      }
      function readAll() {
        var v = {};
        (opt.fields || []).forEach(function (f) { v[f.name] = val(f.name); });
        return v;
      }
      function setOptions(name, options, keep) {
        var el = mask.querySelector('[data-f="' + name + '"]');
        if (!el) return;
        el.innerHTML = (options || []).map(function (o) {
          return '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>';
        }).join('');
        if (keep != null) el.value = String(keep);
      }
      function close(v) {
        document.removeEventListener('keydown', onKey);
        if (mask.parentNode) mask.parentNode.removeChild(mask);
        resolve(v);
      }
      function ok() { close(readAll()); }
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); close(null); }
        else if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') { e.preventDefault(); ok(); }
      }

      mask.addEventListener('click', function (e) {
        if (e.target === mask) { close(null); return; }
        var b = e.target.closest ? e.target.closest('[data-a]') : null;
        if (!b) return;
        if (b.getAttribute('data-a') === 'ok') ok(); else close(null);
      });
      document.addEventListener('keydown', onKey);

      (opt.fields || []).forEach(function (f) {
        if (!f.onChange) return;
        var el = mask.querySelector('[data-f="' + f.name + '"]');
        if (el) el.addEventListener('change', function () {
          f.onChange(val(f.name), { get: val, setOptions: setOptions });
        });
      });

      var first = mask.querySelector('input, select');
      if (first) { first.focus(); if (first.select) first.select(); }
    });
  }

  /* ================= 刷题模块 ================= */
  function renderProblems() {
    var wrap = $('#prob-list');
    if (!wrap) return;

    if (!PROBLEMS.length) {
      wrap.innerHTML = '<div class="empty">题库还没有题目。</div>';
      if ($('#list-meta')) $('#list-meta').hidden = true;
      return;
    }

    /* ---------- 章节 / 小节 ----------
       章节 = chapters 表 ∪ 题目里出现过的「学段|科目」；小节只在选中章节后出现。
       12 号 SQL 没跑时 TAX_OK=false：章节照旧从题目推，小节功能给出提示。 */
    var CHAPTERS = window.CHAPTERS || (window.CHAPTERS = []);
    var SECTIONS = window.SECTIONS || (window.SECTIONS = []);
    var TAX_OK = !!window.DADI_TAXONOMY_OK;
    var isAdmin = false;

    function ckey(level, name) { return (level || 'college') + '|' + (name || ''); }

    function findChapter(key) {
      for (var i = 0; i < CHAPTERS.length; i++) {
        if (ckey(CHAPTERS[i].level, CHAPTERS[i].name) === key) return CHAPTERS[i];
      }
      return null;
    }

    function chapterList() {
      var seen = {}, out = [];
      CHAPTERS.forEach(function (c) {
        var k = ckey(c.level, c.name);
        if (seen[k]) return;
        seen[k] = 1;
        out.push({ key: k, level: c.level || 'college', name: c.name, id: c.id || '', sort: Number(c.sort) || 0 });
      });
      PROBLEMS.forEach(function (p) {
        var k = ckey(p.level, p.subject);
        if (seen[k]) return;
        seen[k] = 1;
        out.push({ key: k, level: p.level || 'college', name: p.subject || '未分类', id: '', sort: null });
      });
      var order = { junior: 0, senior: 1, college: 2 };
      out.sort(function (a, b) {
        var d = (order[a.level] == null ? 9 : order[a.level]) - (order[b.level] == null ? 9 : order[b.level]);
        if (d) return d;
        /* 表里的章节按 sort 排（大帝能往后加，新的自然排在后面），
           从题目里推出来的（还没落库）排在同类后面 */
        var sa = a.sort == null ? Infinity : a.sort;
        var sb = b.sort == null ? Infinity : b.sort;
        if (sa !== sb) return sa < sb ? -1 : 1;
        return String(a.name).localeCompare(String(b.name), 'zh');
      });
      return out;
    }

    function sectionsOf(key) {
      var ch = findChapter(key);
      if (!ch || !ch.id) return [];
      return SECTIONS.filter(function (s) { return s.chapter_id === ch.id; })
        .sort(function (a, b) {
          return ((Number(a.sort) || 0) - (Number(b.sort) || 0)) ||
            String(a.name).localeCompare(String(b.name), 'zh');
        });
    }

    function sectionName(id) {
      for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === id) return SECTIONS[i].name;
      return '';
    }

    function countByChapter(key) {
      var n = 0;
      PROBLEMS.forEach(function (p) { if (ckey(p.level, p.subject) === key) n++; });
      return n;
    }
    function countBySection(key, sec) {
      var n = 0;
      PROBLEMS.forEach(function (p) {
        if (ckey(p.level, p.subject) !== key) return;
        if (sec === '__none' ? !p.section : p.section === sec) n++;
      });
      return n;
    }

    SECTION_NAMES = {};
    SECTIONS.forEach(function (s) { SECTION_NAMES[s.id] = s.name; });

    SOL_TXT = {};
    wrap.innerHTML = PROBLEMS.map(probCard).join('');
    $$('.prob', wrap).forEach(function (card, i) {
      card.setAttribute('data-key', (PROBLEMS[i].level || 'college') + '|' + (PROBLEMS[i].subject || ''));
      /* data-idx 记住"默认顺序"里的位置：排序取消后要靠它还原 */
      card.setAttribute('data-idx', i);
    });
    /* 留言区：滚到眼前才去拉。以前是一上来就给 381 道题各发一条查询、
       各建一个输入框，打开妙题要等几百个请求排完队——题一多就卡在这儿。 */
    lazyMountComments(wrap);

    var PAGE_SIZE = 10;
    var state = { key: '', q: '', page: 1, sort: '', sec: '' };
    /* 批量管理：bulkOn 是开关，picked 按题目 id 记下勾中的题（翻页也留着，
       这样「本页全选 → 翻页 → 再全选」能攒成一批一起搬） */
    var bulkOn = false;
    var picked = {};
    var countEl = $('#count');
    var matched = [];

    /* ---------- 排序 ----------
       直接改 DOM 顺序（而不是只排数组）：分页是按 matched 的先后切片、
       再用 display 控制显隐的，把卡片在 DOM 里重排，翻页与筛选就自然跟着走。 */
    function allCards() { return $$('.prob', wrap); }

    function reorder(mode) {
      var list = allCards();
      if (!list.length) return;
      var idx = function (c) { return Number(c.getAttribute('data-idx')) || 0; };
      if (mode === 'diff-asc' || mode === 'diff-desc') {
        var dir = mode === 'diff-asc' ? 1 : -1;
        list.sort(function (a, b) {
          var da = Number(a.getAttribute('data-diff')) || 3;
          var db = Number(b.getAttribute('data-diff')) || 3;
          if (da !== db) return (da - db) * dir;
          return idx(a) - idx(b);          /* 同难度保持默认先后，结果可预期 */
        });
      } else if (mode === 'shuffle') {
        for (var i = list.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = list[i]; list[i] = list[j]; list[j] = t;
        }
      } else {
        list.sort(function (a, b) { return idx(a) - idx(b); });
      }
      var frag = document.createDocumentFragment();
      list.forEach(function (c) { frag.appendChild(c); });
      wrap.appendChild(frag);
    }

    function scrollListTop() {
      var top = wrap.getBoundingClientRect().top + window.pageYOffset - 100;
      window.scrollTo({ top: top, behavior: 'smooth' });
    }

    /* 改完难度后，如果正按难度排序，就把这张卡挪到新位置并留在视野里 */
    function reposition(card) {
      if (state.sort !== 'diff-asc' && state.sort !== 'diff-desc') return;
      reorder(state.sort);
      apply(true);
      var i = matched.indexOf(card);
      if (i < 0) return;
      state.page = Math.floor(i / PAGE_SIZE) + 1;
      apply(false);
      setTimeout(function () { card.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
    }

    /* ---------- 大帝：点圆点直接改难度 + 章节 / 小节 / 贬谪 ---------- */
    var canEditDiff = false;

    function todayStr() {
      var d = new Date();
      var p = function (n) { return n < 10 ? '0' + n : '' + n; };
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    }

    function diffTip(n) { return '点圆点改难度（当前 ' + n + ' / 5）'; }

    function db() {
      try { return (window.DADI && DADI.db) ? DADI.db() : null; } catch (e) { return null; }
    }
    function errMsg(r) {
      return (r && r.error && (r.error.message || r.error.details)) || '未知原因';
    }
    function newId(prefix) {
      return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    }
    function nextSort(arr) {
      var m = 0;
      arr.forEach(function (x) { m = Math.max(m, Number(x.sort) || 0); });
      return m + 10;
    }
    function chapterOptions() {
      return chapterList().map(function (c) {
        return { value: c.key, label: ((LEVELS[c.level] && LEVELS[c.level].name) || '其他') + ' · ' + c.name };
      });
    }
    function sectionOptions(key) {
      var out = [{ value: '', label: '未分小节' }];
      sectionsOf(key).forEach(function (s) { out.push({ value: s.id, label: s.name }); });
      return out;
    }

    function enableDiffEdit(me) {
      if (canEditDiff || !me || me.role !== 'admin') return;
      canEditDiff = true;
      isAdmin = true;
      document.body.classList.add('dadi-admin');
      allCards().forEach(function (card) {
        var pill = $('.prob-diff', card);
        if (!pill) return;
        var n = Number(card.getAttribute('data-diff')) || 3;
        pill.classList.add('is-edit');
        pill.setAttribute('role', 'slider');
        pill.setAttribute('tabindex', '0');
        pill.setAttribute('aria-valuemin', '1');
        pill.setAttribute('aria-valuemax', '5');
        pill.setAttribute('aria-valuenow', String(n));
        pill.setAttribute('title', diffTip(n));
        pill.setAttribute('aria-label', diffTip(n));
      });
      var tip = $('#diff-tip');
      var off = '';
      try { off = localStorage.getItem('dadi.diffTipOff') || ''; } catch (e) {}
      if (tip && !off) tip.hidden = false;
      /* 批量管理是写库动作，入口只给大帝 */
      var bulkBtn = $('#bulk-toggle');
      if (bulkBtn) bulkBtn.hidden = false;
      /* 身份确认后两行 chip 要重画：＋新章节 / ＋新小节 只给大帝看 */
      renderChips();
      renderSecChips();
    }

    function paintDiff(pill, n) {
      $$('i', pill).forEach(function (dot, i) { dot.classList.toggle('on', i < n); });
      pill.setAttribute('data-diff', n);
      pill.setAttribute('title', canEditDiff ? diffTip(n) : '难度 ' + n + ' / 5');
      pill.setAttribute('aria-label', canEditDiff ? diffTip(n) : '难度 ' + n + ' / 5');
      if (canEditDiff) pill.setAttribute('aria-valuenow', String(n));
      pill.classList.remove('is-flash');
      void pill.offsetWidth;               /* 强制重排，连续改也能重新播一下高亮 */
      pill.classList.add('is-flash');
    }

    function saveDiff(card, pill, n) {
      if (!card || !pill) return;
      n = Math.max(1, Math.min(5, Number(n) || 3));
      var id = card.id;
      var old = Number(card.getAttribute('data-diff')) || 3;
      if (n === old) { paintDiff(pill, n); return; }
      if (pill.classList.contains('is-busy')) return;
      var db = null;
      try { db = (window.DADI && DADI.db) ? DADI.db() : null; } catch (e) {}
      if (!db) { toast('没连上数据库，难度没有保存'); return; }
      pill.classList.add('is-busy');
      Promise.resolve(db.from('problems').update({ difficulty: n, updated: todayStr() }).eq('id', id))
        .then(function (r) {
          pill.classList.remove('is-busy');
          if (r && r.error) { toast('难度没保存成功：' + (r.error.message || '未知原因')); return; }
          paintDiff(pill, n);
          card.setAttribute('data-diff', n);
          /* 内存里的数组也同步一份（首页「最新修订」等复用它）；
             problems.js 用的是 const，不在 window 上，直接按变量名取 */
          try {
            if (typeof PROBLEMS !== 'undefined' && PROBLEMS) {
              PROBLEMS.forEach(function (p) { if (p.id === id) p.difficulty = n; });
            }
          } catch (e) {}
          toast(id + ' 的难度已改为 ' + n + ' / 5', 'ok');
          reposition(card);
        })
        .catch(function (err) {
          pill.classList.remove('is-busy');
          toast('难度没保存成功：' + ((err && err.message) || '网络异常'));
        });
    }

    /* 拿当前身份：problems.html 的启动脚本会先查一次，查到就挂到 window.__DADI_ME */
    function whenMe(cb) {
      if (window.__DADI_ME) { cb(window.__DADI_ME); return; }
      var done = false;
      var fire = function (me) { if (done) return; done = true; cb(me); };
      document.addEventListener('dadi:me', function (e) { fire(e.detail); });
      setTimeout(function () {
        if (done) return;
        if (window.__DADI_ME) return fire(window.__DADI_ME);
        if (window.DADI && DADI.whoami) DADI.whoami().then(fire, function () { fire(null); });
      }, 900);
    }
    whenMe(enableDiffEdit);

    function apply(reset) {
      if (reset) state.page = 1;
      matched = [];
      $$('.prob', wrap).forEach(function (card) {
        var okG = !state.key || card.getAttribute('data-key') === state.key;
        var okQ = !state.q || (card.getAttribute('data-search') || '').indexOf(state.q) > -1;
        var sec = card.getAttribute('data-sec') || '';
        var okS = !state.sec || (state.sec === '__none' ? !sec : sec === state.sec);
        if (okG && okQ && okS) matched.push(card); else card.style.display = 'none';
      });
      var pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
      if (state.page > pages) state.page = pages;
      var start = (state.page - 1) * PAGE_SIZE;
      matched.forEach(function (card, i) {
        var on = i >= start && i < start + PAGE_SIZE;
        card.style.display = on ? '' : 'none';
        /* 这一页里还没排过公式的，现在补排。屏外的先不排：
           381 张卡一次排完要 1.1 秒，翻到哪页排哪页就只花几十毫秒。 */
        if (on && window.renderMathInElement && card.classList.contains('no-math')) {
          card.classList.remove('no-math');
          typeset(card);
        }
      });
      if (countEl) countEl.textContent = matched.length;
      var empty = $('#empty-hint');
      if (empty) empty.hidden = matched.length !== 0;
      paintPager($('#prob-pager'), matched.length, state.page, PAGE_SIZE, function (p) {
        state.page = p;
        apply(false);
        var top = wrap.getBoundingClientRect().top + window.pageYOffset - 90;
        window.scrollTo({ top: top, behavior: 'smooth' });
      });
    }

    /* ---------- 两行 chip：第一行章节，第二行小节 ---------- */
    function chapterLabel(c) {
      return ((LEVELS[c.level] && LEVELS[c.level].name) || '其他') + ' · ' + c.name;
    }

    function renderChips() {
      var box = $('#chips');
      if (!box) return;
      var html = '<button class="chip' + (state.key ? '' : ' is-active') + '" type="button" data-key="">全部 <em>' +
        PROBLEMS.length + '</em></button>';
      html += chapterList().map(function (c) {
        return '<button class="chip' + (state.key === c.key ? ' is-active' : '') + '" type="button"' +
          ' data-key="' + esc(c.key) + '">' + esc(chapterLabel(c)) +
          ' <em>' + countByChapter(c.key) + '</em></button>';
      }).join('');
      if (isAdmin) {
        html += '<span class="chip-tools">';
        /* 改名 / 删除只管「选中的那一章」，所以没选章节时不出现 */
        if (state.key) {
          html += '<button class="chip-op" type="button" data-op="rename-chapter" title="给当前章节改名">改名</button>' +
            '<button class="chip-op is-del" type="button" data-op="del-chapter" title="删除当前章节">删除</button>';
        }
        html += '<button class="chip-add" type="button" data-new="chapter" title="新开一个章节">＋ 新章节</button>';
        html += '</span>';
      }
      box.innerHTML = html;
    }

    function renderSecChips() {
      var box = $('#chips-sec');
      if (!box) return;
      if (!state.key) { box.hidden = true; box.innerHTML = ''; return; }
      var secs = sectionsOf(state.key);
      var noneN = countBySection(state.key, '__none');
      var html = '<button class="chip' + (state.sec ? '' : ' is-active') + '" type="button" data-sec="">' +
        '全部小节 <em>' + countByChapter(state.key) + '</em></button>';
      if (noneN || state.sec === '__none') {
        html += '<button class="chip' + (state.sec === '__none' ? ' is-active' : '') +
          '" type="button" data-sec="__none">未分小节 <em>' + noneN + '</em></button>';
      }
      html += secs.map(function (s) {
        return '<button class="chip' + (state.sec === s.id ? ' is-active' : '') + '" type="button"' +
          ' data-sec="' + esc(s.id) + '">' + esc(s.name) + ' <em>' + countBySection(state.key, s.id) + '</em></button>';
      }).join('');
      if (isAdmin) {
        html += '<span class="chip-tools">';
        if (state.sec && state.sec !== '__none') {
          html += '<button class="chip-op" type="button" data-op="rename-section" title="给当前小节改名">改名</button>' +
            '<button class="chip-op is-del" type="button" data-op="del-section" title="删除当前小节">删除</button>';
        }
        html += '<button class="chip-add" type="button" data-new="section"' +
          ' title="在这个章节下新开一个小节">＋ 新小节</button>';
        html += '</span>';
      }
      box.innerHTML = html;
      box.hidden = false;
    }

    /* 12 号 SQL 没跑之前，建章节 / 建小节 / 贬谪都落不了库，先说清楚 */
    function needTax() {
      if (TAX_OK) return true;
      toast('先在 Supabase 执行 outputs/12_章节与小节.sql，章节功能才会生效');
      return false;
    }
    function levelOptions() {
      return ['junior', 'senior', 'college'].map(function (k) {
        return { value: k, label: (LEVELS[k] && LEVELS[k].name) || k };
      });
    }

    /* 题目里冒出来的章节（chapters 表里还没有行）要在挂小节之前先补一行 */
    function ensureChapterRow(key) {
      var ch = findChapter(key);
      if (ch && ch.id) return Promise.resolve(ch);
      var conn = db();
      if (!conn) return Promise.resolve(null);
      var parts = String(key).split('|');
      var row = {
        id: newId('CH-'),
        level: parts[0] || 'college',
        name: parts.slice(1).join('|'),
        sort: nextSort(CHAPTERS)
      };
      return Promise.resolve(conn.from('chapters').insert(row)).then(function (r) {
        if (r && r.error) return null;
        CHAPTERS.push(row);
        return row;
      });
    }

    function createChapter() {
      if (!isAdmin || !needTax()) return;
      var conn = db();
      if (!conn) { toast('没连上数据库，章节建不了'); return; }
      openDialog({
        title: '新开一个章节',
        hint: '章节 = 一个大科目，比如「大学 · 数学分析」。建好后可以往里加小节，也可以把题目贬谪进去。',
        okText: '建章节',
        fields: [
          { name: 'level', label: '学段', type: 'select', options: levelOptions(), value: 'college' },
          { name: 'name', label: '章节名', placeholder: '数学分析', value: '' }
        ]
      }).then(function (v) {
        if (!v) return;
        var name = String(v.name || '').replace(/\s+/g, ' ').trim();
        if (!name) { toast('章节名不能空着'); return; }
        var key = ckey(v.level, name);
        if (findChapter(key)) { toast('「' + name + '」已经在这个学段里了'); return; }
        var row = { id: newId('CH-'), level: v.level, name: name, sort: nextSort(CHAPTERS) };
        Promise.resolve(conn.from('chapters').insert(row)).then(function (r) {
          if (r && r.error) { toast('章节没建成：' + errMsg(r)); return; }
          CHAPTERS.push(row);
          state.key = key;
          state.sec = '';
          renderChips();
          renderSecChips();
          apply(true);
          scrollListTop();
          toast('新开章节「' + chapterLabel(row) + '」', 'ok');
        }).catch(function (err) {
          toast('章节没建成：' + ((err && err.message) || '网络异常'));
        });
      });
    }

    function createSection(key) {
      if (!isAdmin || !needTax()) return;
      var conn = db();
      if (!conn) { toast('没连上数据库，小节建不了'); return; }
      var chKey = key || state.key;
      if (!chKey) { toast('先选一个章节'); return; }
      var chName = String(chKey).split('|').slice(1).join('|') || '这个章节';
      openDialog({
        title: '在「' + chName + '」下新开小节',
        hint: '小节是章节里的一块内容，比如「大学 · 数学分析」下的「求定积分」。',
        okText: '建小节',
        fields: [{ name: 'name', label: '小节名', placeholder: '求定积分', value: '' }]
      }).then(function (v) {
        if (!v) return;
        var name = String(v.name || '').replace(/\s+/g, ' ').trim();
        if (!name) { toast('小节名不能空着'); return; }
        ensureChapterRow(chKey).then(function (ch) {
          if (!ch) { toast('这个章节还没落库，先执行 outputs/12_章节与小节.sql'); return; }
          var dup = SECTIONS.some(function (s) { return s.chapter_id === ch.id && s.name === name; });
          if (dup) { toast('「' + chName + '」下已经有这个小数了'); return; }
          var row = { id: newId('SE-'), chapter_id: ch.id, name: name, sort: nextSort(sectionsOf(chKey)) };
          return Promise.resolve(conn.from('sections').insert(row)).then(function (r) {
            if (r && r.error) { toast('小节没建成：' + errMsg(r)); return; }
            SECTIONS.push(row);
            SECTION_NAMES[row.id] = name;
            state.sec = row.id;
            renderChips();
            renderSecChips();
            apply(true);
            toast('新开小节「' + name + '」', 'ok');
          });
        }).catch(function (err) {
          toast('小节没建成：' + ((err && err.message) || '网络异常'));
        });
      });
    }

    /* 卡片上的小节标签：贬谪 / 批量贬谪 之后都要重画这一段，抽出来共用 */
    function paintSecTag(card, sec) {
      var nm = sec ? (SECTION_NAMES[sec] || sectionName(sec)) : '';
      var tag = $('[data-sec-tag]', card);
      if (!tag) return nm;
      tag.textContent = nm;
      tag.hidden = !nm;
      if (nm) tag.setAttribute('title', '小节：' + nm); else tag.removeAttribute('title');
      var box = tag.parentNode;
      if (box && box.classList) {
        box.classList.toggle('is-empty', !nm && !$$('.tag[data-tag]', box).length);
      }
      return nm;
    }

    function demote(card) {
      /* 贬谪：改了 problems 的 level / subject / section 三个字段，卡片和内存一起搬 */
      if (!isAdmin || !card || !needTax()) return;
      var conn = db();
      if (!conn) { toast('没连上数据库，贬谪没法执行'); return; }
      var id = card.id;
      var fromKey = card.getAttribute('data-key') || '';
      var fromSec = card.getAttribute('data-sec') || '';
      var opts = chapterOptions();
      if (!opts.length) { toast('还没有可以贬去的章节'); return; }
      openDialog({
        title: '贬谪 ' + id,
        hint: '选好目标章节和小节，这道题就搬过去了，原处不再保留。',
        okText: '贬谪过去',
        danger: true,
        fields: [
          { name: 'chapter', label: '目标章节', type: 'select', options: opts, value: fromKey,
            onChange: function (v, api) { api.setOptions('section', sectionOptions(v), ''); } },
          { name: 'section', label: '目标小节', type: 'select', options: sectionOptions(fromKey), value: fromSec }
        ]
      }).then(function (v) {
        if (!v) return;
        var key = v.chapter || fromKey;
        var sec = v.section || '';
        if (key === fromKey && sec === fromSec) { toast('它就住在这儿，不用贬'); return; }
        var parts = String(key).split('|');
        var level = parts[0] || 'college';
        var subject = parts.slice(1).join('|');
        Promise.resolve(conn.from('problems').update({
          level: level, subject: subject, section: sec || null, updated: todayStr()
        }).eq('id', id)).then(function (r) {
          if (r && r.error) { toast('贬谪没成：' + errMsg(r)); return; }
          card.setAttribute('data-key', key);
          card.setAttribute('data-sec', sec);
          var nm = paintSecTag(card, sec);
          try {
            if (typeof PROBLEMS !== 'undefined' && PROBLEMS) {
              PROBLEMS.forEach(function (p) {
                if (p.id === id) { p.level = level; p.subject = subject; p.section = sec; }
              });
            }
          } catch (e) {}
          renderChips();
          renderSecChips();
          /* 不重置页码：贬谪往往是连着贬好几题，跳回第一页会把人赶走 */
          apply(false);
          toast('已把 ' + id + ' 贬到 ' + chapterLabel({ level: level, name: subject }) +
            (nm ? ' / ' + nm : ''), 'ok');
        }).catch(function (err) {
          toast('贬谪没成：' + ((err && err.message) || '网络异常'));
        });
      });
    }

    /* ---------- 批量管理：选中一批题，一起贬到别处 ---------- */
    function pickCount() {
      var n = 0;
      for (var k in picked) if (picked[k]) n++;
      return n;
    }

    /* 本页（当前筛选结果的这一页）能看见的卡片 */
    function pageCards() {
      return matched.filter(function (c) { return c.style.display !== 'none'; });
    }
    function pageAllOn() {
      var list = pageCards();
      if (!list.length) return false;
      for (var i = 0; i < list.length; i++) if (!picked[list[i].id]) return false;
      return true;
    }

    function paintBulk() {
      var n = pickCount();
      var cnt = $('#bulk-count');
      if (cnt) {
        cnt.innerHTML = n ? '已选 <b>' + n + '</b> 题' : '点题目卡片即可选中';
        cnt.classList.toggle('is-empty', !n);
      }
      var go = $('#bulk-demote');
      if (go) {
        go.disabled = !n;
        go.textContent = n ? '贬谪到…（' + n + '）' : '贬谪到…';
      }
      var pageBtn = $('#bulk-page');
      if (pageBtn) pageBtn.textContent = pageAllOn() ? '取消本页' : '全选本页';
    }

    function setPicked(card, on) {
      if (!card) return;
      if (on) picked[card.id] = 1; else delete picked[card.id];
      card.classList.toggle('is-picked', !!on);
      var box = $('.pick', card);
      if (box) box.setAttribute('aria-pressed', on ? 'true' : 'false');
      paintBulk();
    }

    function clearPicked() {
      picked = {};
      allCards().forEach(function (c) {
        c.classList.remove('is-picked');
        var box = $('.pick', c);
        if (box) box.setAttribute('aria-pressed', 'false');
      });
      paintBulk();
    }

    function setBulk(on) {
      var want = !!on && isAdmin;
      if (want === bulkOn) return;
      bulkOn = want;
      document.body.classList.toggle('bulk-mode', bulkOn);
      var bar = $('#bulk-bar');
      if (bar) bar.hidden = !bulkOn;
      var btn = $('#bulk-toggle');
      if (btn) btn.setAttribute('aria-pressed', bulkOn ? 'true' : 'false');
      if (!bulkOn) clearPicked();
      else {
        clearPicked();
        toast('批量管理：点卡片选中题目');
      }
    }

    /* 批量贬谪：一条 update ... in(id) 搬完全部，失败就整批不动 */
    function bulkDemote() {
      if (!isAdmin || !bulkOn || !needTax()) return;
      var ids = Object.keys(picked);
      if (!ids.length) { toast('先点题目卡片选几道题'); return; }
      var conn = db();
      if (!conn) { toast('没连上数据库，贬谪没法执行'); return; }
      var opts = chapterOptions();
      if (!opts.length) { toast('还没有可以贬去的章节'); return; }

      var cards = [];
      ids.forEach(function (id) {
        var c = document.getElementById(id);
        if (c && c.classList.contains('prob')) cards.push(c);
      });
      var baseCard = cards[0] || null;
      var defKey = state.key || (baseCard ? (baseCard.getAttribute('data-key') || '') : '') || opts[0].value;
      var defSec = (state.sec && state.sec !== '__none') ? state.sec : '';
      var head = ids.slice(0, 3).join('、') + (ids.length > 3 ? ' 等 ' + ids.length + ' 道' : '');

      openDialog({
        title: '批量贬谪 ' + ids.length + ' 道题',
        hint: '选好目标章节和小节，' + head + '会一起搬过去，原处不再保留。',
        okText: '一起贬过去',
        danger: true,
        fields: [
          { name: 'chapter', label: '目标章节', type: 'select', options: opts, value: defKey,
            onChange: function (v, api) { api.setOptions('section', sectionOptions(v), ''); } },
          { name: 'section', label: '目标小节', type: 'select', options: sectionOptions(defKey), value: defSec }
        ]
      }).then(function (v) {
        if (!v) return;
        var key = v.chapter || defKey;
        var sec = v.section || '';
        var parts = String(key).split('|');
        var level = parts[0] || 'college';
        var subject = parts.slice(1).join('|');

        var stay = 0;
        cards.forEach(function (c) {
          if ((c.getAttribute('data-key') || '') === key && (c.getAttribute('data-sec') || '') === sec) stay++;
        });
        if (cards.length && stay === cards.length) { toast('这些题就住在这儿，不用贬'); return; }

        var q = conn.from('problems').update({
          level: level, subject: subject, section: sec || null, updated: todayStr()
        }).in('id', ids);
        /* 回读实际改到的行，好按真实条数报数（旧版 SDK 没有 select 就直接发） */
        if (q && typeof q.select === 'function') q = q.select('id');

        Promise.resolve(q).then(function (r) {
          if (r && r.error) { toast('批量贬谪没成：' + errMsg(r)); return; }
          var rows = (r && r.data) || [];
          var n = rows.length || ids.length;

          var seen = {};
          ids.forEach(function (id) { seen[id] = 1; });
          cards.forEach(function (card) {
            card.setAttribute('data-key', key);
            card.setAttribute('data-sec', sec);
            paintSecTag(card, sec);
          });
          try {
            if (typeof PROBLEMS !== 'undefined' && PROBLEMS) {
              PROBLEMS.forEach(function (p) {
                if (seen[p.id]) { p.level = level; p.subject = subject; p.section = sec; }
              });
            }
          } catch (e) {}

          clearPicked();
          renderChips();
          renderSecChips();
          /* 和单题贬谪一样不跳页：站在这儿继续挑下一批 */
          apply(false);
          var nm = sec ? (SECTION_NAMES[sec] || sectionName(sec)) : '';
          toast('已把 ' + n + ' 道题贬到 ' + chapterLabel({ level: level, name: subject }) +
            (nm ? ' / ' + nm : ''), 'ok');
        }).catch(function (err) {
          toast('批量贬谪没成：' + ((err && err.message) || '网络异常'));
        });
      });
    }


    /* ---------- 章节 / 小节：改名、删除 ---------- */
    function chapterOf(key) {
      var list = chapterList();
      for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
      return null;
    }
    function sectionOf(id) {
      for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === id) return SECTIONS[i];
      return null;
    }

    /* 改名 = chapters 改一行 + 这一章的题全部换 subject（不然会裂成两个章节） */
    function renameChapter() {
      if (!isAdmin || !state.key) return;
      var ch = chapterOf(state.key);
      if (!ch) return;
      var oldName = ch.name, level = ch.level, oldKey = state.key, n = countByChapter(oldKey);
      openDialog({
        title: '给章节「' + oldName + '」改名',
        hint: n ? ('这一章的 ' + n + ' 道题会一起换到新名字下面。')
                : '这一章现在没有题目，改完名字随时可以往里贬题。',
        okText: '保存新名字',
        fields: [{ name: 'name', label: '章节名', value: oldName, placeholder: '数学分析' }]
      }).then(function (v) {
        if (!v) return;
        var name = String(v.name || '').replace(/\s+/g, ' ').trim();
        if (!name) { toast('章节名不能空着'); return; }
        if (name === oldName) { toast('名字没有变'); return; }
        var newKey = ckey(level, name);
        if (chapterOf(newKey)) { toast('这个学段里已经有「' + name + '」了'); return; }
        var conn = db();
        if (!conn) { toast('没连上数据库，名字没保存'); return; }
        var jobs = [];
        if (ch.id) jobs.push(conn.from('chapters').update({ name: name }).eq('id', ch.id));
        jobs.push(conn.from('problems').update({ subject: name, updated: todayStr() })
          .eq('level', level).eq('subject', oldName));
        Promise.all(jobs).then(function (rs) {
          var bad = null;
          rs.forEach(function (r) { if (r && r.error && !bad) bad = r; });
          if (bad) { toast('改名没成：' + errMsg(bad)); return; }
          if (ch.id) CHAPTERS.forEach(function (c) { if (c.id === ch.id) c.name = name; });
          try {
            if (typeof PROBLEMS !== 'undefined' && PROBLEMS) {
              PROBLEMS.forEach(function (p) {
                if ((p.level || 'college') === level && (p.subject || '') === oldName) p.subject = name;
              });
            }
          } catch (e) {}
          $$('.prob', wrap).forEach(function (card) {
            if (card.getAttribute('data-key') === oldKey) card.setAttribute('data-key', newKey);
          });
          state.key = newKey;
          renderChips();
          renderSecChips();
          apply(false);          /* 改名不改变归属，页码留在原处 */
          toast('章节已改名为「' + chapterLabel({ level: level, name: name }) + '」', 'ok');
        }).catch(function (err) {
          toast('改名没成：' + ((err && err.message) || '网络异常'));
        });
      });
    }

    /* 删除章节：有题就不许删（题没有「无章节」这个状态，删了会以题目推出来的名义长回来） */
    function deleteChapter() {
      if (!isAdmin || !state.key) return;
      var ch = chapterOf(state.key);
      if (!ch) return;
      var n = countByChapter(state.key);
      if (n) {
        toast('「' + ch.name + '」里还有 ' + n + ' 道题，先用「贬谪」把它们搬走再删');
        return;
      }
      if (!ch.id) { toast('这一章是从题目里推出来的，库里没有对应行，删不掉'); return; }
      var secN = sectionsOf(state.key).length;
      openDialog({
        title: '删除章节「' + ch.name + '」',
        hint: '章节本身' + (secN ? '和它下面的 ' + secN + ' 个小节都会删掉' : '会被删掉') +
          '。这一章现在没有题目，所以不会动到任何一道题；删错了要重新建。',
        okText: '确定删除',
        danger: true
      }).then(function (v) {
        if (!v) return;
        var conn = db();
        if (!conn) { toast('没连上数据库，删不掉'); return; }
        Promise.resolve(conn.from('chapters').delete().eq('id', ch.id)).then(function (r) {
          if (r && r.error) { toast('删除没成：' + errMsg(r)); return; }
          for (var i = CHAPTERS.length - 1; i >= 0; i--) {
            if (CHAPTERS[i].id === ch.id) CHAPTERS.splice(i, 1);
          }
          for (i = SECTIONS.length - 1; i >= 0; i--) {
            if (SECTIONS[i].chapter_id === ch.id) {
              delete SECTION_NAMES[SECTIONS[i].id];
              SECTIONS.splice(i, 1);
            }
          }
          state.key = '';
          state.sec = '';
          renderChips();
          renderSecChips();
          apply(true);
          toast('已删除章节「' + ch.name + '」', 'ok');
        }).catch(function (err) {
          toast('删除没成：' + ((err && err.message) || '网络异常'));
        });
      });
    }

    function renameSection() {
      if (!isAdmin || !state.sec || state.sec === '__none') return;
      var sec = sectionOf(state.sec);
      if (!sec) return;
      var oldName = sec.name, chapKey = state.key, n = countBySection(chapKey, sec.id);
      openDialog({
        title: '给小节「' + oldName + '」改名',
        hint: n ? ('这一节的 ' + n + ' 道题会跟着换到新名字下面。') : '这一节现在没有题目。',
        okText: '保存新名字',
        fields: [{ name: 'name', label: '小节名', value: oldName, placeholder: '求定积分' }]
      }).then(function (v) {
        if (!v) return;
        var name = String(v.name || '').replace(/\s+/g, ' ').trim();
        if (!name) { toast('小节名不能空着'); return; }
        if (name === oldName) { toast('名字没有变'); return; }
        if (SECTIONS.some(function (s) { return s.chapter_id === sec.chapter_id && s.name === name; })) {
          toast('这一章下已经有「' + name + '」了');
          return;
        }
        var conn = db();
        if (!conn) { toast('没连上数据库，名字没保存'); return; }
        Promise.resolve(conn.from('sections').update({ name: name }).eq('id', sec.id)).then(function (r) {
          if (r && r.error) { toast('改名没成：' + errMsg(r)); return; }
          sec.name = name;
          SECTION_NAMES[sec.id] = name;
          $$('.prob', wrap).forEach(function (card) {
            if (card.getAttribute('data-sec') !== sec.id) return;
            var tag = $('[data-sec-tag]', card);
            if (!tag) return;
            tag.textContent = name;
            tag.setAttribute('title', '小节：' + name);
          });
          renderChips();
          renderSecChips();
          apply(false);          /* 改名不改变归属，页码留在原处 */
          toast('小节已改名为「' + name + '」', 'ok');
        }).catch(function (err) {
          toast('改名没成：' + ((err && err.message) || '网络异常'));
        });
      });
    }

    /* 删除小节：里面的题回到「未分小节」，题目本身不动 */
    function deleteSection() {
      if (!isAdmin || !state.sec || state.sec === '__none') return;
      var sec = sectionOf(state.sec);
      if (!sec) return;
      var n = countBySection(state.key, sec.id);
      openDialog({
        title: '删除小节「' + sec.name + '」',
        hint: n ? ('里面的 ' + n + ' 道题会回到「未分小节」，题目本身一道都不会删。')
                : '这一节现在没有题目，直接删掉。',
        okText: '确定删除',
        danger: true
      }).then(function (v) {
        if (!v) return;
        var conn = db();
        if (!conn) { toast('没连上数据库，删不掉'); return; }
        var step = Promise.resolve({ error: null });
        if (n) {
          step = Promise.resolve(conn.from('problems').update({ section: null, updated: todayStr() })
            .eq('section', sec.id));
        }
        step.then(function (r0) {
          if (r0 && r0.error) { toast('把题挪回未分小节时出错：' + errMsg(r0)); return; }
          return Promise.resolve(conn.from('sections').delete().eq('id', sec.id)).then(function (r) {
            if (r && r.error) { toast('删除没成：' + errMsg(r)); return; }
            for (var i = SECTIONS.length - 1; i >= 0; i--) {
              if (SECTIONS[i].id === sec.id) SECTIONS.splice(i, 1);
            }
            delete SECTION_NAMES[sec.id];
            try {
              if (typeof PROBLEMS !== 'undefined' && PROBLEMS) {
                PROBLEMS.forEach(function (p) { if (p.section === sec.id) p.section = ''; });
              }
            } catch (e) {}
            $$('.prob', wrap).forEach(function (card) {
              if (card.getAttribute('data-sec') !== sec.id) return;
              card.setAttribute('data-sec', '');
              var tag = $('[data-sec-tag]', card);
              if (!tag) return;
              tag.textContent = '';
              tag.hidden = true;
              tag.removeAttribute('title');
              var box = tag.parentNode;
              if (box && box.classList) {
                box.classList.toggle('is-empty', !$$('.tag[data-tag]', box).length);
              }
            });
            state.sec = '';
            renderChips();
            renderSecChips();
            apply(true);
            toast('已删除小节「' + sec.name + '」' + (n ? '，' + n + ' 道题回到未分小节' : ''), 'ok');
          });
        }).catch(function (err) {
          toast('删除没成：' + ((err && err.message) || '网络异常'));
        });
      });
    }

    /* 点章节 → 换章节并清空小节；点小节 → 只换小节；＋ / 改名 / 删除各自分流 */
    function chipOp(e) {
      var op = e.target.closest ? e.target.closest('[data-op]') : null;
      if (!op) return false;
      var k = op.getAttribute('data-op');
      if (k === 'rename-chapter') renameChapter();
      else if (k === 'del-chapter') deleteChapter();
      else if (k === 'rename-section') renameSection();
      else if (k === 'del-section') deleteSection();
      return true;
    }

    var chipsBox = $('#chips');
    if (chipsBox) {
      chipsBox.addEventListener('click', function (e) {
        if (chipOp(e)) return;
        var add = e.target.closest ? e.target.closest('[data-new]') : null;
        if (add) {
          if (add.getAttribute('data-new') === 'chapter') createChapter();
          else createSection(state.key);
          return;
        }
        var btn = e.target.closest('.chip');
        if (!btn) return;
        /* 换筛选就把勾选清空：免得把看不见的题也一起搬走 */
        if (bulkOn) clearPicked();
        state.key = btn.getAttribute('data-key') || '';
        state.sec = '';
        renderChips();
        renderSecChips();
        apply(true);
      });
    }
    var chipsSecBox = $('#chips-sec');
    if (chipsSecBox) {
      chipsSecBox.addEventListener('click', function (e) {
        if (chipOp(e)) return;
        var add = e.target.closest ? e.target.closest('[data-new]') : null;
        if (add) { createSection(state.key); return; }
        var btn = e.target.closest('.chip');
        if (!btn) return;
        if (bulkOn) clearPicked();
        state.sec = btn.getAttribute('data-sec') || '';
        renderSecChips();
        apply(true);
      });
    }
    renderChips();
    renderSecChips();

    var input = $('#search-input');
    if (input) {
      input.addEventListener('input', function () {
        state.q = plain(input.value);
        if (bulkOn) clearPicked();
        apply(true);
      });
    }

    /* 排序按钮：再点一次同一个按钮 = 取消排序，回到默认顺序 */
    var sortBox = $('#prob-sort');
    var sortBtns = sortBox ? $$('.sortbtn', sortBox) : [];
    function paintSort() {
      sortBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-sort') === state.sort ? 'true' : 'false');
      });
    }
    sortBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-sort');
        state.sort = (state.sort === mode && mode !== 'shuffle') ? '' : mode;
        paintSort();
        reorder(state.sort);
        apply(true);
        scrollListTop();
      });
    });

    var tipClose = $('#diff-tip-close');
    if (tipClose) {
      tipClose.addEventListener('click', function () {
        var tip = $('#diff-tip');
        if (tip) tip.hidden = true;
        try { localStorage.setItem('dadi.diffTipOff', '1'); } catch (e) {}
      });
    }

    /* 随机抽一题：只在当前筛选结果里抽，抽完自动展开并定位 */
    var randBtn = $('#random-pick');
    if (randBtn) {
      randBtn.addEventListener('click', function () {
        var pool = matched.slice();
        if (!pool.length) return;
        var pick = pool[Math.floor(Math.random() * pool.length)];
        if (pool.length > 1) {
          for (var k = 0; k < 8 && pick.classList.contains('is-open'); k++) {
            pick = pool[Math.floor(Math.random() * pool.length)];
          }
        }
        var pickIdx = matched.indexOf(pick);
        if (pickIdx >= 0) {
          state.page = Math.floor(pickIdx / PAGE_SIZE) + 1;
          apply(false);
        }
        $$('.prob', wrap).forEach(function (c) { openCard(c, false); });
        openCard(pick, true);
        if (window.history && history.replaceState) {
          history.replaceState(null, '', location.pathname + '#' + pick.id);
        }
        pick.scrollIntoView({ block: 'start' });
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

    /* 批量管理：入口开关 + 底部操作条 */
    var bulkToggle = $('#bulk-toggle');
    if (bulkToggle) {
      bulkToggle.addEventListener('click', function () { setBulk(!bulkOn); });
    }
    var bulkExit = $('#bulk-exit');
    if (bulkExit) bulkExit.addEventListener('click', function () { setBulk(false); });
    var bulkPageBtn = $('#bulk-page');
    if (bulkPageBtn) {
      bulkPageBtn.addEventListener('click', function () {
        var all = pageAllOn();
        pageCards().forEach(function (c) { setPicked(c, !all); });
      });
    }
    var bulkClear = $('#bulk-clear');
    if (bulkClear) bulkClear.addEventListener('click', clearPicked);
    var bulkGo = $('#bulk-demote');
    if (bulkGo) bulkGo.addEventListener('click', bulkDemote);

    wrap.addEventListener('click', function (e) {
      /* 批量管理：勾选框点一下切换；点卡片空白处也算勾（省得去瞄那个小方块） */
      if (bulkOn) {
        var pickedCard = e.target.closest ? e.target.closest('.prob') : null;
        var box = e.target.closest ? e.target.closest('.pick') : null;
        if (box && pickedCard) { setPicked(pickedCard, !picked[pickedCard.id]); return; }
        var quiet = e.target.closest ?
          e.target.closest('a, button, input, select, textarea, .prob-diff, .cmt') : null;
        if (pickedCard && !quiet) { setPicked(pickedCard, !picked[pickedCard.id]); return; }
      }
      /* 大帝点难度圆点：第 n 个圆点 = 难度 n */
      if (canEditDiff) {
        var pill = e.target.closest ? e.target.closest('.prob-diff') : null;
        var v = (pill && e.target.getAttribute) ? e.target.getAttribute('data-v') : null;
        if (pill && v) {
          saveDiff(pill.closest('.prob'), pill, Number(v));
          return;
        }
      }
      var dm = e.target.closest ? e.target.closest('.demote') : null;
      if (dm) {
        if (isAdmin) demote(dm.closest('.prob'));
        return;
      }
      var btn = e.target.closest('.toggle');
      if (!btn) return;
      var card = btn.closest('.prob');
      openCard(card, !card.classList.contains('is-open'));
    });

    /* 键盘也能改难度：方向键 ±1，Home / End 直接到 1 / 5 */
    wrap.addEventListener('keydown', function (e) {
      if (!canEditDiff) return;
      var pill = e.target.closest ? e.target.closest('.prob-diff') : null;
      if (!pill) return;
      var cur = Number(pill.getAttribute('data-diff')) || 3;
      var n = 0;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') n = Math.min(5, cur + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') n = Math.max(1, cur - 1);
      else if (e.key === 'Home') n = 1;
      else if (e.key === 'End') n = 5;
      if (!n) return;
      e.preventDefault();
      saveDiff(pill.closest('.prob'), pill, n);
    });

    apply(true);

    function openHash() {
      var id = decodeURIComponent(location.hash.replace('#', ''));
      if (!id) return;
      var card = document.getElementById(id);
      if (!card) return;
      if (input) input.value = '';
      state.q = '';
      state.key = '';
      state.sec = '';
      if (bulkOn) clearPicked();
      renderChips();
      renderSecChips();
      apply(true);
      var idx = matched.indexOf(card);
      if (idx >= 0) {
        state.page = Math.floor(idx / PAGE_SIZE) + 1;
        apply(false);
      }
      openCard(card, true);
      setTimeout(function () { card.scrollIntoView({ block: 'start' }); }, 60);
    }
    window.addEventListener('hashchange', openHash);
    openHash();
  }

  /* ================= 知识点模块 ================= */
  function renderNotes() {
    var wrap = $('#note-list');
    if (!wrap) return;
    var list = (typeof NOTES === 'undefined') ? [] : NOTES;

    if (!list.length) {
      wrap.innerHTML = '<div class="empty">知识点正在整理中，敬请期待。</div>';
      return;
    }

    var nc = $('#note-count');
    if (nc) nc.textContent = list.length;

    wrap.innerHTML = list.map(function (n, i) {
      var noteSearch = plain(n.no + ' ' + n.title + ' ' + (n.tags || []).join(' ') + ' ' +
        (n.summary || '') + ' ' + (n.body || '') + ' ' + (n.subject || ''));
      return '<article class="note fade-up' + (i === 0 ? ' is-open' : '') + '" id="note-' + esc(n.no) + '"' +
          ' data-search="' + esc(noteSearch) + '">' +
          '<div class="note-head">' +
            '<span class="note-no">' + esc(n.no) + '</span>' +
            '<div class="note-title-wrap">' +
              '<h3 class="note-title">' + esc(n.title) + '</h3>' +
              '<p class="note-summary">' + inline(n.summary || '') + '</p>' +
            '</div>' +
            '<button class="toggle" type="button">' +
              '<span class="toggle-text">' + (i === 0 ? '收起' : '展开') + '</span>' +
              '<span class="caret">▼</span>' +
            '</button>' +
          '</div>' +
          '<div class="note-tags">' + (n.tags || []).map(function (t) {
            return '<span class="tag">' + esc(t) + '</span>';
          }).join('') + '</div>' +
          (n.owner_name
            ? '<div class="note-by">添加者 · ' + authorHtml(n.owner_id, n.owner_name) + '</div>'
            : '') +
          '<div class="sol-wrap"><div class="sol-inner"><div class="note-body sol-body">' +
            rich(n.body) + '</div></div></div>' +
          '<div class="cmt" data-cmt-type="note" data-cmt-id="' + esc(n.no) + '"></div>' +
        '</article>';
    }).join('');

    /* 留言区：滚动到可见时自动加载 */
    if (window.COMMENTS) window.COMMENTS.mount(wrap);

    /* 层次 · 科目 两级筛选 */
    var groups = [];
    list.forEach(function (n) {
      var key = (n.level || 'college') + '|' + (n.subject || '');
      var found = null;
      for (var i = 0; i < groups.length; i++) if (groups[i].key === key) found = groups[i];
      if (!found) {
        var lv = LEVELS[n.level] || {};
        found = { key: key, label: (lv.name || '其他') + ' · ' + (n.subject || '未分类'), n: 0 };
        groups.push(found);
      }
      found.n++;
    });
    $$('.note', wrap).forEach(function (card, i) {
      card.setAttribute('data-key', (list[i].level || 'college') + '|' + (list[i].subject || ''));
    });

    var noteChips = $('#note-chips');
    var NPAGE = 5;
    var nstate = { key: '', q: '', page: 1 };
    var nmatched = [];

    function nApply(reset) {
      if (reset) nstate.page = 1;
      nmatched = [];
      $$('.note', wrap).forEach(function (card) {
        var okG = !nstate.key || card.getAttribute('data-key') === nstate.key;
        var okQ = !nstate.q || (card.getAttribute('data-search') || '').indexOf(nstate.q) > -1;
        if (okG && okQ) nmatched.push(card); else card.style.display = 'none';
      });
      var pages = Math.max(1, Math.ceil(nmatched.length / NPAGE));
      if (nstate.page > pages) nstate.page = pages;
      var start = (nstate.page - 1) * NPAGE;
      nmatched.forEach(function (card, i) {
        card.style.display = (i >= start && i < start + NPAGE) ? '' : 'none';
      });
      if (nc) nc.textContent = nmatched.length;
      paintPager($('#note-pager'), nmatched.length, nstate.page, NPAGE, function (p) {
        nstate.page = p;
        nApply(false);
        var top = wrap.getBoundingClientRect().top + window.pageYOffset - 90;
        window.scrollTo({ top: top, behavior: 'smooth' });
      });
    }

    if (noteChips) {
      noteChips.innerHTML = '<button class="chip is-active" type="button" data-key="">全部 <em>' +
        list.length + '</em></button>' +
        groups.map(function (g) {
          return '<button class="chip" type="button" data-key="' + esc(g.key) + '">' +
            esc(g.label) + ' <em>' + g.n + '</em></button>';
        }).join('');
      noteChips.addEventListener('click', function (e) {
        var btn = e.target.closest('.chip');
        if (!btn) return;
        $$('.chip', noteChips).forEach(function (c) { c.classList.remove('is-active'); });
        btn.classList.add('is-active');
        nstate.key = btn.getAttribute('data-key') || '';
        nApply(true);
      });
    }

    var ninput = $('#notes-search');
    if (ninput) {
      ninput.addEventListener('input', function () {
        nstate.q = plain(ninput.value);
        nApply(true);
      });
    }
    nApply(true);

    function openNote(node, open) {
      node.classList.toggle('is-open', open);
      var t = $('.toggle-text', node);
      if (t) t.textContent = open ? '收起' : '展开';
      if (open && window.COMMENTS) window.COMMENTS.mount(node);
    }

    wrap.addEventListener('click', function (e) {
      var btn = e.target.closest('.toggle');
      if (!btn) return;
      var node = btn.closest('.note');
      openNote(node, !node.classList.contains('is-open'));
    });

    var allBtn = $('#notes-expand');
    if (allBtn) {
      allBtn.addEventListener('click', function () {
        var anyClosed = $$('.note', wrap).some(function (c) { return !c.classList.contains('is-open'); });
        $$('.note', wrap).forEach(function (c) { openNote(c, anyClosed); });
        allBtn.textContent = anyClosed ? '全部收起' : '全部展开';
      });
    }

    var toc = $('#note-toc');
    if (toc) {
      toc.innerHTML = list.map(function (n) {
        return '<a class="toc-item" href="#note-' + esc(n.no) + '">' +
            '<span class="toc-no">' + esc(n.no) + '</span>' + esc(n.title) + '</a>';
      }).join('');
      toc.addEventListener('click', function (e) {
        var a = e.target.closest('.toc-item');
        if (!a) return;
        var id = a.getAttribute('href');
        var node = document.querySelector(id);
        if (node) { e.preventDefault(); openNote(node, true); node.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      });
    }
  }

  /* ================= 文档模块 ================= */
  /* 文档按 初中 / 高中 / 大学 三段分区，顺序固定；Roman 与配色沿用 LEVELS，
     和妙题、妙知识点保持同一套视觉语言 */
  var PAPER_LEVEL_ORDER = ['junior', 'senior', 'college', 'other'];

  function renderPapers() {
    var wrap = $('#paper-list');
    if (!wrap) return;
    var list = (typeof PAPERS === 'undefined') ? [] : (typeof PAPERS_SORTED !== 'undefined' ? PAPERS_SORTED : PAPERS);

    if (!list.length) {
      wrap.innerHTML = '<div class="empty">文档正在整理中，敬请期待。</div>';
      var pc0 = $('#paper-count');
      if (pc0) pc0.textContent = '0';
      return;
    }

    var levelName = { junior: '初中', senior: '高中', college: '大学', other: '其他' };

    function paperCard(p) {
      var files = (p.files || []).map(function (f) {
        var href = encodePath(f.file);
        var bits = [esc(f.label)];
        if (f.pages) bits.push(f.pages + ' 页');
        if (f.size) bits.push(esc(f.size));
        return '<div class="paper-file">' +
            '<span class="pf-label">' + bits.join(' <span class="mat-dot">·</span> ') + '</span>' +
            '<span class="pf-actions">' +
              '<a class="btn-sm" href="' + href + '" target="_blank" rel="noopener">阅读</a>' +
              '<a class="btn-sm ghost" href="' + href + '" download>下载</a>' +
            '</span>' +
          '</div>';
      }).join('');

      var tags = [];
      tags.push('<span class="tag">' + (levelName[p.level] || '其他') + '</span>');
      if (p.kind) tags.push('<span class="tag">' + esc(p.kind) + '</span>');
      if (p.duration) tags.push('<span class="tag">' + esc(p.duration) + '</span>');
      if (p.date) tags.push('<span class="tag">' + p.date.replace(/-/g, '.') + '</span>');

      var meta = [];
      if (p.author) meta.push(esc(p.author));
      if (p.owner_name) meta.push(authorHtml(p.owner_id, p.owner_name));
      if (p.score) meta.push(esc(p.score));

      var paperSearch = plain([
        p.title, p.subject, p.kind, p.author, p.owner_name, p.note, p.date, p.duration, p.score
      ].filter(Boolean).join(' '));

      return '<article class="paper fade-up" data-search="' + esc(paperSearch) + '">' +
          '<div class="paper-head">' +
            '<div class="paper-badge">' + esc(p.subject || '文档') + '</div>' +
            '<div class="paper-title-wrap">' +
              '<h3 class="paper-title">' + esc(p.title) + '</h3>' +
              '<div class="paper-meta">' + meta.join(' · ') + '</div>' +
            '</div>' +
            '<div class="paper-tags">' + tags.join('') + '</div>' +
          '</div>' +
          (p.note ? '<p class="paper-note">' + esc(p.note) + '</p>' : '') +
          '<div class="paper-files">' + files + '</div>' +
          '<div class="cmt" data-cmt-type="paper" data-cmt-id="' + esc(p.id) + '"></div>' +
        '</article>';
    }

    /* 按 初中 / 高中 / 大学 三段分区，顺序固定；没有内容的段不渲染 */
    var buckets = {};
    PAPER_LEVEL_ORDER.forEach(function (k) { buckets[k] = []; });
    list.forEach(function (p) {
      var k = PAPER_LEVEL_ORDER.indexOf(p.level) > -1 ? p.level : 'other';
      buckets[k].push(p);
    });

    var shownLevels = PAPER_LEVEL_ORDER.filter(function (k) { return buckets[k].length; });

    function levelMeta(k) {
      var lv = (typeof LEVELS !== 'undefined' && LEVELS[k]) ? LEVELS[k] : {};
      return {
        name: lv.name || levelName[k] || '其他',
        accent: lv.accent || '#5c6b7f',
        roman: lv.roman || '·',
        tagline: lv.tagline || ''
      };
    }

    /* 一次只渲染一张面板，靠顶部按钮切换 */
    wrap.innerHTML = shownLevels.map(function (k) {
      return '<section class="paper-group" id="paper-panel-' + k + '" data-level="' + k + '" role="tabpanel">' +
          '<div class="paper-group-body">' + buckets[k].map(paperCard).join('') + '</div>' +
        '</section>';
    }).join('');

    if (window.COMMENTS) window.COMMENTS.mount(wrap);

    /* 面板全收起时页面会剩一片白，补一条提示 */
    var pempty = document.createElement('div');
    pempty.className = 'empty';
    pempty.textContent = '没有找到匹配的文档，换个关键词试试。';
    pempty.style.display = 'none';
    wrap.appendChild(pempty);

    /* 顶部三个分类按钮 */
    var tabs = $('#paper-tabs');
    var tabsNote = $('#paper-tabs-note');
    if (tabs) {
      tabs.innerHTML = shownLevels.map(function (k) {
        var m = levelMeta(k);
        return '<button type="button" class="paper-tab" role="tab" aria-selected="false" ' +
            'aria-controls="paper-panel-' + k + '" data-level="' + k + '" style="--pg-accent:' + m.accent + '">' +
            '<span class="pt-roman" aria-hidden="true">' + m.roman + '</span>' +
            '<span class="pt-name">' + esc(m.name) + '</span>' +
            '<span class="pt-num" data-total="' + buckets[k].length + '">' + buckets[k].length + '</span>' +
          '</button>';
      }).join('');
    }

    var pstate = { q: '', level: shownLevels[0] || null };
    var pcount = $('#paper-count');

    function pGroup(k) { return $('#paper-panel-' + k); }

    function pFilter(g, q) {
      var n = 0;
      $$('.paper', g).forEach(function (c) {
        var ok = !q || (c.getAttribute('data-search') || '').indexOf(q) > -1;
        c.style.display = ok ? '' : 'none';
        if (ok) n++;
      });
      return n;
    }

    function pApply() {
      var q = pstate.q;
      var per = {};
      shownLevels.forEach(function (k) {
        var g = pGroup(k);
        per[k] = g ? pFilter(g, q) : 0;
      });

      /* 当前段一个都没命中、别的段有：自动切过去，省得对着一片空白再自己找 */
      if (q && !per[pstate.level]) {
        var hit = shownLevels.filter(function (k) { return per[k]; })[0];
        if (hit) pstate.level = hit;
      }

      shownLevels.forEach(function (k) {
        var g = pGroup(k);
        if (g) g.style.display = (k === pstate.level) ? '' : 'none';
      });

      if (tabs) {
        $$('.paper-tab', tabs).forEach(function (b) {
          var k = b.getAttribute('data-level');
          var num = $('.pt-num', b);
          var active = (k === pstate.level);
          b.classList.toggle('is-active', active);
          b.classList.toggle('is-dim', !!q && !per[k]);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
          if (num) num.textContent = q ? per[k] : (num.getAttribute('data-total') || '0');
        });
      }

      var meta = pstate.level ? levelMeta(pstate.level) : {};
      if (tabsNote) tabsNote.textContent = meta.tagline || '';

      var shown = per[pstate.level] || 0;
      if (pcount) pcount.textContent = shown;
      pempty.style.display = (!shown && q) ? '' : 'none';
    }

    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var b = e.target;
        while (b && b !== tabs) {
          if (b.classList && b.classList.contains('paper-tab')) break;
          b = b.parentNode;
        }
        if (!b || b === tabs) return;
        var k = b.getAttribute('data-level');
        if (!k || k === pstate.level) return;
        pstate.level = k;
        pApply();
      });
    }

    var pinput = $('#paper-search');
    if (pinput) {
      pinput.addEventListener('input', function () {
        pstate.q = plain(pinput.value);
        pApply();
      });
    }
    pApply();
  }

  /* ================= 教学文档模块 ================= */
  function sha256hex(str) {
    if (!(window.crypto && window.crypto.subtle && window.TextEncoder)) {
      return Promise.reject(new Error('no-subtle'));
    }
    var buf = new TextEncoder().encode(str);
    return window.crypto.subtle.digest('SHA-256', buf).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (b) {
        return ('00' + b.toString(16)).slice(-2);
      }).join('');
    });
  }

  function renderTeaching() {
    var wrap = $('#teach-grid');
    if (!wrap) return;
    var groups = (typeof TEACHING === 'undefined') ? [] : TEACHING;
    var roman = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ'];

    function isUnlocked(key) {
      try { return sessionStorage.getItem('teach:' + key) === '1'; } catch (e) { return false; }
    }

    function docsHtml(g) {
      if (!g.docs || !g.docs.length) {
        return '<div class="teach-empty">这一组还没有上传文档。</div>';
      }
      return g.docs.map(function (d) {
        var href = encodePath(d.file);
        var meta = [];
        if (d.pages) meta.push(d.pages + ' 页');
        if (d.size) meta.push(d.size);
        if (d.date) meta.push(d.date.replace(/-/g, '.'));
        return '<article class="teach-doc">' +
            '<div class="td-main">' +
              '<h4 class="td-title">' + esc(d.title) + '</h4>' +
              (d.note ? '<p class="td-note">' + esc(d.note) + '</p>' : '') +
              '<div class="td-meta">' + meta.join(' · ') + '</div>' +
            '</div>' +
            '<div class="pf-actions">' +
              '<a class="btn-sm" href="' + href + '" target="_blank" rel="noopener">阅读</a>' +
              '<a class="btn-sm ghost" href="' + href + '" download>下载</a>' +
            '</div>' +
          '</article>';
      }).join('');
    }

    wrap.innerHTML = groups.map(function (g, i) {
      var open = isUnlocked(g.key);
      return '<article class="teach' + (open ? ' is-open' : '') + '" data-key="' + esc(g.key) + '"' +
          ' style="--cat-color:' + g.accent + '">' +
          '<header class="teach-head">' +
            '<span class="teach-badge">' + roman[i] + '</span>' +
            '<div class="teach-title-wrap">' +
              '<h3 class="teach-title">' + esc(g.name) + '</h3>' +
              '<p class="teach-desc">' + esc(g.desc) + '</p>' +
            '</div>' +
            '<span class="teach-state">' + (open ? '已解锁' : '需密钥') + '</span>' +
          '</header>' +
          (open ? '' :
            '<form class="teach-form" autocomplete="off">' +
              '<input type="password" placeholder="输入密钥后回车" aria-label="密钥">' +
              '<button class="btn-sm" type="submit">解锁</button>' +
            '</form>' +
            '<p class="teach-msg" hidden></p>') +
          '<div class="teach-body"' + (open ? '' : ' hidden') + '>' + (open ? docsHtml(g) : '') + '</div>' +
        '</article>';
    }).join('');

    wrap.addEventListener('submit', function (e) {
      var form = e.target.closest('.teach-form');
      if (!form) return;
      e.preventDefault();
      var card = form.closest('.teach');
      var key = card.getAttribute('data-key');
      var g = null;
      groups.forEach(function (x) { if (x.key === key) g = x; });
      if (!g) return;
      var input = form.querySelector('input');
      var msg = card.querySelector('.teach-msg');
      var val = (input.value || '').trim();
      if (!val) return;
      sha256hex(val).then(function (h) {
        if (h === g.keyHash) {
          try { sessionStorage.setItem('teach:' + key, '1'); } catch (err) {}
          card.classList.add('is-open');
          card.querySelector('.teach-state').textContent = '已解锁';
          form.remove();
          if (msg) msg.remove();
          var body = card.querySelector('.teach-body');
          body.hidden = false;
          body.innerHTML = docsHtml(g);
        } else if (msg) {
          msg.hidden = false;
          msg.textContent = '密钥不对，再试一次。';
          input.select();
        }
      }).catch(function () {
        if (msg) {
          msg.hidden = false;
          msg.textContent = '当前环境不支持本地校验，请用 https 打开页面。';
        }
      });
    });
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

    /* 兜底：1.4 秒后无论是否触发观察器都显示，避免内容永久隐身 */
    setTimeout(function () {
      $$('.fade-up').forEach(function (el) { el.classList.add('is-in'); });
    }, 1400);
  }

  /* ---------------- 首页壁纸轮播 ---------------- */
  /* 测一张图的平均亮度（0–255）：壁纸上要压白字，暗图得单独提亮 */
  function probeLuma(src, cb) {
    var img = new Image();
    img.onload = function () {
      try {
        var n = 24, c = document.createElement('canvas');
        c.width = n; c.height = n;
        var ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, n, n);
        var d = ctx.getImageData(0, 0, n, n).data;
        var sum = 0;
        for (var i = 0; i < d.length; i += 4) {
          sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        }
        cb(sum / (d.length / 4));
      } catch (e) { /* 读不了像素就按默认曝光，不折腾 */ }
    };
    img.src = src;
  }

  /* 一个壁纸轮播：容器里的 .wall-slide 用 data-bg 指向图片，dotsBox 可选 */
  function bindWall(wall, dotsBox) {
    if (!wall) return;
    var slides = $$('.wall-slide', wall);
    if (!slides.length) return;

    var dots = [];
    var cur = 0;
    var timer = null;
    var STEP = 5000;

    /* 首屏只挂第一张，其余错峰挂上，避免一次性抢带宽。
       内联的 backgroundImage 只作为「图片来源」，两个伪元素各自 inherit 一层：
       ::before 做模糊垫底，::after 做完整照片（contain，不裁切）。 */
    slides.forEach(function (s, i) {
      var src = s.getAttribute('data-bg');
      if (!src) return;
      var set = function () { s.style.backgroundImage = 'url("' + src + '")'; };
      if (i === 0) { set(); } else { setTimeout(set, 300 + i * 200); }
      probeLuma(src, function (luma) {
        if (luma < 26) s.classList.add('wall-dim');
        if (luma < 70) s.classList.add('wall-dark');
        else if (luma > 176) s.classList.add('wall-lit');
      });    });

    function go(k) {
      if (k === cur) return;
      slides[cur].classList.remove('is-on');
      cur = k;
      slides[cur].classList.add('is-on');
      dots.forEach(function (d, j) { d.classList.toggle('is-on', j === cur); });
    }

    function start() {
      if (timer) clearInterval(timer);
      timer = setInterval(function () {
        if (!document.hidden) go((cur + 1) % slides.length);
      }, STEP);
    }

    if (dotsBox) {
      slides.forEach(function (_, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'wall-dot' + (i === 0 ? ' is-on' : '');
        b.setAttribute('aria-label', '壁纸 ' + (i + 1));
        b.addEventListener('click', function () { go(i); start(); });
        dotsBox.appendChild(b);
        dots.push(b);
      });
    }

    start();
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) start();
    });
  }

  function initWall() {
    bindWall($('#hero-wall'), $('#wall-dots'));
    bindWall($('#problems-wall'), $('#problems-dots'));
    bindWall($('#papers-wall'), $('#papers-dots'));
    bindWall($('#notes-wall'), $('#notes-dots'));
    bindWall($('#teaching-wall'), $('#teaching-dots'));
  }

  /* ---------------- 启动 ---------------- */
  function init() {
    var page = document.body.getAttribute('data-page') || 'home';

    /* 先显示静态内容：即便某个模块报错，页面也不会整片空白 */
    observeFade();
    try { initWall(); } catch (e) { if (window.console) console.error('[wall]', e); }

    var render = page === 'home' ? renderHome
      : page === 'problems' ? renderProblems
      : page === 'notes' ? renderNotes
      : page === 'papers' ? renderPapers
      : page === 'teaching' ? renderTeaching : null;

    if (render) {
      try { render(); }
      catch (err) {
        if (window.console && console.error) console.error('[render]', page, err);
      }
    }

    /* 导航高亮 */
    $$('.nav-links a').forEach(function (a) {
      if (a.getAttribute('href') === page + '.html' || (page === 'home' && a.getAttribute('href') === 'index.html')) {
        a.classList.add('is-active');
      }
    });

    /* 联系方式留空时整行隐藏，避免线上出现"待填写" */
    var cw = document.getElementById('contact-wechat');
    if (cw && !cw.textContent.trim()) {
      var row = cw.parentNode;
      if (row && row.classList.contains('contact-row')) row.style.display = 'none';
    }

    /* 先让公式就位，再淡入正文 */
    var guard = setTimeout(markMathReady, 2200);
    ensureKaTeX().then(function (ok) {
      if (ok) {
        /* 一张卡一张卡地排公式：整页一次性排时，只要有一条不配对的 $ ，
           后面的卡片就会跟着错位（表现为空公式 + 一堆源码）。 */
        var cards = $$('.prob, .note, .daily, .paper-card, .lesson');
        if (cards.length) {
          /* 妙题几百张卡、一屏只看得见十张：屏外的先挂 no-math 跳过，
             翻到那一页时再排（见 apply）。整页一次排完要 1.1 秒。 */
          cards.forEach(function (c) {
            if (c.classList.contains('prob') && c.style.display === 'none') c.classList.add('no-math');
            else typeset(c);
          });
          typeset(document.body);   /* 补排卡片外的零散公式；已排好的会被跳过 */
        } else {
          typeset(document.body);
        }
      }
      clearTimeout(guard);
      markMathReady();
    }).catch(function () {
      clearTimeout(guard);
      markMathReady();
    });
  }

  /* 先等数据库内容加载，再渲染；content.js 未加载或加载失败都用本地数组 */
  function boot() {
    if (window.DADI_CONTENT && typeof DADI_CONTENT.ready === 'function') {
      DADI_CONTENT.ready().then(init, init);
    } else {
      window.DADI_BOOT = init;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
