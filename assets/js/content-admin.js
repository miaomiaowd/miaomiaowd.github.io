/* ============================================================
   大帝端 · 内容管理（上传 PDF / AI 分析题目 / 发布）
   ------------------------------------------------------------
   · 只在 admin.html 加载，页面本身已有 requireAdmin 守卫
   · API Key / 接口地址 / 模型名只存本机 localStorage，不写进代码、不上传服务器
   · 支持 DeepSeek 官方，也支持学校或中转平台的 OpenAI 兼容接口
   · 题目支持：粘贴文字、上传 PDF（逐页转图片）、上传/粘贴截图
   · 图片走 deepseek-flash 的视觉输入，识别后再整理成结构化题目
   · 所有写库操作靠 Supabase RLS（is_dadi）在服务端校验
   ============================================================ */
(function () {
  'use strict';

  var db = null;
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  };

  /* 入库前把 AI 的 LaTeX 洗一遍：字面 \n、\(...\)、\[...\]、裸环境都转成
     前台能渲染的形式（前台 app.js 还有一层兜底，这里保证库里的数据干净） */
  /* 只删多余符号/空白，不改内容（与前台 app.js 的 tidy 保持一致） */
  function tidyText(s) {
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

  function fixLatex(s) {
    var t = String(s == null ? '' : s);
    if (!t) return '';
    t = t.replace(/\\r\\n/g, '\n')
         .replace(/\\n(?![a-z])/g, '\n')      /* \n 后跟大写字母/数字/中文都不是 LaTeX 命令 */
         .replace(/\\t(?![a-z])/g, '  ');
    t = t.replace(/(^|[^\\])\\\[([\s\S]*?)\\\]/g, function (m, pre, body) {
      return pre + '$$' + body.replace(/^\s+|\s+$/g, '') + '$$';
    });
    t = t.replace(/(^|[^\\])\\\(([\s\S]*?)\\\)/g, function (m, pre, body) {
      return pre + '$' + body.replace(/^\s+|\s+$/g, '') + '$';
    });
    var segs = t.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]*\$)/);
    for (var i = 0; i < segs.length; i++) {
      if (i % 2 === 1) continue;
      segs[i] = segs[i].replace(
        /(^|\n)([ \t]*)(\\begin\{(aligned|align\*?|array|matrix|pmatrix|bmatrix|vmatrix|cases|gathered|split)\}[\s\S]*?\\end\{\4\})/g,
        function (m, pre, sp, body) { return pre + sp + '$$' + body + '$$'; });
    }
    return tidyText(segs.join(''));
  }

  function typesetBox(root) {
    if (!root || !window.renderMathInElement) return;
    try {
      window.renderMathInElement(root, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false, strict: false
      });
    } catch (e) {}
  }
  var KEY_STORE = 'dadi.ai.key';
  var LEGACY_KEY_STORE = 'dadi.deepseek.key';
  var BASE_STORE = 'dadi.ai.base';
  var MODEL_STORE = 'dadi.ai.model';
  var EFFORT_STORE = 'dadi.ai.effort';
  var DEFAULT_BASE = 'https://api.deepseek.com';
  var DEFAULT_MODEL = 'deepseek-flash';
  var PDF_WORKER = 'assets/js/pdf.worker.min.js?v=202612071454';
  var MAX_ATTACH = 6;      /* 最多几个文件 */
  var MAX_IMAGES = 100;    /* 一次最多识别多少页/张图（会再分块，不会一次全塞给模型） */
  var IMG_MAX = 1800;      /* 图片长边上限，控制请求体大小 */

  /* 分块整理：材料一次全塞进去，网关扛不住（超时、截断、漏题）。
     现在按「每块若干页 / 每块 7000 字」切开，一块一块请求，最后合并。
     页数越多，每块给得越大，免得 100 页切成 30 批跑一晚上。
     相邻块重叠 1 页，防止一道题正好跨页被劈成两半。 */
  var CHUNK_OVERLAP = 1;   /* 相邻块重叠几页 */
  var CHUNK_CHARS = 7000;  /* 纯文字时每块多少字 */
  var CHUNK_MAX = 30;      /* 最多切几块，防止跑飞 */

  /* 按总页数决定每批几页：少的时候求准，多的时候求快 */
  function chunkSizeFor(n) {
    if (n <= 24) return 4;
    if (n <= 48) return 6;
    if (n <= 72) return 8;
    return 10;
  }

  /* 超时策略：以前是一条 300 秒的死线，长一点的知识点必被掐断。
     现在改成「流式接收 + 空闲看门狗」：只要模型还在往外吐字就不算超时。 */
  var CONNECT_MS = 60000;       /* 流式：等响应头最多 60 秒（网关排队/不可达） */
  var CONNECT_MS_SLOW = 600000; /* 非流式：整段回答都要等，放宽到 10 分钟 */
  var CONNECT_MS_PING = 45000;  /* 自检 ping、拉模型列表这类小请求 */
  var IDLE_MS = 180000;         /* 流式：180 秒没有新内容才判定断线 */
  /* 页面在后台（切到别的标签页、最小化、锁屏）时不能按 180 秒算：
     电脑一睡网络就断，醒来时这个计时早到了，会把好好的请求误杀。
     后台放宽到 30 分钟，回到前台立刻重新按 180 秒算。 */
  var IDLE_HIDDEN_MS = 1800000;
  var HARD_MS = 2700000;        /* 整体兜底：45 分钟（含睡眠时间，别卡在半路） */

  /* 断网类错误：这类失败不该接着糟蹋后面的批次，应立刻停手留进度 */
  function isNetErr(m) {
    var s = String(m == null ? '' : m);
    return /failed to fetch|networkerror|network error|load failed|net::|ERR_|没吐新内容|秒内没有响应|超过 \d+ 分钟还没结束|超时|timed? ?out|ECONN|ETIMEDOUT|ENOTFOUND|socket|502|503|504|连接(被)?(重置|中断|失败)/i.test(s);
  }

  var attachments = [];    /* { key, name, kind:'image'|'pdf', dataUrl, file } */
  /* admin.html = 大帝端；niumo.html / niumo-publish.html = 牛魔端 */
  var PAGE = (document.body && document.body.getAttribute('data-page')) || '';
  var IS_NIUMO = PAGE === 'niumo';
  var currentUid = null;

  /* 「我的作品 / 已发布内容」列表：先按类型分类，再分页（每页 CM_PAGE 条）。
     以前三类混在一张表里按日期排、一次 60 条往上「加载更多」，内容一多就是一条长龙；
     现在顶部一排分类 chip、下面固定页高，翻页看，不再越堆越长。 */
  var CM_PAGE = 10;
  var cmTab = '';          /* '' 全部 | problems 妙题 | notes 知识点 | papers 文档 */
  var cmChap = '';         /* 妙题下再按章节看：'' 全部章节 | 'college|数学分析' */
  var cmPage = 1;
  var cmRows = [];         /* 三张表合并后的行 */
  var cmCounts = { problems: 0, notes: 0, papers: 0 };
  var listTotal = 0;       /* 三张表符合条件的总条数（服务端 count） */
  /* 批量管理：勾选按「表|学段|id」记，翻页、换章节都不丢，一次删一整批 */
  var cmBulk = false;
  var cmPick = {};
  var cmSlice = [];        /* 当前页的行，供「全选本页」用 */

  function today() {
    var d = new Date();
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  /* 状态栏最后说了什么。工作台落盘时一起存，回来时能把「上次在做什么」写出来 */
  var LAST_STATUS = null;
  function status(msg, isErr) {
    LAST_STATUS = { msg: String(msg == null ? '' : msg), err: !!isErr, at: Date.now() };
    var el = $('#cm-status');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = isErr ? '#a8332c' : '#22664f';
    /* 进度类文案（正在跑 / 正在生成 / 分几批）不落盘：
       分析时每 5 秒一条心跳，都写一遍整份 analysis 的话，题目一多就卡 */
    var plain = String(msg == null ? '' : msg);
    if (isErr || !/^(AI 正在|正在|材料分|接着上次|文件较多|文件已较多)/.test(plain)) wbTouch(true);
  }

  /* Supabase Storage 的对象名必须是 ASCII，中文会报 Invalid key。
     这里只生成 ASCII 文件名；中文原名仍在页面上显示，不影响标题。 */
  function safeName(name) {
    var n = String(name || 'file');
    var dot = n.lastIndexOf('.');
    var ext = dot >= 0 ? n.slice(dot).toLowerCase() : '';
    ext = ext.replace(/[^a-z0-9.]/g, '');
    var base = (dot >= 0 ? n.slice(0, dot) : n)
      .replace(/[^A-Za-z0-9._-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(-60);
    if (!base) base = 'file';
    return base + ext;
  }

  /* ---------------- API Key ---------------- */
  function cleanKey(v) {
    var s = String(v == null ? '' : v).trim();
    s = s.replace(/^Bearer\s+/i, '');
    s = s.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '');
    s = s.replace(/[\s\u200b-\u200d\ufeff]+/g, '');
    return s;
  }
  function getKey() {
    try {
      return cleanKey(localStorage.getItem(KEY_STORE) || localStorage.getItem(LEGACY_KEY_STORE) || '');
    } catch (e) { return ''; }
  }
  function setKey(v) {
    try { localStorage.setItem(KEY_STORE, cleanKey(v)); } catch (e) {}
  }
  function cleanBase(v) {
    var s = String(v == null ? '' : v).trim().replace(/\s+/g, '').replace(/\/+$/, '');
    return s || DEFAULT_BASE;
  }
  function getBase() {
    try { return cleanBase(localStorage.getItem(BASE_STORE) || DEFAULT_BASE); } catch (e) { return DEFAULT_BASE; }
  }
  function setBase(v) {
    try { localStorage.setItem(BASE_STORE, cleanBase(v)); } catch (e) {}
  }
  function getModel() {
    try { return String(localStorage.getItem(MODEL_STORE) || DEFAULT_MODEL).trim() || DEFAULT_MODEL; } catch (e) { return DEFAULT_MODEL; }
  }
  function setModel(v) {
    try { localStorage.setItem(MODEL_STORE, String(v == null ? '' : v).trim()); } catch (e) {}
  }
  /* 思考强度：'' 自动（不传参数）/ low / medium / high / off（明确关掉思考） */
  function getEffort() {
    try {
      var v = String(localStorage.getItem(EFFORT_STORE) || '').trim().toLowerCase();
      return /^(low|medium|high|off)$/.test(v) ? v : '';
    } catch (e) { return ''; }
  }
  function setEffort(v) {
    try { localStorage.setItem(EFFORT_STORE, String(v == null ? '' : v).trim().toLowerCase()); } catch (e) {}
  }
  function effortLabel(v) {
    return v === 'low' ? '低' : v === 'medium' ? '中' : v === 'high' ? '高' : v === 'off' ? '关' : '自动';
  }
  function endpoint() {
    var b = getBase();
    return /\/chat\/completions$/i.test(b) ? b : b + '/chat/completions';
  }
  function modelsEndpoint() {
    var b = getBase().replace(/\/chat\/completions$/i, '').replace(/\/+$/, '');
    return b + '/models';
  }

  /* 流式分片里取正文/思考内容（兼容 content 是字符串或数组两种写法） */
  function sseDelta(ch) {
    var d = (ch && (ch.delta || ch.message)) || {};
    var piece = typeof d.content === 'string' ? d.content
      : (Array.isArray(d.content)
        ? d.content.map(function (p) { return (p && p.text) || ''; }).join('')
        : '');
    return { text: piece, reasoning: String(d.reasoning_content || '') };
  }

  /* 一次 AI 请求。
     · 传了 onDelta 就走流式（SSE）：边收边回调，**总时长不设死线**，
       只要模型还在吐字就不会被判超时——长的知识点不会再 300 秒被掐。
     · 不传就一次性等整包（环境自检、拉模型列表这类小请求）。
     返回 { r, j, text, streamed }：j 统一成和整包一样的形状，上层解析不用改。 */
  async function aiFetch(payload, onDelta) {
    var key = getKey();
    if (!key) throw new Error('请先填 API Key');
    var streaming = typeof onDelta === 'function';
    var body = streaming ? Object.assign({}, payload, { stream: true }) : payload;

    var small = Number(payload.max_tokens || 0) <= 32;
    var connectMs = streaming ? CONNECT_MS : (small ? CONNECT_MS_PING : CONNECT_MS_SLOW);

    var ctrl = new AbortController();
    var why = '';
    var gotHeaders = false;
    var tConnect = null, tHard = null, tIdle = null;

    function abortWith(w) { why = w; try { ctrl.abort(); } catch (e) {} }
    /* 同样的等待，在后台（隐藏/最小化/锁屏）要放宽很多：
       电脑一睡，定时器醒来就一起到期，否则好好的请求会被当成断线。 */
    function span(msVisible, msHidden) { return document.hidden ? (msHidden || msVisible) : msVisible; }

    function armConnect() {
      if (gotHeaders) return;                 /* 响应头已到，别再起"等连接"的计时 */
      if (tConnect) clearTimeout(tConnect);
      tConnect = setTimeout(function () { abortWith('connect'); }, span(connectMs, 600000));
    }
    function armHard() {
      if (tHard) clearTimeout(tHard);
      tHard = setTimeout(function () { abortWith('hard'); }, span(HARD_MS, HARD_MS + 1800000));
    }
    function armIdle() {
      if (!streaming) return;
      if (tIdle) clearTimeout(tIdle);
      tIdle = setTimeout(function () { abortWith('idle'); }, span(IDLE_MS, IDLE_HIDDEN_MS));
    }
    function stopTimers() {
      clearTimeout(tConnect); clearTimeout(tHard);
      if (tIdle) clearTimeout(tIdle);
    }
    /* 切走 / 回来：计时基准跟着换，回到前台那一刻重新数一遍 */
    var onVis = function () {
      if (document.visibilityState === 'visible') { armConnect(); armHard(); armIdle(); }
      else if (streaming) armIdle();
    };
    document.addEventListener('visibilitychange', onVis);
    armConnect(); armHard();
    function abortedWhy() {
      if (why === 'connect') {
        return 'AI 接口 ' + Math.round(connectMs / 1000) + ' 秒内没有响应（' + endpoint() +
          '）。学校网关可能排队或暂时不可达，稍等再试；一直这样就在「环境自检」里看接口那项';
      }
      if (why === 'idle') {
        return 'AI 已经连着 ' + Math.round(IDLE_MS / 1000) + ' 秒没吐新内容，连接像是断了（' + endpoint() +
          '）。已生成的内容作废，请重试；若反复断，减少页数或在「额外要求」里只挑一段';
      }
      return 'AI 请求超过 ' + Math.round(HARD_MS / 60000) + ' 分钟还没结束，已停止（' + endpoint() +
        '）。请减少页数，或在「额外要求」里只挑一段';
    }

    try {
      var r = await fetch(endpoint(), {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: ctrl.signal
      });
      gotHeaders = true;
      clearTimeout(tConnect);

      var ct = String(r.headers.get('content-type') || '');
      /* 网关不认 stream（回 4xx），或者压根回了整包 JSON：按普通响应解析，照样能用 */
      if (!streaming || !r.ok || ct.indexOf('event-stream') < 0 || !r.body) {
        var text = '';
        try { text = await r.text(); } catch (e) {}
        var j = null;
        try { j = JSON.parse(text); } catch (e) {}
        return { r: r, j: j, text: text, streamed: false };
      }

      armIdle();
      var reader = r.body.getReader();
      var dec = new TextDecoder('utf-8');
      var buf = '', acc = '', reasoning = '', finish = '', usage = null, stop = false;

      function eat(line) {
        line = line.replace(/\r$/, '');
        if (!line || line.charAt(0) === ':' || !/^\s*data:/.test(line)) return;
        var data = line.replace(/^\s*data:/, '').trim();
        if (data === '[DONE]') { stop = true; return; }
        var obj = null;
        try { obj = JSON.parse(data); } catch (e) { return; }
        if (obj.error && obj.error.message) throw new Error(obj.error.message);
        if (obj.usage) usage = obj.usage;
        var ch = obj.choices && obj.choices[0];
        if (!ch) return;
        var d = sseDelta(ch);
        if (d.reasoning) reasoning += d.reasoning;
        if (ch.finish_reason) finish = String(ch.finish_reason);
        if (d.text) {
          acc += d.text;
          onDelta(acc, { reasoning: reasoning.length, finish: finish });
        }
      }

      while (!stop) {
        var step = await reader.read();
        if (step.done) break;
        armIdle();
        buf += dec.decode(step.value, { stream: true });
        var nl;
        while (!stop && (nl = buf.indexOf('\n')) >= 0) {
          var one = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          eat(one);
        }
      }
      if (!stop && buf.trim()) { try { eat(buf); } catch (e) {} }

      return {
        r: r,
        j: {
          choices: [{
            message: { content: acc, reasoning_content: reasoning },
            finish_reason: finish || (acc ? 'stop' : '')
          }],
          usage: usage
        },
        text: acc,
        streamed: true
      };
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error(abortedWhy());
      if (/failed to fetch|networkerror|load failed|network error/i.test(String((e && e.message) || ''))) {
        throw new Error('网络/跨域失败（' + endpoint() + '）：' + e.message + '。请检查接口地址，或让学校网关允许跨域');
      }
      throw e;
    } finally {
      stopTimers();
      document.removeEventListener('visibilitychange', onVis);
    }
  }

  function aiError(out) {
    if (out.j && out.j.error && out.j.error.message) return out.j.error.message;
    if (out.text) return String(out.text).replace(/\s+/g, ' ').slice(0, 240);
    return 'HTTP ' + out.r.status;
  }

  /* ---------------- 共享 AI 配置（大帝保存，牛魔自动读取） ---------------- */
  async function loadSharedConfig() {
    if (!db) return null;
    var r = await db.from('ai_settings')
      .select('base_url,model,api_key')
      .eq('id', 1)
      .maybeSingle();
    if (r.error) {
      var m = r.error.message || '';
      if (/relation|does not exist|schema cache/i.test(m)) {
        throw new Error('共享配置表还没建，请先执行 07_共享AI配置.sql');
      }
      throw new Error(m);
    }
    if (!r.data || !r.data.api_key) return null;
    return {
      base: cleanBase(r.data.base_url || DEFAULT_BASE),
      model: String(r.data.model || DEFAULT_MODEL).trim() || DEFAULT_MODEL,
      key: cleanKey(r.data.api_key)
    };
  }

  function applyConfig(cfg, msg) {
    setBase(cfg.base);
    setModel(cfg.model);
    setKey(cfg.key);
    if ($('#cm-base')) $('#cm-base').value = getBase();
    if ($('#cm-model')) $('#cm-model').value = getModel();
    if ($('#cm-key')) $('#cm-key').value = getKey();
    if ($('#cm-effort')) $('#cm-effort').value = getEffort();
    if (msg) status(msg);
  }

  async function saveSharedConfig() {
    var base = cleanBase($('#cm-base').value);
    var model = String($('#cm-model').value || '').trim() || DEFAULT_MODEL;
    var key = cleanKey($('#cm-key').value);
    if (!key) throw new Error('请先填 API Key');
    setBase(base);
    setModel(model);
    setKey(key);
    var r = await db.from('ai_settings').upsert({
      id: 1,
      base_url: getBase(),
      model: getModel(),
      api_key: getKey(),
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' });
    if (r.error) {
      var m = r.error.message || '';
      if (/relation|does not exist|schema cache/i.test(m)) {
        throw new Error('共享配置表还没建，请先执行 07_共享AI配置.sql');
      }
      throw new Error(m);
    }
    status('已保存为共享配置：牛魔端刷新后自动读取（' + getModel() + '）');
  }

  /* ---------------- 附件读取 ---------------- */
  function nextKey() {
    return 'f' + Date.now() + '_' + Math.floor(Math.random() * 1e6);
  }
  function isImage(file) {
    return /^image\//i.test(file.type) || /\.(png|jpe?g|webp|gif)$/i.test(file.name || '');
  }
  function isPdf(file) {
    return file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  }
  function readAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(new Error('读取文件失败')); };
      r.readAsDataURL(file);
    });
  }
  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error('图片解码失败')); };
      im.src = src;
    });
  }
  async function normalizeImage(file) {
    var raw = await readAsDataURL(file);
    var im = await loadImage(raw);
    var w = im.naturalWidth || im.width;
    var h = im.naturalHeight || im.height;
    var s = Math.min(1, IMG_MAX / Math.max(w, h));
    if (s < 1) { w = Math.round(w * s); h = Math.round(h * s); }
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(im, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.88);
  }

  async function addFiles(list) {
    var files = Array.prototype.slice.call(list || []);
    if (!files.length) return;
    var room = MAX_ATTACH - attachments.length;
    if (room <= 0) { status('最多添加 ' + MAX_ATTACH + ' 个文件，请先移除一些', true); return; }

    status('正在读取文件…');
    for (var i = 0; i < files.length && room > 0; i++) {
      var f = files[i];
      if (isPdf(f)) {
        if (f.size > 50 * 1024 * 1024) { status(f.name + ' 超过 50 MB，已跳过', true); continue; }
        attachments.push({ key: nextKey(), name: f.name, kind: 'pdf', file: f });
        room--;
      } else if (isImage(f)) {
        if (f.size > 20 * 1024 * 1024) { status(f.name + ' 超过 20 MB，已跳过', true); continue; }
        try {
          var d = await normalizeImage(f);
          attachments.push({ key: nextKey(), name: f.name || '截图.jpg', kind: 'image', file: f, dataUrl: d });
          room--;
        } catch (e) {
          status('读取 ' + f.name + ' 失败：' + e.message, true);
        }
      } else {
        status('跳过不支持的文件：' + f.name, true);
      }
    }
    renderFiles();
    wbSaveFiles();
    wbSaveNow();
    if (attachments.length) status('已添加 ' + attachments.length + ' 个文件，点「交给 AI 分析」');
  }

  function renderFiles() {
    var box = $('#cm-files-list');
    if (!box) return;
    box.innerHTML = attachments.map(function (a) {
      var thumb = a.kind === 'image'
        ? '<img src="' + a.dataUrl + '" alt="">'
        : '<span class="cm-chip-tag">PDF</span>';
      return '<span class="cm-chip">' + thumb +
        '<span class="cm-chip-name">' + esc(a.name) + '</span>' +
        '<button type="button" data-cm-file-remove="' + a.key + '" title="移除">×</button></span>';
    }).join('');
  }

  function removeFile(key) {
    attachments = attachments.filter(function (a) { return a.key !== key; });
    renderFiles();
    wbSaveFiles();
    wbSaveNow();
    status(attachments.length ? '已移除，还剩 ' + attachments.length + ' 个文件' : '已清空文件');
  }

  /* ---------------- PDF 逐页转图片 ---------------- */
  /* PDF.js 找 worker 有三条路：真 Worker → fake worker → 往页面里插 <script>。
     最后一条失败时只报 "Cannot load script at: …/pdf.worker.min.js?v=…"，
     常见诱因是 query 串命中了旧的坏缓存（或 Service Worker 回了别的东西）。
     这里先把 worker 源码取成 Blob URL 再交给 PDF.js：同源、无 query、不受缓存影响。 */
  var workerBlobUrl = '';
  async function ensurePdfWorker() {
    if (!window.pdfjsLib) throw new Error('PDF 解析库没有加载，请刷新页面再试');
    var opts = window.pdfjsLib.GlobalWorkerOptions;
    if (workerBlobUrl) { opts.workerSrc = workerBlobUrl; return; }
    for (var i = 0; i < 2; i++) {
      try {
        var url = i === 0 ? PDF_WORKER : PDF_WORKER + '&_=' + Date.now();
        var res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) continue;
        var txt = await res.text();
        /* 拿回来的必须真是 worker 脚本，否则多半是缓存里的错误页 */
        if (txt.indexOf('WorkerMessageHandler') < 0) continue;
        workerBlobUrl = URL.createObjectURL(new Blob([txt], { type: 'text/javascript' }));
        opts.workerSrc = workerBlobUrl;
        return;
      } catch (e) {}
    }
    opts.workerSrc = PDF_WORKER;   /* 实在取不到就退回静态地址 */
  }

  /* 逐页渲染。给了 onPage 就一页一页交出去（外面立刻上传、立刻释放），
     否则 100 页的 dataURL 全堆在内存里会卡死浏览器。 */
  async function pdfToImages(file, budget, onPage) {
    await ensurePdfWorker();
    var buf = await file.arrayBuffer();
    var pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
    var pages = Math.min(pdf.numPages, budget);
    var list = [];
    for (var i = 1; i <= pages; i++) {
      var page = await pdf.getPage(i);
      var vp = page.getViewport({ scale: 1 });
      var scale = Math.min(2, 1700 / vp.width, 2400 / vp.height);
      vp = page.getViewport({ scale: scale });
      var c = document.createElement('canvas');
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      var ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      var item = { name: file.name + ' 第' + i + '页', dataUrl: c.toDataURL('image/jpeg', 0.86) };
      if (onPage) {
        await onPage(item, i, pages);
        c.width = c.height = 0;   /* 主动松开画布，别等 GC */
      } else {
        list.push(item);
      }
    }
    return { images: list, total: pdf.numPages, rendered: pages };
  }

  /* 把图片临时传到 Supabase 存储，DeepSeek 只取公开链接。
     原因：部分网络到 AI 接口的请求体超过约 100KB 会被重置，
     图片走 base64 直传会报 Failed to fetch。 */
  async function uploadTempImage(dataUrl, name) {
    if (!db) throw new Error('数据库未初始化，请刷新页面');
    var blob = await (await fetch(dataUrl)).blob();
    var base = safeName(name).replace(/\.(jpe?g|png|webp|gif)$/i, '');
    if (!base) base = 'page';
    var path = 'ai-temp/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '-' + base + '.jpg';
    async function put(type) {
      return db.storage.from('exam-pdfs').upload(path, blob, {
        contentType: type, upsert: false, cacheControl: '3600'
      });
    }
    var up = await put('image/jpeg');
    var msg = up.error ? (up.error.message || '') : '';
    /* 兼容还没执行 05 的旧存储桶：借用 PDF 类型上传，
       DeepSeek 按文件实际内容识别格式（官方文档明确说明不依赖 MIME）。 */
    if (up.error && /mime|content.?type|not supported|invalid/i.test(msg)) {
      up = await put('application/pdf');
      msg = up.error ? (up.error.message || '') : '';
    }
    if (up.error) {
      if (/mime|content.?type|not supported|invalid/i.test(msg)) {
        throw new Error('存储桶不允许图片类型，请先在 Supabase 执行 05_允许图片临时中转.sql');
      }
      throw new Error('临时图片上传失败：' + msg);
    }
    var pub = db.storage.from('exam-pdfs').getPublicUrl(path);
    if (!pub || !pub.data || !pub.data.publicUrl) throw new Error('拿不到临时图片公开链接');
    return { url: pub.data.publicUrl, path: path };
  }

  /* 解答/题干里的插图：永久存到 figures/（不进 ai-temp，不会被 2 小时后清掉），
     回填成本站的图片写法 ![地址](图注) */
  async function uploadFigure(file) {
    if (!db) throw new Error('数据库未初始化，请刷新页面');
    var name = String(file.name || 'fig');
    var ext = /\.png$/i.test(name) ? 'png'
      : (/\.webp$/i.test(name) ? 'webp' : (/\.gif$/i.test(name) ? 'gif' : 'jpg'));
    var base = safeName(name).replace(/\.(jpe?g|png|webp|gif|bmp)$/i, '') || 'fig';
    var path = 'figures/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '-' + base + '.' + ext;
    var type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp'
      : (ext === 'gif' ? 'image/gif' : 'image/jpeg');
    var up = await db.storage.from('exam-pdfs').upload(path, file, {
      contentType: type, upsert: false, cacheControl: '31536000'
    });
    if (up.error) throw new Error(up.error.message || '上传失败');
    var pub = db.storage.from('exam-pdfs').getPublicUrl(path);
    if (!pub || !pub.data || !pub.data.publicUrl) throw new Error('拿不到图片公开链接');
    return pub.data.publicUrl;
  }

  async function insertFigure(box, field, file) {
    var ta = box.querySelector('textarea[data-ef="' + field + '"]');
    if (!ta) return;
    /* 弹窗盖住了页面底部的状态栏，反馈就写在按钮自己身上 */
    var btn = box.querySelector('[data-cm-fig="' + field + '"]');
    var label = btn ? btn.textContent : '';
    function say(txt, ok) {
      if (!btn) return;
      btn.textContent = txt;
      btn.classList.toggle('is-ok', !!ok);
    }
    if (btn) btn.disabled = true;
    say('上传中…');
    status('正在上传插图 ' + (file.name || '') + ' …');
    try {
      var url = await uploadFigure(file);
      var token = '![' + url + ']()';
      var v = String(ta.value || '');
      var s = ta.selectionStart == null ? v.length : ta.selectionStart;
      var e = ta.selectionEnd == null ? v.length : ta.selectionEnd;
      ta.value = v.slice(0, s) + token + v.slice(e);
      var caret = s + token.length - 1; /* 光标落在括号里，直接写图注 */
      ta.focus();
      ta.setSelectionRange(caret, caret);
      say('已插入 ✓', true);
      status('插图已插入；想加图注就在括号里写，例如「如图」，留空则只显示图片');
    } catch (err) {
      say('失败，重试');
      status('插图上传失败：' + (err && err.message ? err.message : err), true);
    } finally {
      if (btn) {
        btn.disabled = false;
        setTimeout(function () { say(label, false); }, 1800);
      }
    }
  }

  async function prepareImages() {
    var imgs = [];
    var truncated = false;
    var tempPaths = [];
    try {
      for (var i = 0; i < attachments.length; i++) {
        var a = attachments[i];
        if (a.kind === 'image') {
          if (imgs.length >= MAX_IMAGES) { truncated = true; continue; }
          status('正在上传第 ' + (imgs.length + 1) + ' 张图 ' + a.name + ' …');
          var up1 = await uploadTempImage(a.dataUrl, a.name);
          imgs.push({ name: a.name, url: up1.url });
          tempPaths.push(up1.path);
        } else {
          var left = MAX_IMAGES - imgs.length;
          if (left <= 0) { truncated = true; continue; }
          status('正在解析 PDF：' + a.name + ' …');
          var donePages = 0;
          /* 一边渲染一边上传：100 页也不会把内存撑爆，还能看到第几页 */
          var rr = await pdfToImages(a.file, left, async function (im, idx, tot) {
            status('正在处理 ' + a.name + ' 第 ' + idx + '/' + tot + ' 页…');
            var up2 = await uploadTempImage(im.dataUrl, im.name);
            imgs.push({ name: im.name, url: up2.url });
            tempPaths.push(up2.path);
            donePages++;
          });
          if (rr.total > donePages) truncated = true;
        }
      }
      return { images: imgs, truncated: truncated, tempPaths: tempPaths };
    } catch (e) {
      if (tempPaths.length) {
        try { await db.storage.from('exam-pdfs').remove(tempPaths); } catch (e2) {}
      }
      throw e;
    }
  }

  async function cleanupOldTemp() {
    try {
      var r = await db.storage.from('exam-pdfs').list('ai-temp', { limit: 100 });
      if (r.error || !r.data) return;
      var now = Date.now();
      var old = r.data.filter(function (o) {
        return o.created_at && (now - new Date(o.created_at).getTime()) > 2 * 3600 * 1000;
      }).map(function (o) { return 'ai-temp/' + o.name; });
      if (old.length) await db.storage.from('exam-pdfs').remove(old);
    } catch (e) {}
  }

  /* ---------------- DeepSeek ---------------- */
  function buildSystemPrompt(target) {
    return [
      '你是数学题库编辑助手，服务于一个中文数学资源站。',
      '用户给你的材料可能是文字，也可能是题目截图或 PDF 页面的图片。',
      '请先逐字识别材料中的题干、选项、公式和图形标注，再整理成严格 JSON，不要输出 markdown 代码块，不要多余文字。',
      '公式一律用 LaTeX：行内 $...$，独立公式 $$...$$。中文讲解，条理清楚。',
      '排版硬规定（前台用 KaTeX 渲染，违反就会显示成代码，必须遵守）：',
      'a. 行内公式只用单个 $ 包裹，如 $x^2$；独立公式只用 $$ 包裹，如 $$\\int_0^1 x\\,dx=\\frac12$$。',
      'b. 禁止使用 \\(...\\) 和 \\[...\\] 这两种定界符，也不要用 \\begin{equation}。',
      'c. 多行推导写在 $$ 里，用 \\begin{aligned}...\\end{aligned}，行与行之间用 \\\\ 换行。',
      'd. 文本换行要写成真正的换行（JSON 字符串里就是 \\n 转义），绝对不要输出字面上的反斜杠加 n（页面上会显示成 \\n 两个字符）。',
      'e. 行内公式内部不要换行；中文、标点放在 $ 外面。',
      'f. 不要用 HTML 标签，不要用 markdown 的 # 标题；题目正文用文字段落和 $ 公式表达。唯一的例外是下面 g 条的 ```svg 几何图。',
      'g. 材料里的图要画出来。能画准的图，你自己用 ```svg 代码块画出来（前台会真的渲染成图形）：',
      '  · 写法：单独占一段，形如 \n```svg\n<svg viewBox=\'0 0 400 300\'>……</svg>\n```\n；放在 JSON 字符串里时换行照常写成 \\n。',
      '  · SVG 里所有属性值一律用单引号（viewBox=\'0 0 400 300\'、stroke=\'#333\'），整段 SVG 里不要出现双引号，否则 JSON 会坏。',
      '  · 只用这些标签：<line> <polyline> <polygon> <path> <circle> <ellipse> <rect> <text>；线一律 fill=\'none\' stroke=\'#333\' stroke-width=\'1.6\'，标注用 <text font-size=\'13\' fill=\'#333\' text-anchor=\'middle\'>。',
      '  · 禁止 <script>、<foreignObject>、animation、on 开头的事件属性、href 外链、外部字体与 CSS。',
      '  · 坐标系自己定好，先算准关键点坐标再写标签；viewBox 留 10–20 的边距，标注不要压在线上。',
      '  · 画不准就别画。立体图、需要大量辅助线或精确比例的图不要硬画，改为在 solution 里用文字说明各元素位置关系，并写上「（此处建议手动插入原题图片）」。',
      '  · 一道题最多画一张图，放在第一次需要它的位置（题干或解析开头）；画了的图不要在正文里重复描述坐标。',
      'h. 用户可能提出额外要求（只要其中某一小题、只整理某一节、不要给答案、答案保留原写法、换个说法讲…）。',
      '  这类要求与下面第 1–6 条冲突时，一律以用户要求为准；但输出的必须仍然是同一个 JSON 对象，结构不能改。',
      '  用户要求缩小了范围时，没有提到的内容就不要输出（problems 里只放他要的那几道）。',
      '要求：',
      '1) 把材料中每一道独立题目分别整理，最多 20 道；只有一道就返回一道。不要把多道题合并成一道。',
      '2) 每道题的 title 简短有力；tags 3–6 个知识点标签；difficulty 为 1–5 的整数。',
      '3) question 保留题干原文（识别后的 LaTeX 版），不要放解答；answer 只给最终答案；solution 给完整推导。',
      '3.1) 如果材料中已有完整答案（如「答案：」「故答案为」「解得」等），answer 只做修改、校对和排版整理：可以纠正错误、补全表述，但必须以原答案为基础，不要无视原答案另算一个答案。',
      '3.2) 如果材料没有答案，或只有部分提示/思路，answer 必须由你解出完整答案，solution 给出完整推导。',
      '3.3) 如果材料自带解析，solution 以原解析为基础整理；没有解析时自行推导。',
      '4) note 是这些题目涉及知识点的系统梳理（定义、公式、常用结论、易错点），summary 一句话说明。',
      '5) 若题干信息不足，按最自然的方式补全，并在 solution 里说明补全处；但不得改动材料已给出的答案。',
      '6) 图片看不清的区域不要编造，在对应题目 solution 里注明「图片此处不清晰」。',
      '输出格式（严格 JSON 对象）：',
      '{"problems":[{"title":"","tags":[],"difficulty":3,"question":"","answer":"","solution":""}],',
      '"note":{"title":"","tags":[],"summary":"","body":""}}',
      target === 'note'
        ? '本次只要知识点：problems 必须返回 []。'
        : (target === 'problem' ? '本次只要题目：note 必须返回 {}。' : '本次题目和知识点都要。')
    ].join('\n');
  }

  function buildUserText(text, target, subject, level, imageCount, extra, scope) {
    var task = target === 'both'
      ? '同时整理成「妙题」和「妙知识点」'
      : (target === 'note' ? '整理成一章「妙知识点」' : '整理成「妙题」');
    var lines = [
      '目标：' + task,
      '科目：' + (subject || '未指定'),
      '学段：' + (level === 'junior' ? '初中' : level === 'senior' ? '高中' : '大学')
    ];
    /* 分批时先说清"这只是第几批"，不然模型会以为材料残缺，自己脑补别的批次的题 */
    if (scope) lines.push('', '【本批范围】' + scope);
    if (imageCount) {
      lines.push('', '材料：共 ' + imageCount + ' 张图片（题目截图或 PDF 页面）。请先识别图片里的全部文字、公式和图形标注（点、线、角、长度、坐标轴），再按 g 条把图重画成 SVG。');
    }
    if (text) {
      lines.push('', imageCount ? '补充文字（可能不完整）：' : '题目原文：', text);
    }
    if (target !== 'note') {
      lines.push('', '重要：材料有完整答案时，answer 只做修改/校对/整理；材料没有答案或只有部分提示时，必须给出完整答案。');
    }
    /* 额外要求放最后：模型对「更靠后的指令」更敏感，也正好压过上面那条默认答案规则 */
    if (extra) {
      lines.push('',
        '【用户的额外要求 —— 优先遵守，与前面任何默认规则冲突都以这里为准】',
        extra,
        '注意：额外要求只决定「挑哪些内容、怎么讲」；输出的 JSON 结构必须保持不变。');
    }
    return lines.join('\n');
  }

  function pickContent(j) {
    var ch = j && j.choices && j.choices[0];
    if (!ch) return { text: '', finish: '', usage: null, reasoning: '' };
    var m = ch.message || {};
    var c = m.content, text = '';
    if (typeof c === 'string') text = c;
    else if (Array.isArray(c)) {
      text = c.map(function (p) {
        if (typeof p === 'string') return p;
        return (p && typeof p.text === 'string') ? p.text : '';
      }).join('');
    } else if (c && typeof c === 'object' && typeof c.text === 'string') {
      text = c.text;
    }
    return {
      text: String(text || ''),
      finish: String(ch.finish_reason || ''),
      usage: j.usage || null,
      reasoning: String(m.reasoning_content || '')
    };
  }

  function usageBrief(u) {
    if (!u) return '';
    var r = u.completion_tokens_details && u.completion_tokens_details.reasoning_tokens;
    var s = '完成 ' + (u.completion_tokens == null ? '?' : u.completion_tokens) + ' token';
    if (r) s += '，其中思考 ' + r;
    return s;
  }

  async function callDeepSeek(text, target, subject, level, images, extra, onProgress, scope) {
    var key = getKey();
    if (!key) throw new Error('请先在大帝端填入 API Key');
    var model = getModel();

    var userText = buildUserText(text, target, subject, level, images.length, extra, scope);
    var content;
    if (images.length) {
      content = [{ type: 'text', text: userText }].concat(images.map(function (im) {
        return { type: 'image_url', image_url: { url: im.url || im.dataUrl, detail: 'high' } };
      }));
    } else {
      content = userText;
    }
    var sysText = buildSystemPrompt(target);
    var NUDGE = '\n重要：请直接输出最终 JSON，正文里不要写思考过程或解释。';

    function mkBody(opt) {
      opt = opt || {};
      var b = {
        model: model,
        messages: [
          { role: 'system', content: sysText + (opt.nudge ? NUDGE : '') },
          { role: 'user', content: content }
        ],
        temperature: 0.25,
        max_tokens: opt.maxTokens || 32000,
        response_format: { type: 'json_object' }
      };
      /* 大帝选的思考强度：off 明确关掉思考，low/medium/high 用标准 reasoning_effort，
         「自动」就什么都不传，让网关按自己的默认来 */
      var eff = $('#cm-effort') ? String($('#cm-effort').value || '').trim() : getEffort();
      if (opt.thinkingOff || eff === 'off') {
        b.thinking = { type: 'disabled' };
      } else if (eff) {
        b.reasoning_effort = eff;
      }
      return b;
    }

    async function send(b, onDelta) {
      var out;
      try {
        out = await aiFetch(b, onDelta);
      } catch (e) {
        /* 有的网关遇到 response_format 会直接断连接；去掉它再试一次 */
        if (b.response_format && /failed to fetch|network|load failed/i.test(e.message)) {
          delete b.response_format;
          try { out = await aiFetch(b, onDelta); } catch (e2) {
            throw new Error('AI 请求失败（已去掉 response_format 重试）：' + e2.message);
          }
        } else {
          throw e;
        }
      }
      /* 网关不认思考强度（reasoning_effort / thinking）：先把它摘掉再试一次。
         这个分支必须排在 stream 前面——报错文案里常带 unknown/unsupported，
         否则会被当成「不认 stream」白白多打一次带坏参数的请求。 */
      if (!out.r.ok && (b.reasoning_effort || b.thinking)) {
        var m0c = aiError(out);
        if (/reasoning_effort|reasoning effort|thinking|unknown field|unrecognized|unsupported|invalid.*param|extra.*field|not allowed|invalid_request/i.test(m0c)) {
          delete b.reasoning_effort;
          delete b.thinking;
          out = await aiFetch(b, onDelta);
          if (out.r.ok) status('这个网关不认思考强度参数，已按模型默认设置继续。');
        }
      }
      /* 网关不认 stream（400 unknown field / not supported）：去掉它，整包再要一次 */
      if (!out.r.ok) {
        var m0 = aiError(out);
        if (onDelta && /stream|sse|event-stream/i.test(m0)) {
          out = await aiFetch(b);
        }
      }
      /* 少数模型不支持 response_format，返回 400 时也降级重试一次 */
      if (!out.r.ok) {
        var m0b = aiError(out);
        if (/response_format|json_object/i.test(m0b)) {
          delete b.response_format;
          out = await aiFetch(b, onDelta);
        }
      }
      if (!out.r.ok) {
        var m = aiError(out);
        if (/401|unauthorized|authentication|invalid.*(api )?key|api key.*invalid|令牌|认证失败/i.test(m)) {
          throw new Error('Key 无效（401）：' + m + '。请检查学校 Key 是否过期，或模型/地址是否配套');
        }
        if (/does not support (image|vision)|image input|vision|multimodal|不支持.*图/i.test(m)) {
          throw new Error('当前模型不支持图片输入，请换一个视觉模型（模型名通常含 vl / vision / 4o / gemini / claude 等）');
        }
        if (/model|not found|does not exist|404/i.test(m)) {
          throw new Error('模型或接口地址不对（当前模型：' + model + '）：' + m + '。可点「拉取模型列表」选一个');
        }
        throw new Error(m);
      }
      if (!out.j) {
        throw new Error('接口返回的不是 JSON，可能地址不是 OpenAI 兼容接口：' + String(out.text || '').slice(0, 120));
      }
      return out.j;
    }

    var got = pickContent(await send(mkBody({}), onProgress));

    /* 思考型模型（deepseek-flash / reasoner 等）会把 max_tokens 全烧在思考上，
       结果 content 为空、finish_reason=length。这里自动关掉思考再要一次。 */
    if (!got.text) {
      var j2 = null;
      try {
        j2 = await send(mkBody({ thinkingOff: true, nudge: true }), onProgress);
      } catch (e3) {
        var em = (e3 && e3.message) || '';
        if (/thinking|unknown|unrecognized|unsupported|invalid.*param|extra.*field|not allowed/i.test(em)) {
          try {
            j2 = await send(mkBody({ nudge: true }), onProgress);
          } catch (e4) { j2 = null; }
        }
      }
      if (j2) {
        var g2 = pickContent(j2);
        if (g2.text) got = g2;
      }
    }

    var s = String(got.text || '').trim();
    if (!s && got.reasoning) {
      /* 极端情况：模型把 JSON 写进了思考内容里，能捞就捞 */
      var ra = got.reasoning.indexOf('{'), rb = got.reasoning.lastIndexOf('}');
      if (ra >= 0 && rb > ra) s = got.reasoning.slice(ra, rb + 1).trim();
    }
    if (!s) {
      var why = got.finish === 'length'
        ? '思考已经把 max_tokens 用光了，没来得及写正文。把「思考强度」调成「关」或「低」，或一次少传几页后重试。'
        : '接口返回了空内容。请再试一次；若反复出现，换一个模型（当前 ' + model + '）。';
      throw new Error('模型没有返回正文（finish_reason=' + (got.finish || '?') + '，' +
        (usageBrief(got.usage) || '无用量信息') + '）：' + why);
    }

    s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    var parsed;
    try {
      parsed = JSON.parse(s);
    } catch (e) {
      var a = s.indexOf('{');
      var b = s.lastIndexOf('}');
      if (a >= 0 && b > a) {
        try { parsed = JSON.parse(s.slice(a, b + 1)); } catch (e2) {}
      }
      if (!parsed) {
        throw new Error(got.finish === 'length'
          ? '模型输出被截断（finish_reason=length），返回的 JSON 不完整。请减少页数（一次 4 页以内）后重试'
          : '模型返回的不是合法 JSON，可能内容太长被截断，请减少页数后重试');
      }
    }
    return parsed;
  }

  /* ---------------- 上传试卷 PDF ---------------- */
  var pdfRestored = null;   /* 换页后从本地恢复的 PDF；浏览器不让塞回 file 输入时用它兜底 */

  /* 用 XHR 上传而不用 SDK：SDK 内部走 fetch，拿不到上传进度；
     地址、请求头和 x-upsert 跟 SDK 完全一样，只是多了 onprogress。
     这样几十 MB 的卷子能看到「62% · 3.2/5.2 MB」，断了自己重试即可。 */
  function putPdf(file, path, onPct) {
    return new Promise(function (resolve, reject) {
      (async function () {
        var ss = await db.auth.getSession();
        var jwt = ss && ss.data && ss.data.session && ss.data.session.access_token;
        if (!jwt) { reject(new Error('登录已过期，请重新登录后再上传')); return; }
        var api = String((window.DADI && DADI.url) || '').replace(/\/+$/, '');
        if (!api) { reject(new Error('缺少存储地址')); return; }
        var tail = path.split('/').map(function (s) { return encodeURIComponent(s); }).join('/');
        var xhr = new XMLHttpRequest();
        xhr.open('POST', api + '/storage/v1/object/exam-pdfs/' + tail);
        xhr.setRequestHeader('authorization', 'Bearer ' + jwt);
        xhr.setRequestHeader('apikey', (window.DADI && DADI.key) || jwt);
        xhr.setRequestHeader('x-upsert', 'true');
        xhr.setRequestHeader('cache-control', 'max-age=3600');
        xhr.setRequestHeader('content-type', 'application/pdf');
        xhr.upload.onprogress = function (ev) {
          if (ev && ev.lengthComputable && onPct) onPct(ev.loaded / ev.total, ev.loaded);
        };
        xhr.onload = function () {
          if (xhr.status >= 200 && xhr.status < 300) { resolve({ path: path }); return; }
          var m = '';
          try { m = (JSON.parse(xhr.responseText) || {}).message || ''; }
          catch (e) { m = String(xhr.responseText || '').replace(/\s+/g, ' ').slice(0, 120); }
          reject(new Error('HTTP ' + xhr.status + (m ? ' · ' + m : '')));
        };
        xhr.onerror = function () { reject(new Error('网络中断')); };
        xhr.ontimeout = function () { reject(new Error('超时')); };
        xhr.onabort = function () { reject(new Error('上传被中止')); };
        xhr.send(file);
      })().catch(reject);
    });
  }

  async function uploadPdf() {
    var input = $('#cm-pdf');
    var file = (input && input.files && input.files[0]) || pdfRestored || null;
    var title = vOf('#cm-pdf-title').trim();
    var subject = vOf('#cm-pdf-subject').trim();
    var level = vOf('#cm-pdf-level');
    var kind = vOf('#cm-pdf-kind').trim() || '模拟卷';
    var date = vOf('#cm-pdf-date') || today();
    var note = vOf('#cm-pdf-note').trim();

    if (!file) { status('请先选择 PDF 文件', true); return; }
    if (!title) { status('请填试卷标题', true); return; }
    if (!subject) { status('请填科目', true); return; }
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
      status('只支持 PDF 文件', true); return;
    }
    if (file.size > 50 * 1024 * 1024) { status('文件不能超过 50 MB', true); return; }

    var ss = await db.auth.getSession();
    if (!ss || !ss.data || !ss.data.session) {
      status('登录已过期，请重新登录后再上传', true); return;
    }

    /* 同一份文件上次没传完：沿用原来的对象路径和行 id。
       这样不会在存储里留一堆半截文件，入库也是「只会成功一次」 */
    var pj = await wbGet('pdfjob', wbUid);
    var again = !!(pj && pj.path && pj.name === file.name && pj.size === file.size);
    var path = again ? pj.path : ('papers/' + Date.now() + '-' + safeName(file.name));
    var rowId = (again && pj.rowId) ? pj.rowId : ('PP-' + Date.now());
    var upJob = { at: Date.now(), name: file.name, size: file.size, path: path, rowId: rowId, offset: 0 };
    await wbPut('pdfjob', wbUid, upJob).catch(function () {});

    var mb = (file.size / 1048576).toFixed(1);
    var lastPaint = 0, lastSave = 0;
    status('正在上传 ' + file.name + '（' + mb + ' MB）' +
      (again && pj.offset ? '：上次传到 ' + Math.round(pj.offset / file.size * 100) + '%，这次重传一遍' : '') + '…');
    try {
      await putPdf(file, path, function (p, loaded) {
        upJob.offset = loaded;
        var now = Date.now();
        /* 每 3 秒把进度写一次：页面被切走时，恢复条上就能显示「上次传到 62%」 */
        if (now - lastSave > 3000) { lastSave = now; wbPut('pdfjob', wbUid, upJob).catch(function () {}); }
        if (now - lastPaint < 400) return;
        lastPaint = now;
        status('正在上传 ' + file.name + '：' + Math.round(p * 100) + '% · ' +
          (loaded / 1048576).toFixed(1) + '/' + mb + ' MB（切到别的页面也不丢，回来点一次会接着传）');
      });
    } catch (e) {
      var em = (e && e.message) || String(e);
      if (/^HTTP 4\d\d/.test(em)) {
        status('上传被存储拒绝：' + em + '。请点「环境自检」看「PDF 存储」一项', true);
        return;
      }
      status('上传断了：' + em + '。文件已存在本机，回来点一次「上传并发布」就能接着传，不用重新选文件', true);
      return;
    }
    upJob.at = Date.now(); upJob.done = true;
    await wbPut('pdfjob', wbUid, upJob).catch(function () {});

    var pub = db.storage.from('exam-pdfs').getPublicUrl(path);
    var url = pub && pub.data && pub.data.publicUrl;
    if (!url) { status('PDF 已上传但拿不到公开链接，请检查存储桶权限', true); return; }

    var row = {
      id: rowId, title: title, subject: subject, level: level, kind: kind,
      author: IS_NIUMO ? '命题人：牛魔大帝' : '命题人：林嘉潼大帝', owner_id: currentUid, duration: '120 分钟', score: '',
      date: date, note: note,
      files: [{ label: 'PDF', file: url, pages: 0, size: (file.size / 1048576).toFixed(2) + ' MB' }]
    };
    status('已上传，正在写入试卷库…');
    var ins = await db.from('papers').insert(row);
    /* 上次其实已经入库了（页面在提示前被销毁）：主键冲突就算成功，不重复发 */
    if (ins.error && !/duplicate|already exists|23505|409/i.test(ins.error.message || '')) {
      status('上传成功但入库失败：' + ins.error.message, true); return;
    }

    if (window.DADI_CONTENT) await DADI_CONTENT.reload();
    status('已发布：' + title);
    $('#cm-pdf').value = '';
    $('#cm-pdf-title').value = '';
    $('#cm-pdf-note').value = '';
    pdfRestored = null;
    await wbDel('pdfjob', wbUid);
    await wbDel('pdfpick', wbUid);
    wbSaveNow();
    await revealNewest();
  }

  /* ---------------- AI 分析 ---------------- */
  var lastAnalysis = null;

  /* 单块返回上限；合并时再放开到 60 道 */
  var MAX_ONE_CHUNK = 20;
  var MAX_ALL_CHUNKS = 60;

  function normalizeResult(res) {
    var arr = Array.isArray(res.problems)
      ? res.problems
      : (res.problem && res.problem.title ? [res.problem] : []);
    arr = arr.filter(function (p) { return p && p.title; }).slice(0, MAX_ONE_CHUNK);
    return { problems: arr, note: res.note || {} };
  }

  /* 按字数切文字，尽量切在换行/句号处，不要把一句话劈开 */
  function splitText(text, size) {
    var s = String(text == null ? '' : text);
    var out = [];
    var guard = 0;
    while (s.length > size && guard++ < 200) {
      var cut = s.lastIndexOf('\n', size);
      if (cut < size * 0.5) cut = s.lastIndexOf('。', size);
      if (cut < size * 0.5) cut = size;
      var head = s.slice(0, cut).trim();
      if (head) out.push(head);
      s = s.slice(cut).trim();
    }
    if (s.trim()) out.push(s.trim());
    return out;
  }

  /* 把「文字 + 图片」切成若干批：
     · 有图片：按 4 页一批切，相邻批重叠 1 页；文字平均挂到各批上
     · 纯文字：按 7000 字一批切 */
  function buildChunks(text, images) {
    var imgs = images || [];
    var txt = String(text == null ? '' : text).trim();
    var chunks = [];

    if (imgs.length) {
      var step = chunkSizeFor(imgs.length);
      var i = 0;
      while (i < imgs.length && chunks.length < CHUNK_MAX) {
        var end = Math.min(i + step, imgs.length);
        chunks.push({ images: imgs.slice(i, end), text: '' });
        if (end >= imgs.length) break;
        i = end - CHUNK_OVERLAP;
      }
      if (txt && chunks.length) {
        var per = Math.max(1, Math.ceil(txt.length / chunks.length));
        var segs = splitText(txt, per);
        for (var k = 0; k < chunks.length; k++) chunks[k].text = segs[k] || '';
        if (segs.length > chunks.length) {
          chunks[chunks.length - 1].text += '\n' + segs.slice(chunks.length).join('\n');
        }
      }
    } else if (txt) {
      var segs = splitText(txt, CHUNK_CHARS);
      /* 最后一段只剩几百字还单独发一次请求太浪费，并进前一段 */
      if (segs.length > 1 && segs[segs.length - 1].length < CHUNK_CHARS * 0.35) {
        var tailSeg = segs.pop();
        segs[segs.length - 1] += '\n' + tailSeg;
      }
      segs.slice(0, CHUNK_MAX).forEach(function (t) {
        chunks.push({ images: [], text: t });
      });
    }
    return chunks;
  }

  /* 合并各批结果。
     · 题目：完全按顺序拼，相邻批重叠出来的同一道题认重（标题+题干前 60 字），留解析更长的
     · 知识点：多批就分段拼，每段加【小标题】；同名小标题只出现一次 */
  function mergeChunks(list) {
    var problems = [], notes = [];
    (list || []).forEach(function (r) {
      (r.problems || []).forEach(function (p) { problems.push(p); });
      if (r.note && (r.note.title || r.note.body)) notes.push(r.note);
    });

    var seen = {}, uniq = [];
    problems.forEach(function (p) {
      var key = String(p.title || '').replace(/\s+/g, '') + '|' +
        String(p.question || '').replace(/\s+/g, '').slice(0, 60);
      if (!seen.hasOwnProperty(key)) {
        seen[key] = uniq.length;
        uniq.push(p);
        return;
      }
      var old = uniq[seen[key]];
      if (String(p.solution || '').length + String(p.answer || '').length >
          String(old.solution || '').length + String(old.answer || '').length) {
        uniq[seen[key]] = p;
      }
    });
    problems = uniq.slice(0, MAX_ALL_CHUNKS);

    var note = {};
    if (notes.length === 1) {
      note = notes[0];
    } else if (notes.length > 1) {
      var tags = [], usedHead = {};
      notes.forEach(function (n) {
        (n.tags || []).forEach(function (t) { if (t && tags.indexOf(t) < 0) tags.push(t); });
      });
      var body = notes.map(function (n) {
        var head = String(n.title || '').trim();
        var b = String(n.body || '').trim();
        if (!b) return '';
        /* 同名小标题只加一次，免得合并后出现一串重复的【概率论基础】 */
        if (!head || usedHead[head]) return b;
        usedHead[head] = 1;
        return '【' + head + '】\n' + b;
      }).filter(Boolean).join('\n\n');
      note = {
        title: notes[0].title || '知识点整理',
        tags: tags.slice(0, 8),
        summary: notes[0].summary || '',
        body: body
      };
    }
    return { problems: problems, note: note };
  }

  /* 分块整理主流程：一块一块请求，某块失败重试一次，最后合并。
     只要有一块成功就返回结果，并把失败的批次一起报上去。 */
  async function analyzeChunks(text, target, subject, level, images, extra, onProgress, job, onSlot) {
    /* 有 job：沿用上次的切块计划和已经跑完的批次，只补没跑完的那些。
       所以「换页 / 关页再回来」不会把前 3 批的 AI 结果白白扔掉。 */
    var chunks = (job && job.chunks && job.chunks.length) ? job.chunks : buildChunks(text, images);
    if (!chunks.length) throw new Error('没有可用材料');
    var slots = (job && job.slots && job.slots.length === chunks.length) ? job.slots : [];
    while (slots.length < chunks.length) slots.push(null);

    /* 已完成的批次里出过的题名，续跑时照样要带上，不然重叠那页会重复出题 */
    var prevTitles = [];
    for (var q = 0; q < slots.length; q++) {
      if (slots[q] && slots[q].ok && slots[q].ok.problems) {
        slots[q].ok.problems.forEach(function (p) { if (p && p.title) prevTitles.push(p.title); });
      }
    }

    var single = chunks.length === 1;
    var netBreak = -1, netMsg = '';
    for (var i = 0; i < chunks.length; i++) {
      if (slots[i]) continue;                    /* 这一批上次已经跑完了 */
      if (jobStop) break;
      var c = chunks[i];
      var scope = single ? '' : ('这是整份材料的第 ' + (i + 1) + '/' + chunks.length + ' 批，本批只有 ' +
        (c.images.length ? (c.images.length + ' 页图片') : '一段文字') + '。' +
        '只整理本批出现的题目/知识点，不要提及、也不要补全其他批次的内容；' +
        '本批正好被截断的那道题照常整理，解析写本批能看清的部分就行。');
      /* 相邻批有一页重叠，把前面已出的题名告诉它，比事后去重靠谱 */
      if (!single && prevTitles.length) {
        scope += '前面批次已经整理过这些题目，不要重复输出：' +
          prevTitles.map(function (t) { return String(t).slice(0, 40); }).join('；') + '。';
      }
      var me = i + 1, tot = chunks.length;
      var fire = async function () {
        return await callDeepSeek(c.text, target, subject, level, c.images, extra,
          function (acc, meta) {
            if (onProgress) onProgress(acc, { chunk: me, total: tot, done: countSlots(job) });
          }, scope);
      };
      try {
        slots[i] = { ok: normalizeResult(await fire()) };
      } catch (e1) {
        try {
          slots[i] = { ok: normalizeResult(await fire()) };
        } catch (e2) {
          netMsg = (e2 && e2.message) || String(e2);
          slots[i] = { fail: { chunk: me, msg: netMsg } };
          /* 断网 / 超时这类失败：后面的批次大概率也通不了，
             继续试只会把每一批都等 180 秒再判死，还把没跑的批次一起作废 */
          if (isNetErr(netMsg)) netBreak = i;
        }
      }
      var brokeHere = (netBreak === i) && chunks.length > 1;
      if (brokeHere) slots[i] = null;          /* 这一批留空，回来才能重跑 */
      var got = slots[i];
      if (got && got.ok && got.ok.problems) {
        got.ok.problems.forEach(function (p) { if (p && p.title) prevTitles.push(p.title); });
      }
      /* 每跑完一批立刻落盘：页面随时可能被切走，落一次就少丢一批 */
      if (onSlot) { try { await onSlot(slots); } catch (e3) {} }
      if (brokeHere) break;
    }

    var left = 0;
    for (var z2 = 0; z2 < slots.length; z2++) if (!slots[z2]) left++;
    if (netBreak >= 0 && left > 0 && chunks.length > 1) {
      var okN = 0;
      for (var z3 = 0; z3 < slots.length; z3++) if (slots[z3] && slots[z3].ok) okN++;
      throw new Error('AI 连接断了：第 ' + (netBreak + 1) + '/' + chunks.length + ' 批跑不下去（' + netMsg + '）。' +
        (okN
          ? '已完成的 ' + okN + ' 批都存好了，网络好了点一次「交给 AI 分析」就只补剩下的 ' + left + ' 批，前面的不重做'
          : '材料还在，网络好了点一次「交给 AI 分析」重新开始'));
    }

    var parts = [], failed = [];
    for (var k = 0; k < slots.length; k++) {
      if (slots[k] && slots[k].ok) parts.push(slots[k].ok);
      else if (slots[k] && slots[k].fail) failed.push(slots[k].fail);
    }
    if (!parts.length) {
      /* 只有一批就直接报它自己的错：加个「分 1 批整理，全部失败」纯属添乱 */
      if (chunks.length === 1 && failed[0]) throw new Error(failed[0].msg);
      throw new Error('分 ' + chunks.length + ' 批整理，全部失败：' +
        (failed[0] ? failed[0].msg : '未知错误'));
    }
    var merged = mergeChunks(parts);
    merged.totalChunks = chunks.length;
    merged.doneChunks = parts.length;
    merged.failedChunks = failed;
    return merged;
  }

  /* 这次要整理的材料长什么样。只用来判断「和上次是不是同一份材料」：
     一样就接着上次的批次跑，不一样就重开一个任务。 */
  function jobSig(text, target, subject, level, extra) {
    var keys = attachments.map(function (a) { return a.key + '|' + a.name; }).join(',');
    var s = String(text || '');
    return [target, level, subject, extra, keys, s.length, s.slice(0, 160)].join('\u0001');
  }

  /* 桌面版：跑 AI 的时候别让电脑睡（一睡网络就断）。
     浏览器版没有 DADI_KEEP，静默跳过；只能靠状态栏那句提示 */
  function keepAwake(on) {
    try { if (window.DADI_KEEP && DADI_KEEP.set) DADI_KEEP.set(!!on); } catch (e) {}
  }

  async function analyze() {
    var text = vOf('#cm-text').trim();
    var target = vOf('#cm-target');
    var subject = vOf('#cm-subject').trim();
    var level = vOf('#cm-level');
    /* 可选提示词：只整理某几题、不要答案、只取某一节……留空就走默认规则 */
    var extra = vOf('#cm-note').trim();

    if (!text && !attachments.length) {
      status('请粘贴题目，或添加 PDF / 截图', true); return;
    }
    if (!getKey()) { status('请先在大帝端填入 API Key', true); return; }
    var btn = $('#cm-analyze');
    if (btn && btn.disabled) return;      /* 已经在跑了，别叠第二次 */
    if (RUNNING) return;                  /* 页面上还有另一个入口在跑，别并发 */

    var ss = await db.auth.getSession();
    if (!ss || !ss.data || !ss.data.session) {
      status('登录已过期，请重新登录后再分析', true); return;
    }

    var sig = jobSig(text, target, subject, level, extra);
    var prev = curJob || await wbGet('jobs', wbUid);
    var job = null;
    if (prev && prev.chunks && prev.chunks.length && prev.sig === sig &&
        (Date.now() - prev.at) < JOB_TTL) {
      job = prev;                          /* 同一份材料：接着上次跑 */
    } else if (prev && countSlots(prev)) {
      /* 材料被改过了，旧进度对不上，作废；但要说一声，别让大帝以为结果还在 */
      await wbDel('jobs', wbUid);
      curJob = null;
      status('材料变了，上次那 ' + countSlots(prev) + ' 批的进度已作废，重新开始整理…', true);
    }

    var tempPaths = [];
    var stage = '读取文件 / 临时上传';
    var keepTemp = false;
    var tick = null;
    var t0 = Date.now();
    RUNNING = true;
    keepAwake(true);
    btn.disabled = true; btn.textContent = '分析中…';
    jobStop = false;
    try {
      var pack = { images: [], truncated: false };
      if (job) {
        /* 图片上次已经传到临时目录了，直接复用，不再把 PDF 逐页转一遍 */
        tempPaths = job.tempPaths || [];
        pack.images = job.images || [];
        pack.truncated = !!job.truncated;
      } else {
        pack = await prepareImages();
        tempPaths = pack.tempPaths || [];
        if (attachments.length && !pack.images.length) {
          throw new Error('没有读到可识别的页面，请换一个 PDF 或截图');
        }
        var plan = buildChunks(text, pack.images);
        job = {
          id: 'j' + Date.now(), at: Date.now(), uid: wbUid, sig: sig, tries: 0,
          target: target, subject: subject, level: level, extra: extra, raw: text,
          images: pack.images || [], chunks: plan, slots: [], tempPaths: tempPaths,
          truncated: !!pack.truncated
        };
        for (var z = 0; z < plan.length; z++) job.slots.push(null);
      }
      job.tries = (job.tries || 0) + 1;
      curJob = job;
      await saveJob(job);

      var doneN = countSlots(job), totN = job.chunks.length;
      if (doneN && doneN < totN) {
        status('接着上次的进度：' + doneN + '/' + totN + ' 批已完成（' + agoText(job.at) + '），只补剩下的 ' + (totN - doneN) + ' 批…');
      } else if (pack.truncated) {
        status('文件较多，只识别前 ' + MAX_IMAGES + ' 页/张' +
          (totN > 1 ? '，分 ' + totN + ' 批整理' : '') + '；剩下的请再传一次');
      } else if (totN > 1) {
        status('材料分 ' + totN + ' 批逐块整理（每批约 ' + chunkSizeFor(pack.images.length) + ' 页），' +
          '一块一块来，比一次全塞进去稳得多…');
      } else {
        status('AI 正在识别并整理…（内容多时会久一些，下面会一直显示生成进度）');
      }
      stage = 'AI 接口请求';
      /* 流式进度：以前是一条 300 秒死线，长知识点必被掐；现在只看「还有没有在吐字」 */
      var fmtDur = function (s) {
        s = Math.max(0, Math.round(s));
        if (s < 60) return s + ' 秒';
        var m = Math.floor(s / 60), x = s % 60;
        if (m < 60) return m + ' 分' + (x ? x + ' 秒' : '');
        return Math.floor(m / 60) + ' 小时 ' + (m % 60) + ' 分';
      };
      var CUR = { chunk: 0, total: totN, done: doneN || 0, n: 0, last: Date.now() };
      var lastPaint = 0;
      var onProg = function (acc, meta) {
        CUR.last = Date.now();
        CUR.n = String(acc || '').length;
        if (meta) {
          CUR.chunk = meta.chunk || CUR.chunk;
          CUR.total = meta.total || CUR.total;
          if (meta.done) CUR.done = Math.max(CUR.done, meta.done);
        }
        var now = Date.now();
        if (now - lastPaint < 600) return;
        lastPaint = now;
        var at = (CUR.total > 1) ? ('第 ' + CUR.chunk + '/' + CUR.total + ' 批 · 本批已出 ') : '已出 ';
        status('AI 正在生成…' + at + CUR.n + ' 字 · 已用 ' + fmtDur((now - t0) / 1000) +
          '（切到别的标签页会接着跑，别让电脑睡眠）');
      };
      /* 心跳：模型思考时可能几十秒不吐字，这里每 5 秒把"还活着"写出来。
         大帝离开一会儿回来，一眼能分清是还在跑、还是断在半路。 */
      tick = setInterval(function () {
        if (document.hidden) return;         /* 后台不画，省电 */
        var now = Date.now();
        var sec = (now - t0) / 1000;
        var idle = (now - CUR.last) / 1000;
        var head = (CUR.total > 1) ? ('第 ' + (CUR.chunk || 1) + '/' + CUR.total + ' 批') : '单批';
        var eta = '';
        if (CUR.total > 1 && CUR.done > 0 && CUR.done < CUR.total) {
          eta = ' · 按这速度还要约 ' + fmtDur((sec / CUR.done) * (CUR.total - CUR.done));
        }
        status('AI 正在跑：' + head + ' · 已用 ' + fmtDur(sec) + ' · ' +
          (idle < 8 ? '正在出字' : (fmtDur(idle) + '前还有新内容')) + eta +
          '（切到别的标签页会接着跑，别让电脑睡眠）');
      }, 5000);
      var norm = await analyzeChunks(text, target, subject, level, pack.images, extra, onProg, job,
        async function (slots) { job.slots = slots; await saveJob(job); });
      var used = Math.max(1, Math.round((Date.now() - t0) / 1000));
      lastAnalysis = {
        problems: norm.problems, note: norm.note,
        subject: subject, level: level, raw: text, imageCount: pack.images.length, extra: extra
      };
      renderPreview();
      /* 先把结果落进草稿，再删任务：万一正好在这一秒被切走，回来还能看到预览 */
      await wbSaveNow();
      await dropJob();
      paintResume('', false);          /* 跑完了，别留着「接着跑」的条子 */
      var byBatch = (norm.totalChunks > 1)
        ? '，分 ' + norm.doneChunks + '/' + norm.totalChunks + ' 批'
        : '';
      var tail = '';
      if (norm.failedChunks && norm.failedChunks.length) {
        tail = '；第 ' + norm.failedChunks.map(function (f) { return f.chunk; }).join('、') +
          ' 批失败已跳过，可以单独再传那几页';
      }
      status('分析完成（' + used + ' 秒' + byBatch + '）：' + norm.problems.length + ' 道题' +
        (norm.note && norm.note.title ? '、1 章知识点' : '') +
        (pack.truncated ? '（文件已截断，请分批核对）' : '') + tail + '，请核对后发布', !!tail);
    } catch (e) {
      var msg = e && e.message ? e.message : String(e);
      if (/failed to fetch|networkerror|load failed/i.test(msg) && msg.indexOf('AI 连接断了') < 0) {
        msg = '网络请求失败（' + stage + '）：' + msg +
          '。请点「环境自检」看「接口」「AI 接口」「图片外链」三项。';
      }
      if (jobStop) {
        /* 大帝自己点了「清空工作台」，别再报成失败 */
        if (job) await dropJob();
        status('已停止：工作台已清空');
        return;
      }
      /* 已经跑完几批的：任务和临时图都留着，回到这个页面自动接着跑 */
      if (job && countSlots(job) > 0 && countSlots(job) < (job.chunks || []).length) {
        keepTemp = true;
        job.at = Date.now();
        await saveJob(job);
        if (/连接断了/.test(msg)) paintPauseBar(job);
        if (msg.indexOf('都存好了') < 0) {
          msg += '（已完成的 ' + countSlots(job) + ' 批已存好，回来点一次「交给 AI 分析」就接着跑）';
        }
      } else if (job) {
        await dropJob();
      }
      status((/连接断了/.test(msg) ? '分析中断：' : '分析失败：') + msg, true);
    } finally {
      if (tick) { clearInterval(tick); tick = null; }
      if (tempPaths.length && !keepTemp && db) {
        try { await db.storage.from('exam-pdfs').remove(tempPaths); } catch (e2) {}
      }
      RUNNING = false;
      keepAwake(false);
      btn.disabled = false; btn.textContent = '交给 AI 分析';
      wbSaveNow();
    }
  }

  /* 预览用：换行留成 <br>，公式交给 KaTeX，别让大帝看见源码。
     ```svg 几何图直接在预览里画出来——发布前就能看出模型画错没有 */
  function pv(t) {
    var s = fixLatex(t);
    if (!s) return '';
    var figs = [];
    s = s.replace(/```svg[ \t]*\r?\n?([\s\S]*?)```/gi, function (m, code) {
      figs.push('<div class="cm-pv-fig">' + String(code || '')
        .replace(/<\s*script[\s\S]*?<\s*\/\s*script\s*>/gi, '')
        .replace(/<\s*foreignObject[\s\S]*?<\s*\/\s*foreignObject\s*>/gi, '')
        .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/javascript:/gi, '') + '</div>');
      return '\u0000' + (figs.length - 1) + '\u0000';
    });
    return esc(s).replace(/\n/g, '<br>')
      .replace(/\u0000(\d+)\u0000/g, function (m, i) { return figs[Number(i)] || ''; });
  }

  function renderPreview() {
    var box = $('#cm-preview');
    var res = lastAnalysis || {};
    var ps = res.problems || [];
    var nt = res.note || {};
    /* 题目一多，一次性把上千道题和它们的公式全塞进 DOM 会卡死：
       这里先只铺首屏的十几道，剩下的点一下再分帧补进来。 */
    pvRows = ps.map(function (p, i) {
      return '<div class="cm-pv"><h4>妙题 ' + (i + 1) + ' · ' + pv(p.title) + '</h4>' +
        '<p class="cm-pv-meta">标签：' + esc((p.tags || []).join('、')) + '　难度：' + esc(p.difficulty || 3) + '</p>' +
        (p.question ? '<p><b>题干</b><br>' + pv(p.question) + '</p>' : '') +
        '<p><b>答案</b><br>' + pv(p.answer || '') + '</p>' +
        '<p><b>解析</b><br>' + pv(p.solution || '') + '</p></div>';
    });
    pvTail = nt.title
      ? ('<div class="cm-pv"><h4>妙知识点 · ' + pv(nt.title) + '</h4>' +
        '<p class="cm-pv-meta">' + pv(nt.summary || '') + '</p>' +
        '<p>' + pv(nt.body || '') + '</p></div>')
      : '';
    pvShown = 0;
    box.innerHTML = '';
    if (!pvRows.length && !pvTail) {
      box.innerHTML = '<div class="adm-empty">模型没有返回可发布内容。</div>';
    } else {
      pvFill(PV_FIRST);
    }
    $('#cm-publish').style.display = (pvRows.length || pvTail) ? 'inline-block' : 'none';
    $('#cm-publish').textContent = ps.length > 1 ? ('确认发布（' + ps.length + ' 道题）') : '确认发布';
  }

  /* 往预览里补 n 道：只对**新加的这一小段**排版公式，
     已排好的不再重排（原来每次都对整个盒子重排，题一多就是灾难） */
  var pvRows = [], pvTail = '', pvShown = 0;
  var PV_FIRST = 12;      /* 首屏渲染多少道 */
  var PV_STEP = 8;        /* 点「展开」后每帧补多少道 */

  function pvFill(n) {
    var box = $('#cm-preview');
    if (!box) return 0;
    var more = $('#cm-pv-more');
    if (more) more.parentNode.removeChild(more);
    var end = Math.min(pvShown + n, pvRows.length);
    var html = pvRows.slice(pvShown, end).join('');
    if (end >= pvRows.length && pvTail) { html += pvTail; }
    pvShown = end;
    if (html) {
      var tmp = document.createElement('div');
      tmp.innerHTML = html;
      typesetBox(tmp);                     /* 只排这一段 */
      var frag = document.createDocumentFragment();
      while (tmp.firstChild) frag.appendChild(tmp.firstChild);
      box.appendChild(frag);
    }
    if (pvShown < pvRows.length) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn-xs cm-pv-more';
      b.id = 'cm-pv-more';
      b.textContent = '展开其余 ' + (pvRows.length - pvShown) + ' 道（已显示 ' + pvShown + '/' + pvRows.length + '）';
      box.appendChild(b);
    } else if (pvTail && pvShown >= pvRows.length && box.lastChild && box.lastChild.className === 'cm-pv-more') {
      box.removeChild(box.lastChild);
    }
    return pvShown;
  }

  /* 一次点开、分帧铺完：每帧 8 道，界面全程能滚动、能点 */
  function pvExpandAll() {
    if (pvShown >= pvRows.length) return;
    pvFill(PV_STEP);
    if (pvShown >= pvRows.length) return;
    var b = $('#cm-pv-more');
    if (b) b.textContent = '正在展开… ' + pvShown + '/' + pvRows.length;
    (window.requestAnimationFrame || setTimeout)(function () { setTimeout(pvExpandAll, 0); });
  }

  async function insertParsed(ps, nt, subject, level, sourceLabel, paperFile, rawFallback, ownerId) {
    var d = today();
    var ids = [];
    if (ps && ps.length) {
      var ts = Date.now();
      var rows = ps.map(function (p, i) {
        return {
          id: 'PR-' + ts + '-' + i,
          level: level, subject: subject, title: p.title,
          tags: p.tags || [], difficulty: Number(p.difficulty || 3),
          source: sourceLabel, added: d, updated: d, owner_id: ownerId || currentUid || null,
          paper_file: paperFile || null, paper_page: null,
          question: fixLatex(p.question || rawFallback || p.title),
          answer: fixLatex(p.answer || ''),
          solution: fixLatex(p.solution || '')
        };
      });
      var r1 = await db.from('problems').insert(rows);
      if (r1.error) throw new Error('题目发布失败：' + r1.error.message);
      ids = rows.map(function (r) { return r.id; });
    }
    if (nt && nt.title) {
      var no = 'N-' + Date.now();
      var r2 = await db.from('notes').insert({
        no: no, level: level, subject: subject, title: nt.title,
        tags: nt.tags || [], summary: fixLatex(nt.summary || ''), body: fixLatex(nt.body || ''),
        owner_id: ownerId || currentUid || null
      });
      if (r2.error) throw new Error('知识点发布失败：' + r2.error.message);
      ids.push(no);
    }
    return ids;
  }

  async function publish() {
    if (!lastAnalysis) { status('请先分析', true); return; }
    var ps = lastAnalysis.problems || [];
    var nt = lastAnalysis.note || {};
    var subject = lastAnalysis.subject || '数学';
    var level = lastAnalysis.level || 'college';

    if (!ps.length && !(nt && nt.title)) { status('没有可发布的内容', true); return; }

    status('正在发布…');
    try {
      await insertParsed(
        ps, nt, subject, level,
        IS_NIUMO ? '命题人：牛魔大帝' : '命题人：林嘉潼大帝',
        null, lastAnalysis.raw, currentUid
      );
    } catch (e) {
      status(e.message, true);
      return;
    }

    if (window.DADI_CONTENT) await DADI_CONTENT.reload();
    status('发布成功：' + ps.length + ' 道题' + (nt && nt.title ? '、1 章知识点' : '') + '，前台已可见');
    $('#cm-text').value = '';
    if ($('#cm-note')) $('#cm-note').value = '';
    $('#cm-files').value = '';
    attachments = [];
    renderFiles();
    $('#cm-preview').innerHTML = '';
    $('#cm-publish').style.display = 'none';
    lastAnalysis = null;
    /* 发布完这份材料就用掉了：草稿跟着清掉，别让下次进来又恢复一份已经发过的 */
    await wbDel('files', wbUid);
    await wbSaveNow();
    await revealNewest();
  }

  async function acceptTribute(t) {
    if (!t || !t.id) throw new Error('奏折数据不完整');
    var target = t.kind === 'note' ? 'note' : 'problem';
    var files = Array.isArray(t.files) ? t.files : [];
    var images = [];
    var tempPaths = [];
    try {
      for (var i = 0; i < files.length; i++) {
        var f = files[i];
        if (!f || !f.url) continue;
        var isImg = /^image\//i.test(f.type || '') || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(f.url);
        if (isImg) {
          images.push({ name: f.label || ('图' + (i + 1)), url: f.url });
          continue;
        }
        var resp = await fetch(f.url);
        if (!resp.ok) throw new Error('下载进贡文件失败（HTTP ' + resp.status + '）：' + (f.label || ''));
        var blob = await resp.blob();
        var file = new File([blob], f.label || ('tribute-' + i + '.pdf'), { type: 'application/pdf' });
        /* 同样边渲染边上传，进贡一份几十页也不至于卡死 */
        await pdfToImages(file, Math.max(1, MAX_IMAGES - images.length), async function (im, idx, tot) {
          status('正在处理进贡文件第 ' + idx + '/' + tot + ' 页…');
          var up = await uploadTempImage(im.dataUrl, im.name);
          images.push({ name: im.name, url: up.url });
          tempPaths.push(up.path);
        });
      }
      if (!files.length && !String(t.raw_text || '').trim()) {
        throw new Error('奏折没有文字也没有文件');
      }
      /* 进贡时填的「说明」也捎给模型：进贡人写「只要第 2 题」就照办，写别的就忽略 */
      var tNote = String(t.note || '').trim();
      var tExtra = tNote ? '（进贡人随材料写的说明，和整理任务相关就照办，无关可忽略）' + tNote : '';
      var tA = Date.now();
      var lastA = 0;
      var onProgA = function (acc, meta) {
        var now = Date.now();
        if (now - lastA < 500) return;
        lastA = now;
        var at = (meta && meta.total > 1) ? ('第 ' + meta.chunk + '/' + meta.total + ' 批 · ') : '';
        status('正在整理进贡材料…' + at + '本批已出 ' + String(acc || '').length + ' 字 · 已用 ' +
          Math.max(1, Math.round((now - tA) / 1000)) + ' 秒');
      };
      var norm = await analyzeChunks(t.raw_text || '', target, t.subject || '数学', t.level || 'college',
        images, tExtra, onProgA);
      /* 有批次失败就先不接纳：宁可让进贡重来，也别把缺页的内容当成完整的发出去 */
      if (norm.failedChunks && norm.failedChunks.length) {
        throw new Error('第 ' + norm.failedChunks.map(function (f) { return f.chunk; }).join('、') +
          ' 批没整理成功：' + norm.failedChunks[0].msg + '。请稍后再点一次「接纳」');
      }
      if (target === 'problem' && !norm.problems.length) throw new Error('AI 没有整理出题目');
      if (target === 'note' && !(norm.note && norm.note.title)) throw new Error('AI 没有整理出知识点');
      var ids = await insertParsed(
        target === 'problem' ? norm.problems : [],
        target === 'note' ? norm.note : {},
        t.subject || '数学', t.level || 'college',
        '命题人：牛魔大帝',
        files[0] && files[0].url ? files[0].url : null,
        t.raw_text || '', t.owner_id
      );
      var u = await db.from('tributes').update({
        status: 'accepted',
        accepted_at: new Date().toISOString(),
        result_ids: ids
      }).eq('id', t.id);
      if (u.error) throw new Error('发布成功，但更新奏折状态失败：' + u.error.message);
      if (window.DADI_CONTENT) await DADI_CONTENT.reload();
      return ids;
    } finally {
      if (tempPaths.length) {
        try { await db.storage.from('exam-pdfs').remove(tempPaths); } catch (e) {}
      }
    }
  }

  /* ---------------- 我的作品 / 已发布内容 ---------------- */
  /* 牛魔端和大帝端共用这一张表：
     · 牛魔只列 owner_id = 自己的，能编辑，不能删
     · 大帝列全部，能编辑也能删
     三类内容（妙题 / 知识点 / 文档）先分类再分页，页面高度固定，不会越堆越长 */
  async function loadContentList() {
    var box = $('#cm-list');
    if (!box) return;

    function pick(table, cols, orderCol, asc) {
      var b = db.from(table).select(cols, { count: 'exact' });
      if (IS_NIUMO) b = b.eq('owner_id', currentUid);
      /* 1000 是 PostgREST 的默认上限；内容量远小于它，一次全取回来在前端分页 */
      return b.order(orderCol, { ascending: !!asc }).limit(1000);
    }

    var p = await pick('problems', 'id,title,added,updated,owner_id,level,subject,section', 'id', false);
    /* section 是 12 号 SQL 才有的列；没跑过就退回不查它，列表照样能用 */
    if (p.error && /section/i.test(p.error.message || '')) {
      p = await pick('problems', 'id,title,added,updated,owner_id,level,subject', 'id', false);
    }
    if (p.error && /owner_id|column.*does not exist|schema cache/i.test(p.error.message || '')) {
      box.innerHTML = '<div class="adm-empty">请先在 Supabase 执行 10_牛魔可发布和修改自己的内容.sql（给内容加作者归属）。</div>';
      return;
    }

    var n = await pick('notes', 'no,level,title,subject,owner_id,created_at', 'no', false);
    var pp = await pick('papers', 'id,title,date,owner_id', 'date', false);

    var rows = [];
    /* at 只用来排序：知识点那列显示的是科目，拿它当日期排会把知识点全挤到最前面 */
    (p.data || []).forEach(function (r) {
      var lv = r.level || 'college';
      var sub = r.subject || '';
      rows.push({ type: '妙题', title: r.title,
        /* 日期 + 章节名：删题时一眼能认出是哪一章的 */
        meta: [r.updated || r.added, sub].filter(Boolean).join(' · '),
        at: r.updated || r.added,
        table: 'problems', id: r.id, level: lv,
        chap: lv + '|' + sub, section: r.section || '', owner: r.owner_id });
    });
    (n.data || []).forEach(function (r) {
      rows.push({ type: '知识点', title: r.title, meta: r.subject,
        at: String(r.created_at || '').slice(0, 10),
        table: 'notes', id: r.no, level: r.level || 'college', owner: r.owner_id });
    });
    (pp.data || []).forEach(function (r) {
      rows.push({ type: '文档', title: r.title, meta: r.date, at: r.date,
        table: 'papers', id: r.id, level: '', owner: r.owner_id });
    });
    /* 每一类内部按日期倒序，最近改过的排最上面 */
    rows.sort(function (a, b) {
      var d = String(b.at || '').localeCompare(String(a.at || ''));
      if (d) return d;
      return String(a.meta || '').localeCompare(String(b.meta || ''));
    });

    /* count 走的是 Content-Range 头，万一服务端没给就用取回的条数兜底 */
    function cnt(x) {
      return (x.count == null) ? (x.data || []).length : x.count;
    }
    cmRows = rows;
    cmCounts = { problems: cnt(p), notes: cnt(n), papers: cnt(pp) };
    listTotal = cmCounts.problems + cmCounts.notes + cmCounts.papers;
    paintContentList();
  }

  /* 分类 chip 的容器：三个页面各带一个 #cm-list，chips 由这里按需插在它前面 */
  /* 刚发布完：切回「全部」第 1 页，保证新内容一眼能看见（否则停在别的分类里会以为没发上） */
  function revealNewest() {
    cmTab = '';
    cmChap = '';
    cmPage = 1;
    return loadContentList();
  }

  function ensureCmChips(box) {
    var el = $('#cm-chips');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'cm-chips';
    el.className = 'chips cm-chips';
    box.parentNode.insertBefore(el, box);
    return el;
  }

  /* 第二行：妙题的章节 */
  function ensureCmChaps(box) {
    var el = $('#cm-chaps');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'cm-chaps';
    el.className = 'chips cm-chaps';
    box.parentNode.insertBefore(el, box);
    return el;
  }

  var LEVEL_NAME = { junior: '初中', senior: '高中', college: '大学', other: '其他' };

  function chapLabel(key) {
    var p = String(key || '').split('|');
    var lv = p[0] || 'college';
    var name = p.slice(1).join('|');
    return (LEVEL_NAME[lv] || '其他') + ' · ' + (name || '未分类');
  }

  function pagerHtml(pages, cur) {
    var nums = [];
    for (var i = 1; i <= pages; i++) {
      if (i === 1 || i === pages || Math.abs(i - cur) <= 2) nums.push(i);
      else if (nums[nums.length - 1] !== '...') nums.push('...');
    }
    var h = '<div class="pager cm-pager">' +
      '<button type="button" data-cm-page="' + (cur - 1) + '"' + (cur <= 1 ? ' disabled' : '') + '>上一页</button>';
    nums.forEach(function (x) {
      h += x === '...'
        ? '<span class="pager-gap">…</span>'
        : '<button type="button" data-cm-page="' + x + '"' + (x === cur ? ' class="is-active"' : '') + '>' + x + '</button>';
    });
    h += '<button type="button" data-cm-page="' + (cur + 1) + '"' + (cur >= pages ? ' disabled' : '') + '>下一页</button>' +
      '<span class="pager-info">第 ' + cur + ' / ' + pages + ' 页</span></div>';
    return h;
  }

  function paintContentList() {
    var box = $('#cm-list');
    if (!box) return;
    var chips = ensureCmChips(box);

    var cnt = $('#cm-list-count');
    if (cnt) cnt.textContent = cmRows.length ? ('共 ' + listTotal + ' 条') : '';

    /* 批量入口只有大帝看得到：牛魔本来就删不了别人的东西 */
    var bulkBtn = IS_NIUMO ? null : ensureBulkToggle(box);
    if (bulkBtn) bulkBtn.hidden = !cmRows.length;
    /* 内容被删空时顺手退出批量模式（这里不调 setCmBulk，免得递归回 paintContentList） */
    if (!cmRows.length && cmBulk) {
      cmBulk = false;
      cmPick = {};
      document.body.classList.remove('cm-bulk-mode');
      var deadBar = $('#cm-bulk-bar');
      if (deadBar) deadBar.hidden = true;
      if (bulkBtn) bulkBtn.setAttribute('aria-pressed', 'false');
    }

    if (!cmRows.length) {
      chips.innerHTML = '';
      chips.hidden = true;
      box.innerHTML = '<div class="adm-empty">' + (IS_NIUMO
        ? '你还没有发表过内容。用「直接发布」发一道题，或先进贡给大帝；大帝接纳之后，作品会出现在这里，随时能编辑。'
        : '还没有内容。') + '</div>';
      return;
    }

    var tabs = [
      { k: '', name: '全部', n: cmRows.length },
      { k: 'problems', name: '妙题', n: cmCounts.problems },
      { k: 'notes', name: '知识点', n: cmCounts.notes },
      { k: 'papers', name: '文档', n: cmCounts.papers }
    ];
    /* 只有一类内容时分类条没意义，收起来 */
    var kinds = tabs.filter(function (t) { return t.k && t.n > 0; }).length;
    if (kinds > 1) {
      chips.innerHTML = tabs.map(function (t) {
        return '<button class="chip' + (cmTab === t.k ? ' is-active' : '') + '" type="button"' +
          ' data-cm-tab="' + t.k + '">' + t.name + ' <em>' + t.n + '</em></button>';
      }).join('');
      chips.hidden = false;
    } else {
      chips.innerHTML = '';
      chips.hidden = true;
      cmTab = '';
    }

    var list = cmTab ? cmRows.filter(function (r) { return r.table === cmTab; }) : cmRows;

    /* 妙题再按章节收一层：要删题时按章翻，比在一长串里上下找强 */
    var chaps = ensureCmChaps(box);
    var chapSeen = {}, chList = [];
    if (cmTab === 'problems') {
      list.forEach(function (r) {
        var k = r.chap || '';
        if (!chapSeen[k]) { chapSeen[k] = { key: k, n: 0 }; chList.push(chapSeen[k]); }
        chapSeen[k].n++;
      });
      var ord = { junior: 0, senior: 1, college: 2 };
      chList.sort(function (a, b) {
        var la = a.key.split('|')[0], lb = b.key.split('|')[0];
        var d = (ord[la] == null ? 9 : ord[la]) - (ord[lb] == null ? 9 : ord[lb]);
        if (d) return d;
        return chapLabel(a.key).localeCompare(chapLabel(b.key), 'zh');
      });
    }
    if (chList.length > 1) {
      /* 章节被删空（或改名）后原来选中的那个已经不在了，退回全部章节 */
      if (cmChap && !chapSeen[cmChap]) cmChap = '';
      chaps.innerHTML = '<button class="chip' + (cmChap ? '' : ' is-active') + '" type="button" data-cm-chap="">' +
          '全部章节 <em>' + list.length + '</em></button>' +
        chList.map(function (c) {
          return '<button class="chip' + (cmChap === c.key ? ' is-active' : '') + '" type="button"' +
            ' data-cm-chap="' + attr(c.key) + '">' + esc(chapLabel(c.key)) + ' <em>' + c.n + '</em></button>';
        }).join('');
      chaps.hidden = false;
      if (cmChap) list = list.filter(function (r) { return (r.chap || '') === cmChap; });
    } else {
      chaps.innerHTML = '';
      chaps.hidden = true;
      cmChap = '';
    }

    var pages = Math.max(1, Math.ceil(list.length / CM_PAGE));
    if (cmPage > pages) cmPage = pages;
    if (cmPage < 1) cmPage = 1;
    var start = (cmPage - 1) * CM_PAGE;
    var slice = list.slice(start, start + CM_PAGE);

    if (!list.length) {
      cmSlice = [];
      box.innerHTML = '<div class="adm-empty">' +
        (cmChap ? '「' + esc(chapLabel(cmChap)) + '」下已经没有题目了，换个章节看看。' : '这一类里还没有内容。') +
        '</div>';
      paintBulkBar();
      return;
    }

    cmSlice = slice;
    box.innerHTML = '<div class="cm-list-scroll"><table class="adm' + (cmBulk ? ' is-bulk' : '') + '">' +
      '<thead><tr>' + (cmBulk ? '<th class="cm-pickth"></th>' : '') +
      '<th>类型</th><th>标题</th><th>日期/科目</th><th>操作</th></tr></thead><tbody>' +
      slice.map(function (r) {
        var mine = !r.owner || r.owner === currentUid;
        var key = cmKey(r);
        var on = cmBulk && !!cmPick[key];
        var ops = '';
        /* 批量模式下把单条按钮收起来，只留勾选，免得多点一下删错东西 */
        if (!cmBulk) {
          /* 编辑：自己的（或没记归属的）才给按钮；大帝端不判断 */
          if (!IS_NIUMO || mine) {
            ops += '<button class="btn-xs" data-cm-edit="' + esc(r.table) + '" data-cm-id="' + esc(r.id) +
              '" data-cm-level="' + esc(r.level) + '">编辑</button>';
          }
          if (!IS_NIUMO) {
            ops += '<button class="btn-xs danger" data-cm-del="' + esc(r.table) + '" data-cm-id="' + esc(r.id) +
              '" data-cm-level="' + esc(r.level) + '">删除</button>';
          }
        }
        return '<tr data-cm-row="' + attr(key) + '"' + (on ? ' class="is-picked"' : '') + '>' +
          (cmBulk ? '<td class="cm-picktd"><button class="pick" type="button" aria-pressed="' + (on ? 'true' : 'false') +
            '" aria-label="选中 ' + esc(r.title) + '"></button></td>' : '') +
          '<td>' + esc(r.type) + '</td><td>' + esc(r.title) + '</td><td>' + esc(r.meta || '—') +
          '</td><td>' + (ops || '<span class="cm-readonly">' + (cmBulk ? '—' : '只读') + '</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (pages > 1 ? pagerHtml(pages, cmPage) : '');
    paintBulkBar();
  }

  /* ---------------- 已发布内容：批量管理（大帝专属） ---------------- */
  /* 勾选键：三张表的主键不一样（知识点是 level+no），拼在一起才不会撞 */
  function cmKey(r) {
    return (r.table || '') + '|' + (r.level || '') + '|' + String(r.id);
  }

  /* 入口挂在「已发布内容」标题行右边，不额外占一行 */
  function ensureBulkToggle(box) {
    var el = $('#cm-bulk-toggle');
    if (el) return el;
    el = document.createElement('button');
    el.type = 'button';
    el.id = 'cm-bulk-toggle';
    el.className = 'cm-bulk-toggle';
    el.setAttribute('aria-pressed', 'false');
    el.textContent = '批量管理';
    /* 必须挂到「已发布内容」这一行的 h4 上：同一张卡里上面还有「上传试卷」的 h4，
       直接 querySelector('h4') 会抓错，所以从 #cm-list 往前找最近的同容器 h4 */
    var h = null, sib = box.previousElementSibling;
    while (sib) {
      if (sib.tagName === 'H4') { h = sib; break; }
      sib = sib.previousElementSibling;
    }
    if (h) { h.classList.add('cm-list-head'); h.appendChild(el); }
    else if (box.parentNode) box.parentNode.insertBefore(el, box);
    return el;
  }

  /* 底部那条和妙题页共用一套样式，这里只在需要时插进 body */
  function ensureBulkBar() {
    var el = $('#cm-bulk-bar');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'cm-bulk-bar';
    el.className = 'bulk-bar';
    el.hidden = true;
    el.innerHTML = '<span class="bulk-count" id="cm-bulk-count">点一行即可选中</span>' +
      '<span class="bulk-ops">' +
        '<button class="bulk-btn" id="cm-bulk-page" type="button">全选本页</button>' +
        '<button class="bulk-btn" id="cm-bulk-clear" type="button">清空</button>' +
        '<button class="bulk-btn is-del" id="cm-bulk-del" type="button" disabled>删除所选</button>' +
        '<button class="bulk-btn is-exit" id="cm-bulk-exit" type="button">退出</button>' +
      '</span>';
    document.body.appendChild(el);
    return el;
  }

  function paintBulkBar() {
    var bar = $('#cm-bulk-bar');
    if (!bar) return;
    if (!cmBulk) { bar.hidden = true; return; }
    bar.hidden = false;
    var n = Object.keys(cmPick).length;
    var c = $('#cm-bulk-count');
    if (c) c.innerHTML = n ? ('已选 <b>' + n + '</b> 条') : '点一行即可选中';
    var go = $('#cm-bulk-del');
    if (go) {
      go.disabled = !n;
      go.textContent = n ? ('删除所选（' + n + '）') : '删除所选';
    }
    var pg = $('#cm-bulk-page');
    if (pg) {
      var all = cmSlice.length > 0 && cmSlice.every(function (r) { return cmPick[cmKey(r)]; });
      pg.textContent = all ? '取消本页' : '全选本页';
    }
  }

  function setCmBulk(on) {
    cmBulk = !!on;
    cmPick = {};
    document.body.classList.toggle('cm-bulk-mode', cmBulk);
    var btn = $('#cm-bulk-toggle');
    if (btn) btn.setAttribute('aria-pressed', cmBulk ? 'true' : 'false');
    ensureBulkBar();
    paintContentList();
    paintBulkBar();
  }

  function togglePick(key) {
    if (cmPick[key]) {
      delete cmPick[key];
    } else {
      var hit = null;
      for (var i = 0; i < cmSlice.length; i++) {
        if (cmKey(cmSlice[i]) === key) { hit = cmSlice[i]; break; }
      }
      if (!hit) return;
      cmPick[key] = hit;
    }
    paintContentList();
  }

  function cmPickPage() {
    if (!cmSlice.length) return;
    var all = cmSlice.every(function (r) { return cmPick[cmKey(r)]; });
    cmSlice.forEach(function (r) {
      if (all) delete cmPick[cmKey(r)];
      else cmPick[cmKey(r)] = r;
    });
    paintContentList();
  }

  async function cmBulkDelete() {
    var keys = Object.keys(cmPick);
    if (!keys.length) return;
    var by = { problems: [], notes: [], papers: [] };
    keys.forEach(function (k) {
      var r = cmPick[k];
      if (r && by[r.table]) by[r.table].push(r);
    });
    var parts = [];
    if (by.problems.length) parts.push('妙题 ' + by.problems.length + ' 道');
    if (by.notes.length) parts.push('知识点 ' + by.notes.length + ' 条');
    if (by.papers.length) parts.push('文档 ' + by.papers.length + ' 份');
    var total = keys.length;
    /* 删库不可逆：先说清删几条、都是什么，再让大帝点确认 */
    if (!confirm('确认删除这 ' + total + ' 条内容？\n' + parts.join('、') + '\n\n删除后不可恢复。')) return;

    var done = 0, fail = 0, errMsg = '';
    async function run(q, sel, n) {
      if (q && typeof q.select === 'function') q = q.select(sel);
      var r = await q;
      if (r && r.error) { fail++; errMsg = errMsg || r.error.message; return; }
      done += (r && Array.isArray(r.data)) ? r.data.length : n;
    }
    if (by.problems.length) {
      await run(db.from('problems').delete().in('id', by.problems.map(function (r) { return r.id; })),
        'id', by.problems.length);
    }
    if (by.papers.length) {
      await run(db.from('papers').delete().in('id', by.papers.map(function (r) { return r.id; })),
        'id', by.papers.length);
    }
    /* 知识点主键是 (level, no)，只能按学段分组删 */
    if (by.notes.length) {
      var groups = {};
      by.notes.forEach(function (r) {
        var lv = r.level || 'college';
        (groups[lv] = groups[lv] || []).push(r.id);
      });
      for (var lv in groups) {
        await run(db.from('notes').delete().in('no', groups[lv]).eq('level', lv), 'no', groups[lv].length);
      }
    }

    cmPick = {};
    if (window.DADI_CONTENT) { try { await DADI_CONTENT.reload(); } catch (e) {} }
    await loadContentList();
    status(fail ? ('删除出错了：' + errMsg) : ('已删除 ' + done + ' 条'), !!fail);
  }

  function attr(s) {
    return esc(s).replace(/"/g, '&quot;');
  }

  async function editRow(table, id, level) {
    var q = db.from(table).select('*');
    if (table === 'notes') q = q.eq('no', id).eq('level', level || 'college');
    else q = q.eq('id', id);
    var r = await q.maybeSingle();
    if (r.error || !r.data) { status('读取内容失败：' + (r.error ? r.error.message : '不存在'), true); return; }
    var row = r.data;
    /* 归属门：数据库那条 RLS 是真防线，但要等点了「保存」才报错，
       不如开弹窗时就说清楚，省得白改半天 */
    if (IS_NIUMO && row.owner_id && row.owner_id !== currentUid) {
      status('这条不是你发表的，只有作者本人或大帝能修改', true);
      return;
    }
    /* 早期导入的老内容没有 owner_id：牛魔保存时顺手认领，否则 RLS 会拒 */
    var orphan = !row.owner_id;
    var old = document.getElementById('cm-edit-overlay');
    if (old) old.parentNode.removeChild(old);

    function input(label, name, value, type) {
      return '<div class="cm-field"><label>' + label + '</label><input type="' + (type || 'text') + '" data-ef="' + name + '" value="' + attr(value || '') + '"></div>';
    }
    /* fig=true 的框（题干/答案/解析/正文）右上角带「插入图片」；
       摘要、文档说明这类短字段不用图，保持干净 */
    function area(label, name, value, fig) {
      var head = fig
        ? '<div class="cm-area-head"><label>' + label + '</label>' +
            '<button type="button" class="btn-xs" data-cm-fig="' + name + '">插入图片</button>' +
            '<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden data-cm-figfile="' + name + '">' +
          '</div>'
        : '<label>' + label + '</label>';
      return '<div class="cm-field full cm-area">' + head +
        '<textarea data-ef="' + name + '">' + esc(value || '') + '</textarea></div>';
    }
    function levelSelect(value) {
      var opts = [['junior', '初中'], ['senior', '高中'], ['college', '大学'], ['other', '其他']];
      return '<div class="cm-field"><label>学段</label><select data-ef="level">' + opts.map(function (o) {
        return '<option value="' + o[0] + '"' + (value === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></div>';
    }

    var fields = '';
    if (table === 'problems') {
      fields = input('标题', 'title', row.title) + input('科目', 'subject', row.subject) + levelSelect(row.level) +
        input('标签（逗号分隔）', 'tags', (row.tags || []).join(', ')) +
        input('难度 1–5', 'difficulty', row.difficulty, 'number') +
        area('题目', 'question', row.question, true) + area('答案', 'answer', row.answer, true) + area('解析', 'solution', row.solution, true);
    } else if (table === 'papers') {
      fields = input('标题', 'title', row.title) + input('科目', 'subject', row.subject) + levelSelect(row.level) +
        input('类型', 'kind', row.kind) + input('日期', 'date', row.date, 'date') + area('说明', 'note', row.note);
    } else {
      fields = input('标题', 'title', row.title) + input('科目', 'subject', row.subject) + levelSelect(row.level) +
        input('标签（逗号分隔）', 'tags', (row.tags || []).join(', ')) +
        area('一句话摘要', 'summary', row.summary) + area('正文', 'body', row.body, true);
    }

    var box = document.createElement('div');
    box.id = 'cm-edit-overlay';
    box.className = 'cm-modal';
    box.innerHTML = '<div class="cm-modal-box"><h3>编辑' +
      (table === 'problems' ? '妙题' : table === 'papers' ? '妙文档' : '妙知识点') +
      '</h3><div class="cm-modal-fields">' + fields + '</div>' +
      '<div class="cm-modal-actions"><button class="btn-xs" id="cm-edit-cancel" type="button">取消</button>' +
      '<button class="btn-xs primary" id="cm-edit-save" type="button">保存修改</button></div></div>';
    document.body.appendChild(box);
    function close() { if (box.parentNode) box.parentNode.removeChild(box); }
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    document.getElementById('cm-edit-cancel').addEventListener('click', close);

    /* 「插入图片」：按钮转发给隐藏的 file 选择框，选完在光标处插 ![](…)。
       每次选完把 value 清空，同一个文件才能连着插第二次 */
    box.querySelectorAll('[data-cm-fig]').forEach(function (btn) {
      var field = btn.getAttribute('data-cm-fig');
      var picker = box.querySelector('input[data-cm-figfile="' + field + '"]');
      btn.addEventListener('click', function () { if (picker) picker.click(); });
      if (!picker) return;
      picker.addEventListener('change', function () {
        var f = picker.files && picker.files[0];
        picker.value = '';
        if (f) insertFigure(box, field, f);
      });
    });

    document.getElementById('cm-edit-save').addEventListener('click', async function () {
      var btn = this;
      btn.disabled = true; btn.textContent = '保存中…';
      try {
        var payload = {};
        box.querySelectorAll('[data-ef]').forEach(function (el) {
          var k = el.getAttribute('data-ef');
          if (k === 'tags') {
            payload.tags = String(el.value || '').split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean);
          } else if (k === 'difficulty') {
            payload.difficulty = Math.max(1, Math.min(5, Number(el.value) || 3));
          } else {
            payload[k] = (/^(question|answer|solution|body|summary)$/.test(k))
              ? fixLatex(el.value)
              : el.value;
          }
        });
        if (table === 'problems') payload.updated = today();
        /* 没归属的老内容：第一次保存就认领到自己名下（见 11 号 SQL 的 claim 策略） */
        if (IS_NIUMO && orphan) payload.owner_id = currentUid;
        var uq = db.from(table).update(payload);
        if (table === 'notes') uq = uq.eq('no', id).eq('level', level || 'college');
        else uq = uq.eq('id', id);
        var u = await uq;
        if (u.error) {
          var m = u.error.message || '';
          throw new Error(/row-level|permission|policy|denied/i.test(m)
            ? '没有修改权限：这条内容不是你发表的（或作者归属是空的）。请让大帝在后台改一次，或执行 outputs/11 号 SQL 修正归属。原始信息：' + m
            : m);
        }
        close();
        status('已保存修改：' + (payload.title || ''));
        if (window.DADI_CONTENT) await DADI_CONTENT.reload();
        await loadContentList();
      } catch (e) {
        btn.disabled = false; btn.textContent = '保存修改';
        status('修改失败：' + e.message, true);
      }
    });
  }

  async function delRow(table, id, level) {
    if (!confirm('确认从数据库删除这条内容？不可撤销。')) return;
    var q = db.from(table).delete();
    if (table === 'notes') {
      q = q.eq('no', id).eq('level', level || 'college');
    } else {
      q = q.eq('id', id);
    }
    var r = await q;
    if (r.error) { status('删除失败：' + r.error.message, true); return; }
    if (window.DADI_CONTENT) await DADI_CONTENT.reload();
    status('已删除');
    await loadContentList();
  }

  async function initAiConfig() {
    if (!db) return;
    try {
      if (!getKey()) {
        var cfg = await loadSharedConfig();
        if (cfg) {
          applyConfig(cfg, '已加载大帝共享配置：' + cfg.model);
        } else if (IS_NIUMO) {
          status('还没有共享配置，请让大帝在后台保存一次；也可以自己填', true);
        }
      } else if (IS_NIUMO) {
        status('使用本机配置：' + getModel() + '（想切回共享配置就点「读取共享配置」）');
      }
    } catch (e) {
      if (IS_NIUMO) status('读取共享配置失败：' + e.message, true);
    }
  }

  /* ---------------- 模型列表 ---------------- */
  async function loadModels() {
    var key = getKey();
    if (!key) { status('请先填 Key 并保存', true); return; }
    status('正在拉取模型列表…');
    try {
      var r = await fetch(modelsEndpoint(), { headers: { 'Authorization': 'Bearer ' + key } });
      var text = '';
      try { text = await r.text(); } catch (e) {}
      var j = null;
      try { j = JSON.parse(text); } catch (e) {}
      if (!r.ok) {
        throw new Error((j && j.error && j.error.message) || text.replace(/\s+/g, ' ').slice(0, 180) || ('HTTP ' + r.status));
      }
      var arr = (j && (j.data || j.models)) || [];
      var ids = arr.map(function (m) {
        return typeof m === 'string' ? m : (m.id || m.name || m.model);
      }).filter(Boolean);
      if (!ids.length) throw new Error('接口返回里没有模型列表');
      var dl = $('#cm-model-list');
      dl.innerHTML = ids.map(function (id) { return '<option value="' + esc(id) + '"></option>'; }).join('');
      status('拉到 ' + ids.length + ' 个模型，点模型输入框选一个；图片识别请选含 vl / vision / 4o / gemini / claude 的');
    } catch (e) {
      status('拉取失败：' + e.message + '。也可以手动填模型名', true);
    }
  }

  /* ---------------- 环境自检 ---------------- */
  async function runDiag() {
    var box = $('#cm-diag-out');
    if (!box) return;
    box.style.display = 'block';
    box.textContent = '检查中…';
    var L = [];
    try {
      var me = await DADI.whoami();
      L.push('账号：' + (me.username || '?') + '　角色：' + (me.role || '?') + '　登录：' + (me.signedIn ? '是' : '否'));
      var sess = await db.auth.getSession();
      L.push('会话：' + (sess && sess.data && sess.data.session ? '有效' : '无 / 已过期'));

      var pdf = new Blob(['%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF'], { type: 'application/pdf' });
      var p1 = 'diag/' + Date.now() + '-t.pdf';
      var u1 = await db.storage.from('exam-pdfs').upload(p1, pdf, { contentType: 'application/pdf', upsert: false });
      L.push('PDF 存储：' + (u1.error ? ('失败 · ' + u1.error.message) : '正常'));
      if (!u1.error) await db.storage.from('exam-pdfs').remove([p1]);

      var c = document.createElement('canvas');
      c.width = 8; c.height = 8;
      var ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 8, 8);
      var blob = await new Promise(function (r) { c.toBlob(r, 'image/jpeg', 0.8); });
      var imgData = c.toDataURL('image/jpeg', 0.9);
      var p2 = 'diag/' + Date.now() + '-t.jpg';
      var u2 = await db.storage.from('exam-pdfs').upload(p2, blob, { contentType: 'image/jpeg', upsert: false });
      var m2 = u2.error ? (u2.error.message || '') : '';
      var imgUploaded = false;
      var imgUrl = '';
      if (u2.error && /mime|content.?type|not supported|invalid/i.test(m2)) {
        var u3 = await db.storage.from('exam-pdfs').upload(p2, blob, { contentType: 'application/pdf', upsert: false });
        L.push('图片存储：' + (u3.error ? ('失败 · ' + u3.error.message) : '兼容模式可用（建议执行 05）'));
        imgUploaded = !u3.error;
      } else {
        L.push('图片存储：' + (u2.error ? ('失败 · ' + m2) : '正常'));
        imgUploaded = !u2.error;
      }
      if (imgUploaded) {
        var pub2 = db.storage.from('exam-pdfs').getPublicUrl(p2);
        imgUrl = pub2 && pub2.data ? pub2.data.publicUrl : '';
      }

      L.push('接口：' + getBase());
      L.push('模型：' + getModel());
      var key = getKey();
      if (!key) {
        L.push('AI 接口：未填 Key');
      } else {
        try {
          var out = await aiFetch({ model: getModel(), messages: [{ role: 'user', content: 'ping' }], max_tokens: 1 });
          L.push('AI 接口：HTTP ' + out.r.status + (out.r.ok ? ' 正常' : (' · ' + aiError(out).slice(0, 160))));
          /* 流式能不能用，直接决定长内容会不会被网关的总时长掐断 */
          if (out.r.ok) {
            try {
              var outS = await aiFetch({ model: getModel(), messages: [{ role: 'user', content: 'ping' }], max_tokens: 8 }, function () {});
              L.push('流式输出：' + (outS.streamed
                ? '支持（长内容边生成边接收，不会因为总时长被掐断）'
                : (outS.r.ok ? '网关回了整包，会自动降级（超时放宽到 10 分钟）'
                  : '不支持（HTTP ' + outS.r.status + '），会自动降级到整包模式')));
            } catch (e) {
              L.push('流式输出：探测失败 · ' + e.message);
            }
          }
        } catch (e) {
          L.push('AI 接口：' + e.message);
        }
      }

      if (imgUploaded) {
        if (key && imgUrl) {
          try {
            var outImg = await aiFetch({
              model: getModel(),
              messages: [{ role: 'user', content: [
                { type: 'text', text: '只回答 OK' },
                { type: 'image_url', image_url: { url: imgUrl } }
              ] }],
              max_tokens: 10
            });
            L.push('图片外链：HTTP ' + outImg.r.status + (outImg.r.ok ? ' 正常' : (' · ' + aiError(outImg).slice(0, 160))));
          } catch (e) {
            L.push('图片外链：' + e.message);
          }
        }
        if (key) {
          try {
            var outImg2 = await aiFetch({
              model: getModel(),
              messages: [{ role: 'user', content: [
                { type: 'text', text: '只回答 OK' },
                { type: 'image_url', image_url: { url: imgData } }
              ] }],
              max_tokens: 10
            });
            L.push('图片内嵌：HTTP ' + outImg2.r.status + (outImg2.r.ok ? ' 正常' : (' · ' + aiError(outImg2).slice(0, 160))));
          } catch (e) {
            L.push('图片内嵌：' + e.message);
          }
        }
        try { await db.storage.from('exam-pdfs').remove([p2]); } catch (e) {}
      }
    } catch (e) {
      L.push('自检异常：' + (e && e.message ? e.message : String(e)));
    }
    box.textContent = L.join('\n');
  }

  /* ---------------- 工作台持久化：换页不重置，回来接着跑 ---------------- */
  /* 大帝端最费时间的三件事：PDF 逐页转图、把图传到临时目录、AI 分批判理。
     站内点一下别的页面，当前页就被整个销毁（DOM、变量、预览全没），回到大帝端只能从头再来。
     这里把「工作台」原样落进 IndexedDB（存在大帝自己的浏览器里，不占服务器）：
       · bench    表单文字、上次的分析结果、状态栏最后一句话
       · files    已选附件（图片存压缩后的 dataUrl，PDF 存原始二进制）
       · pdfpick  试卷区选中的那份 PDF
       · pdfjob   正在上传的 PDF：对象路径、行 id、已传多少字节
       · jobs     正在跑的 AI 任务：切块计划、每批结果、跑到第几批
     回来时按账号取回，并在状态栏上方显示一条「工作台没重置」。
     说明：换到别的标签页时页面本身还在跑，不受影响；只有「换页 / 关页」才会被浏览器销毁，
     所以真正保命的是这份落盘 + 断点续跑（已跑完的批次不会再花一次 AI 的钱）。 */
  var WB_DB = 'dadi-work';
  var wbDb = null;
  var wbUid = 'anon';
  var wbTimer = 0;
  var wbLastWrite = 0;
  var wbDirty = false;        /* 真的有改动才落盘，光刷状态栏不写 */
  var wbReady = false;        /* 恢复完之前绝不写盘，否则会把还没读出来的草稿覆盖成空白 */
  var curJob = null;          /* 正在跑的 AI 任务（同一时间只跑一个） */
  var jobStop = false;        /* 「清空工作台」时叫停还在跑的循环 */
  var RUNNING = false;        /* 有 analyze() 在跑；回来自动续跑时用它防重入 */
  var JOB_TTL = 90 * 60 * 1000;

  function hasBench() { return !!$('#cm-text'); }
  function vOf(sel) {
    var el = $(sel);
    return el ? String(el.value == null ? '' : el.value) : '';
  }

  function wbOpen() {
    if (wbDb) return Promise.resolve(wbDb);
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('这个浏览器不支持本地存储')); return; }
      var rq;
      try { rq = indexedDB.open(WB_DB, 1); } catch (e) { reject(e); return; }
      rq.onupgradeneeded = function () {
        var d = rq.result;
        ['bench', 'files', 'pdfpick', 'pdfjob', 'jobs'].forEach(function (n) {
          if (!d.objectStoreNames.contains(n)) d.createObjectStore(n);
        });
      };
      rq.onsuccess = function () { wbDb = rq.result; resolve(wbDb); };
      rq.onerror = function () { reject(rq.error || new Error('本地存储打不开')); };
    });
  }

  function wbGet(name, key) {
    return wbOpen().then(function (d) {
      return new Promise(function (resolve) {
        var rq;
        try { rq = d.transaction(name, 'readonly').objectStore(name).get(key); }
        catch (e) { resolve(null); return; }
        rq.onsuccess = function () { resolve(rq.result == null ? null : rq.result); };
        rq.onerror = function () { resolve(null); };
      });
    }).catch(function () { return null; });
  }

  function wbPut(name, key, val) {
    return wbOpen().then(function (d) {
      return new Promise(function (resolve, reject) {
        var tx;
        try { tx = d.transaction(name, 'readwrite'); tx.objectStore(name).put(val, key); }
        catch (e) { reject(e); return; }
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error('写不进去')); };
        tx.onabort = function () { reject(tx.error || new Error('写被中止')); };
      });
    });
  }

  function wbDel(name, key) {
    return wbOpen().then(function (d) {
      return new Promise(function (resolve) {
        try {
          var tx = d.transaction(name, 'readwrite');
          tx.objectStore(name).delete(key);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    }).catch(function () { return false; });
  }

  function agoText(ts) {
    var s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return s + ' 秒前';
    var m = Math.round(s / 60);
    if (m < 60) return m + ' 分钟前';
    var h = Math.round(m / 60);
    if (h < 24) return h + ' 小时前';
    return Math.round(h / 24) + ' 天前';
  }

  /* 表单 + 上次的分析结果 + 状态栏，一起存 */
  function wbSaveNow() {
    if (!hasBench()) return Promise.resolve(false);
    if (wbTimer) { clearTimeout(wbTimer); wbTimer = 0; }
    if (!wbReady) return Promise.resolve(false);
    var bench = {
      at: Date.now(),
      form: {
        text: vOf('#cm-text'), target: vOf('#cm-target'), subject: vOf('#cm-subject'),
        level: vOf('#cm-level'), note: vOf('#cm-note')
      },
      pdf: {
        title: vOf('#cm-pdf-title'), subject: vOf('#cm-pdf-subject'), level: vOf('#cm-pdf-level'),
        kind: vOf('#cm-pdf-kind'), date: vOf('#cm-pdf-date'), note: vOf('#cm-pdf-note')
      },
      analysis: lastAnalysis || null,
      status: LAST_STATUS || null
    };
    wbDirty = false;
    wbLastWrite = Date.now();
    return wbPut('bench', wbUid, bench).catch(function () { return false; });
  }

  /* 打字的存盘节奏：一直在打就每 0.9 秒落一次，别每敲一个字写一次。
     只有「真的改了东西」才写（mark=true）；状态栏刷进度不算改，
     否则分析时每 5 秒一条心跳都会把整份 analysis 重写进 IndexedDB。 */
  function wbTouch(mark) {
    if (!hasBench()) return;
    if (mark) wbDirty = true;
    if (wbTimer) return;
    wbTimer = setTimeout(function () { wbTimer = 0; if (wbDirty) wbSaveNow(); }, 900);
  }

  /* 附件单独存：PDF 可能有几十 MB，不能跟着每次敲键盘一起重写 */
  function wbSaveFiles() {
    if (!hasBench() || !wbReady) return Promise.resolve(false);
    var at = Date.now();
    var rows = attachments.map(function (a) {
      return {
        key: a.key, name: a.name, kind: a.kind,
        dataUrl: a.kind === 'image' ? (a.dataUrl || '') : '',
        blob: a.kind === 'pdf' ? (a.file || null) : null,
        type: (a.file && a.file.type) || '', size: (a.file && a.file.size) || 0, dropped: 0
      };
    });
    return wbPut('files', wbUid, { at: at, rows: rows }).catch(function () {
      /* 配额不够（几十 MB 的卷子很常见）：只留名字，别把整个工作台拖垮 */
      var light = rows.map(function (r) {
        return {
          key: r.key, name: r.name, kind: r.kind, dataUrl: r.dataUrl,
          blob: null, type: r.type, size: r.size, dropped: r.blob ? 1 : 0
        };
      });
      return wbPut('files', wbUid, { at: at, rows: light, light: 1 }).catch(function () {});
    });
  }

  function wbSavePdfPick() {
    var el = $('#cm-pdf');
    var f = el && el.files && el.files[0];
    if (!hasBench() || !f) return Promise.resolve(false);
    return wbPut('pdfpick', wbUid, { at: Date.now(), name: f.name, size: f.size, blob: f })
      .catch(function () { return false; });
  }

  /* ---- AI 任务：每批结果都留一份，回来只补没跑完的 ---- */
  function countSlots(j) {
    if (!j || !j.slots) return 0;
    var n = 0;
    for (var i = 0; i < j.slots.length; i++) if (j.slots[i]) n++;
    return n;
  }

  async function saveJob(j) {
    if (!j || j !== curJob) return;      /* 已经被「清空工作台」撤掉的任务不再写回来 */
    j.updated = Date.now();
    try { await wbPut('jobs', wbUid, j); } catch (e) {}
  }

  async function dropJob() {
    curJob = null;
    try { await wbDel('jobs', wbUid); } catch (e) {}
  }

  /* ---- 恢复条 ---- */
  function ensureResumeBar() {
    var bar = $('#cm-resume');
    if (bar) return bar;
    var st = $('#cm-status');
    if (!st || !st.parentNode) return null;
    bar = document.createElement('div');
    bar.className = 'cm-resume';
    bar.id = 'cm-resume';
    bar.hidden = true;
    st.parentNode.insertBefore(bar, st);
    return bar;
  }

  function paintResume(html, show) {
    var bar = ensureResumeBar();
    if (!bar) return;
    if (!show) { bar.hidden = true; bar.innerHTML = ''; return; }
    bar.innerHTML = html;
    bar.hidden = false;
  }

  function resumeHtml(txt, acts) {
    return '<span class="cm-resume-ico" aria-hidden="true">↺</span>' +
      '<span class="cm-resume-txt">' + txt + '</span>' +
      '<span class="cm-resume-act">' + (acts || '') +
      '<button class="btn-xs" id="cm-resume-drop" type="button">清空工作台</button></span>';
  }

  /* 跑到一半断网：当场把恢复条挂出来，别让大帝以为活干完了 */
  function paintPauseBar(j) {
    try {
      if (!j || !j.chunks || !j.chunks.length) return;
      var tot = j.chunks.length, done = countSlots(j);
      paintResume(resumeHtml(
        '<b>AI 任务停在半路</b>：' + done + '/' + tot + ' 批已存好，网络恢复后接着跑，前面的不重做',
        '<button class="btn-xs" id="cm-resume-run" type="button">接着跑（' + done + '/' + tot + '）</button>'
      ), true);
    } catch (e) {}
  }

  async function wbDropAll(silent) {
    jobStop = true;
    curJob = null;
    wbReady = false;
    await wbDel('bench', wbUid);
    await wbDel('files', wbUid);
    await wbDel('pdfpick', wbUid);
    await wbDel('pdfjob', wbUid);
    await wbDel('jobs', wbUid);
    attachments = [];
    lastAnalysis = null;
    pdfRestored = null;
    renderFiles();
    if ($('#cm-preview')) $('#cm-preview').innerHTML = '';
    if ($('#cm-publish')) $('#cm-publish').style.display = 'none';
    if ($('#cm-text')) $('#cm-text').value = '';
    if ($('#cm-note')) $('#cm-note').value = '';
    if ($('#cm-files')) $('#cm-files').value = '';
    if ($('#cm-pdf')) $('#cm-pdf').value = '';
    paintResume('', false);
    wbReady = true;
    if (!silent) status('工作台已清空，可以从头开始');
  }

  /* ---- 开机：把上次的工作台捡回来 ---- */
  async function wbBoot() {
    if (!hasBench()) return;
    /* 草稿按账号分库存：谁登录就看谁的。whoami 是网络请求，偶尔会失败，
       失败了就退回会话里的 user.id（本地就能拿到），别把大帝的草稿串到 anon 名下 */
    var uid = currentUid;
    if (!uid) {
      try {
        var ses = await db.auth.getSession();
        uid = ses && ses.data && ses.data.session && ses.data.session.user
          ? ses.data.session.user.id : null;
      } catch (e) {}
    }
    wbUid = uid ? String(uid) : 'anon';
    var b = await wbGet('bench', wbUid);
    var fl = await wbGet('files', wbUid);
    var pick = await wbGet('pdfpick', wbUid);
    var up = await wbGet('pdfjob', wbUid);
    var jb = await wbGet('jobs', wbUid);

    /* 一周前的草稿就别提了，省得每次进来都问「要不要恢复」 */
    if ((b && b.at && Date.now() - b.at > 7 * 86400000)) {
      await wbDropAll(true);
      return;
    }

    var bits = [], at = (b && b.at) || 0, lost = 0;

    /* ① 表单：只填空着的框，绝不覆盖大帝已经打进去的字 */
    if (b && b.form) {
      var put = function (sel, v) {
        var el = $(sel);
        if (!el || v == null || String(v) === '') return false;
        if (String(el.value || '') !== '') return false;
        el.value = String(v);
        return true;
      };
      var force = function (sel, v) {
        var el = $(sel);
        if (el && v != null && String(v) !== '') el.value = String(v);
      };
      if (put('#cm-text', b.form.text)) bits.push('文字 ' + String(b.form.text).length + ' 字');
      force('#cm-target', b.form.target);
      force('#cm-level', b.form.level);
      put('#cm-subject', b.form.subject);
      put('#cm-note', b.form.note);
    }
    if (b && b.pdf) {
      var el2 = $('#cm-pdf-title');
      if (el2 && !el2.value && b.pdf.title) el2.value = b.pdf.title;
      if ($('#cm-pdf-subject') && !$('#cm-pdf-subject').value && b.pdf.subject) $('#cm-pdf-subject').value = b.pdf.subject;
      if ($('#cm-pdf-level') && b.pdf.level) $('#cm-pdf-level').value = b.pdf.level;
      if ($('#cm-pdf-kind') && !$('#cm-pdf-kind').value && b.pdf.kind) $('#cm-pdf-kind').value = b.pdf.kind;
      if ($('#cm-pdf-date') && !$('#cm-pdf-date').value && b.pdf.date) $('#cm-pdf-date').value = b.pdf.date;
      if ($('#cm-pdf-note') && !$('#cm-pdf-note').value && b.pdf.note) $('#cm-pdf-note').value = b.pdf.note;
    }

    /* ② 附件 */
    if (fl && fl.rows && fl.rows.length) {
      var list = [];
      fl.rows.forEach(function (r) {
        if (!r) return;
        if (r.kind === 'image' && r.dataUrl) {
          list.push({ key: r.key || nextKey(), name: r.name || '截图', kind: 'image', dataUrl: r.dataUrl });
        } else if (r.kind === 'pdf') {
          if (r.blob) {
            list.push({
              key: r.key || nextKey(), name: r.name || 'PDF', kind: 'pdf',
              file: new File([r.blob], r.name || 'paper.pdf', { type: 'application/pdf' })
            });
          } else if (r.dropped) lost++;
        }
      });
      attachments = list;
      renderFiles();
      if (list.length) bits.push(list.length + ' 个文件');
      if (lost) bits.push(lost + ' 个 PDF 太大没存住');
    }

    /* ③ 上次分析出来的预览：直接能发，不用再花一次 AI 的钱 */
    if (b && b.analysis) {
      var ps = b.analysis.problems || [];
      if (ps.length || (b.analysis.note && b.analysis.note.title)) {
        lastAnalysis = b.analysis;
        try { renderPreview(); } catch (e) {}
        bits.push('上次的分析结果 ' + ps.length + ' 道题');
      }
    }

    /* ④ 试卷区选过的那份 PDF：设法塞回 file 输入，塞不进去就用兜底变量 */
    if (pick && pick.blob && $('#cm-pdf')) {
      var f = new File([pick.blob], pick.name || 'paper.pdf', { type: 'application/pdf' });
      var back = false;
      try {
        var dt = new DataTransfer();
        dt.items.add(f);
        $('#cm-pdf').files = dt.files;
        back = !!($('#cm-pdf').files && $('#cm-pdf').files.length);
      } catch (e) { back = false; }
      if (!back) pdfRestored = f;
      bits.push('已选试卷 ' + (pick.name || 'PDF'));
    }

    /* ⑤ 状态栏最后一句话 + 入口按钮 */
    var acts = '';
    if (up && up.size && up.path && (Date.now() - up.at) < 86400000 &&
        up.offset > 0 && up.offset < up.size) {
      var pct = Math.round(up.offset / up.size * 100);
      acts += '<button class="btn-xs" id="cm-resume-upload" type="button">接着传「' +
        esc(up.name || 'PDF') + '」（' + pct + '%）</button>';
      bits.push('有个 PDF 传到 ' + pct + '%');
    }

    var jobDone = 0, jobTot = 0;
    if (jb && jb.chunks && jb.chunks.length && jb.sig && (Date.now() - jb.at) < JOB_TTL) {
      jobTot = jb.chunks.length;
      jobDone = countSlots(jb);
      if (jobDone < jobTot) bits.push('AI 任务跑到 ' + jobDone + '/' + jobTot + ' 批');
      else bits.push('AI 任务已跑完 ' + jobTot + ' 批，等合并');
    }

    if (bits.length) {
      var txt = '<b>工作台没重置</b>：' + esc(bits.join(' · ')) +
        (at ? '（上次 ' + agoText(at) + '）' : '');
      if (b && b.status && b.status.msg) {
        txt += '<span class="cm-resume-last">上次状态：' + esc(String(b.status.msg).slice(0, 90)) + '</span>';
      }
      paintResume(resumeHtml(txt, acts), true);
    }

    wbReady = true;    /* 从这里开始，任何改动都可以落盘了 */

    /* ⑥ 没跑完的 AI 任务：直接接着跑（大帝要的就是「别的页面逛一圈，回来自动继续」） */
    if (jb && jb.chunks && jb.chunks.length && jb.sig && (Date.now() - jb.at) < JOB_TTL) {
      curJob = jb;
      if (jobDone >= jobTot) {
        setTimeout(function () { analyze(); }, 400);        /* 只差合并，不花钱 */
      } else if (getKey() && (jb.tries || 0) < 4) {
        var left = jobTot - jobDone;
        status('上次跑到第 ' + jobDone + '/' + jobTot + ' 批（' + agoText(jb.at) + '），接着跑剩下的 ' + left + ' 批…');
        setTimeout(function () { analyze(); }, 700);
      } else {
        var why = getKey() ? '（自动续跑已试过 ' + (jb.tries || 0) + ' 次）' : '（本机没存 API Key）';
        paintResume(resumeHtml(
          '<b>有个 AI 任务没跑完</b>：' + jobDone + '/' + jobTot + ' 批' + why,
          acts + '<button class="btn-xs" id="cm-resume-run" type="button">接着跑（' +
          jobDone + '/' + jobTot + '）</button>'
        ), true);
      }
    }
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', async function (e) {
    var t = e.target;
    if (t.closest('#cm-save-key')) {
      var base = cleanBase($('#cm-base').value);
      var model = String($('#cm-model').value || '').trim() || DEFAULT_MODEL;
      var v = cleanKey($('#cm-key').value);
      if (!v) { status('请先填 API Key', true); return; }
      $('#cm-base').value = base;
      $('#cm-model').value = model;
      $('#cm-key').value = v;
      setBase(base);
      setModel(model);
      setKey(v);
      if ($('#cm-effort')) setEffort($('#cm-effort').value);
      status('配置已保存，正在验证…');
      try {
        var out = await aiFetch({ model: model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 1 });
        if (out.r.ok) {
          status('验证通过：Key 有效，模型 ' + model + ' 可用；配置已存本机浏览器');
        } else {
          var m = aiError(out);
          if (/401|authentication|invalid.*key|api key.*invalid/i.test(m)) {
            status('已保存，但 Key 无效（401）：' + m + '。请确认 Key 与接口地址配套', true);
          } else if (/model|not found|does not exist|404/i.test(m)) {
            status('已保存，但模型/地址不对：' + m + '。可点「拉取模型列表」选一个', true);
          } else {
            status('已保存，但验证失败：' + m, true);
          }
        }
      } catch (e) {
        status('配置已保存，但网络验证失败：' + e.message, true);
      }
      return;
    }
    if (t.closest('#cm-share-save')) {
      try { await saveSharedConfig(); } catch (e) { status('保存共享配置失败：' + e.message, true); }
      return;
    }
    if (t.closest('#cm-share-load')) {
      try {
        var sc = await loadSharedConfig();
        if (!sc) { status('还没有共享配置，请让大帝先点「保存为共享配置」', true); return; }
        applyConfig(sc, '已读取共享配置：' + sc.model);
      } catch (e) { status('读取共享配置失败：' + e.message, true); }
      return;
    }
    if (t.closest('#cm-models')) { await loadModels(); return; }
    if (t.closest('#cm-diag')) { await runDiag(); return; }
    if (t.closest('#cm-upload-pdf')) { await uploadPdf(); return; }
    if (t.closest('#cm-analyze')) { await analyze(); return; }
    if (t.closest('#cm-publish')) { await publish(); return; }
    /* 恢复条上的三个动作 */
    if (t.closest('#cm-resume-upload')) { await uploadPdf(); return; }
    if (t.closest('#cm-resume-run')) { await analyze(); return; }
    if (t.closest('#cm-resume-drop')) { await wbDropAll(); return; }
    if (t.closest('#cm-pv-more')) { pvExpandAll(); return; }
    /* 已发布内容的批量管理 */
    if (t.closest('#cm-bulk-toggle')) { setCmBulk(!cmBulk); return; }
    if (t.closest('#cm-bulk-exit')) { setCmBulk(false); return; }
    if (t.closest('#cm-bulk-clear')) { cmPick = {}; paintContentList(); return; }
    if (t.closest('#cm-bulk-page')) { cmPickPage(); return; }
    if (t.closest('#cm-bulk-del')) { await cmBulkDelete(); return; }
    var rm = t.closest('[data-cm-file-remove]');
    if (rm) { removeFile(rm.getAttribute('data-cm-file-remove')); return; }
    var chapBtn = t.closest('[data-cm-chap]');
    if (chapBtn) {
      var ck = chapBtn.getAttribute('data-cm-chap') || '';
      if (ck !== cmChap) { cmChap = ck; cmPage = 1; paintContentList(); }
      return;
    }
    var tab = t.closest('[data-cm-tab]');
    if (tab) {
      var tk = tab.getAttribute('data-cm-tab') || '';
      if (tk !== cmTab) { cmTab = tk; cmChap = ''; cmPage = 1; paintContentList(); }
      return;
    }
    var pg = t.closest('[data-cm-page]');
    if (pg) {
      var pn = Number(pg.getAttribute('data-cm-page')) || 1;
      if (pn !== cmPage) {
        cmPage = pn;
        paintContentList();
        var host = $('#cm-list');
        if (host) {
          var top = host.getBoundingClientRect().top + window.pageYOffset - 110;
          window.scrollTo({ top: top, behavior: 'smooth' });
        }
      }
      return;
    }
    /* 批量模式下整行都能点来勾选；单条按钮这时已经收起来了 */
    if (cmBulk) {
      var tr = t.closest('tr[data-cm-row]');
      if (tr) { togglePick(tr.getAttribute('data-cm-row')); return; }
    }
    var ed = t.closest('[data-cm-edit]');
    if (ed) { await editRow(ed.getAttribute('data-cm-edit'), ed.getAttribute('data-cm-id'), ed.getAttribute('data-cm-level')); return; }
    var del = t.closest('[data-cm-del]');
    if (del) { await delRow(del.getAttribute('data-cm-del'), del.getAttribute('data-cm-id'), del.getAttribute('data-cm-level')); return; }
  });

  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'cm-files') {
      addFiles(e.target.files);
      e.target.value = '';
    }
    if (e.target && e.target.id === 'cm-pdf') {
      wbSavePdfPick();
      wbSaveNow();
    }
    if (e.target && /^cm-(target|level|pdf-level)$/.test(e.target.id || '')) wbSaveNow();
    if (e.target && e.target.id === 'cm-effort') {
      var ev = String(e.target.value || '').trim().toLowerCase();
      if (!/^(low|medium|high|off)$/.test(ev)) ev = '';
      e.target.value = ev;
      setEffort(ev);
      status('思考强度已设为「' + effortLabel(ev) + '」' +
        (ev === '' ? '：不传参数，由模型自己决定。' :
         ev === 'off' ? '：请求里明确关掉思考，最快，但难题容易漏步骤。' :
         '：请求里带 reasoning_effort=' + ev + '。'));
    }
  });

  /* 打字就落盘：换页 / 关标签回来时，题面、说明、试卷信息都还在 */
  document.addEventListener('input', function (e) {
    var id = (e.target && e.target.id) || '';
    if (/^cm-(text|subject|note|pdf-title|pdf-subject|pdf-kind|pdf-date|pdf-note)$/.test(id)) wbTouch(true);
  });

  /* 页面要被销毁前再抢救一次（浏览器不保证写完，所以平时也在 debounce 落盘） */
  window.addEventListener('pagehide', function () {
    wbSaveNow();
    saveJob(curJob);
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { wbSaveNow(); saveJob(curJob); return; }
    /* 回到大帝端：如果任务断在半路（网络断了 / 页面被回收过），自动接着跑，
       不用大帝自己再点一次；材料被改过就不动，免得把刚打的字带走 */
    if (!hasBench()) return;
    if (!wbReady || RUNNING || jobStop) return;
    var j = curJob;
    if (!j || !j.chunks || !j.chunks.length) return;
    if (countSlots(j) >= j.chunks.length) return;          /* 全跑完了，只等合并 */
    if ((j.tries || 0) >= 4) return;                        /* 反复失败就等人手动点 */
    var nowSig = jobSig(vOf('#cm-text').trim(), vOf('#cm-target'), vOf('#cm-subject').trim(), vOf('#cm-level'), vOf('#cm-note').trim());
    if (nowSig !== j.sig) return;
    setTimeout(function () { if (!RUNNING) analyze(); }, 1200);
  });

  document.addEventListener('paste', function (e) {
    var t = e.target;
    if (!t || t.id !== 'cm-text') return;
    var items = (e.clipboardData && e.clipboardData.items) || [];
    var files = [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].kind === 'file' && /^image\//i.test(items[i].type)) {
        var f = items[i].getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length) { e.preventDefault(); addFiles(files); }
  });

  window.DADI_CM = {
    /* 两个页面共用：
       · niumo-publish.html / admin.html —— AI 配置 + 上传 + 列表，全都用
       · niumo.html —— 只挂「我的作品」列表，没有 AI 配置区
       所以下面凡是 AI 区的元素都要先判断存在，否则 init 半路抛错，
       列表永远出不来（这正是以前牛魔端看不到编辑入口的原因之一）。 */
    init: async function () {
      db = DADI.db();
      try {
        var me = await DADI.whoami();
        currentUid = me && me.uid ? me.uid : null;
      } catch (e) {}

      var hasAi = !!$('#cm-base');
      if (hasAi) {
        $('#cm-base').value = getBase();
        $('#cm-model').value = getModel();
        $('#cm-key').value = getKey();
        if ($('#cm-effort')) $('#cm-effort').value = getEffort();
        if (IS_NIUMO && $('#cm-share-save')) $('#cm-share-save').style.display = 'none';
        renderFiles();
        await initAiConfig();
      }
      await loadContentList();
      /* 列表先出来再恢复工作台：恢复里可能要续跑 AI、要读几十 MB 的附件，
         别让它们挡住「已发布内容」 */
      if (hasAi) {
        try { await wbBoot(); } catch (e) {}
      }
      if (hasAi) cleanupOldTemp();
    },
    refreshList: async function () { await loadContentList(); },
    acceptTribute: acceptTribute
  };
})();
