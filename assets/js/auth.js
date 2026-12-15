/* ============================================================
   账号体系（Supabase）
   ------------------------------------------------------------
   · 登录标识：用户名 → 内部映射为 用户名@dadi.local（收不到信，仅作账号标识）
   · 状态：pending 待审核 / active 已通过 / rejected 已拒绝 / banned 已封禁
   · 所有读写受行级安全保护，改前端绕不过
   ============================================================ */

(function () {
  'use strict';

  var SB_URL = 'https://djfevqbjkwyraecvctds.supabase.co';
  var SB_KEY = 'sb_publishable_1W_2ruQY4shMu1J9XeNu8A_ZT6Ihu6l';
  var DOMAIN = '@dadi.cn';
  var SAFE_LOCAL = /^[a-z0-9._%+-]+$/;

  /* 用户名 → 内部邮箱（收不到信，只作账号标识）
     · 纯 ASCII 的照旧：xiaodi → xiaodi@dadi.cn，老账号不受影响
     · 含中文等非 ASCII 字符：转成 UTF-8 十六进制 → u<hex>@dadi.cn
     必须是确定性映射，注册和登录算出来的邮箱要一模一样 */
  function utf8Hex(s) {
    var out = '', i, c, c2, cp;
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      if (c < 0x80) {
        out += pad2(c);
      } else if (c < 0x800) {
        out += pad2(0xC0 | (c >> 6)) + pad2(0x80 | (c & 63));
      } else if (c >= 0xD800 && c <= 0xDBFF) {
        c2 = s.charCodeAt(i + 1);
        c2 = (c2 >= 0xDC00 && c2 <= 0xDFFF) ? c2 : 0xFFFD;
        if (c2 !== 0xFFFD) i++;
        cp = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00);
        out += pad2(0xF0 | (cp >> 18)) + pad2(0x80 | ((cp >> 12) & 63)) +
               pad2(0x80 | ((cp >> 6) & 63)) + pad2(0x80 | (cp & 63));
      } else {
        out += pad2(0xE0 | (c >> 12)) + pad2(0x80 | ((c >> 6) & 63)) + pad2(0x80 | (c & 63));
      }
    }
    return out;
  }
  function pad2(n) {
    var h = (n & 255).toString(16);
    return h.length < 2 ? '0' + h : h;
  }

  function toEmail(username) {
    var u = String(username == null ? '' : username).trim().toLowerCase();
    if (SAFE_LOCAL.test(u)) return u + DOMAIN;
    return 'u' + utf8Hex(u) + DOMAIN;
  }

  var sb = null;

  function db() {
    if (!sb) {
      if (!window.supabase) throw new Error('SDK 未加载');
      sb = window.supabase.createClient(SB_URL, SB_KEY, {
        auth: { persistSession: true, autoRefreshToken: true }
      });
    }
    return sb;
  }

  /* ---------- 会话与档案 ---------- */
  async function session() {
    try {
      var r = await db().auth.getSession();
      return (r.data && r.data.session) || null;
    } catch (e) { return null; }
  }

  async function profile(uid) {
    try {
      var r = await db().from('profiles').select('*').eq('owner_id', uid).maybeSingle();
      return r.data || null;
    } catch (e) { return null; }
  }

  /* 当前用户：{ signedIn, uid, profile, role, status } */
  async function whoami() {
    var s = await session();
    if (!s) return { signedIn: false, role: null, status: null, profile: null };
    var p = await profile(s.user.id);
    return {
      signedIn: true,
      uid: s.user.id,
      email: s.user.email,
      profile: p,
      role: p ? p.role : 'user',
      status: p ? p.status : 'pending'
    };
  }

  /* ---------- 注册 ---------- */
  async function register(opts) {
    var email = toEmail(opts.username);
    var r = await db().auth.signUp({ email: email, password: opts.password });
    if (r.error) throw new Error(translate(r.error.message));
    var uid = r.data.user && r.data.user.id;
    if (!uid) throw new Error('注册未返回用户信息，请直接登录试试');
    if (!r.data.session) throw new Error('注册成功但未自动登录，请到登录页登录');

    var ins = await db().from('profiles').insert({
      owner_id: uid,
      username: String(opts.username).trim(),
      real_name: opts.realName,
      school: opts.school,
      status: 'pending',
      role: 'user'
    }).select();
    if (ins.error) throw new Error('档案写入失败：' + translate(ins.error.message));
    return { uid: uid, profile: (ins.data && ins.data[0]) || null };
  }

  /* ---------- 登录 / 退出 ---------- */
  async function login(username, password) {
    var primary = toEmail(username);
    var r = await db().auth.signInWithPassword({ email: primary, password: password });
    /* 兼容早期账号：如果当年是把中文名原样拼成邮箱存进去的，这里再试一次 */
    if (r.error) {
      var legacy = String(username).trim().toLowerCase() + DOMAIN;
      if (legacy !== primary) {
        var r2 = await db().auth.signInWithPassword({ email: legacy, password: password });
        if (!r2.error) r = r2;
      }
    }
    if (r.error) throw new Error(translate(r.error.message));
    try { await db().rpc('touch_seen', { is_login: true }); } catch (e) {}
    logVisit('login', null);
    return await whoami();
  }

  async function logout() {
    logVisit('logout', null);
    try { await db().auth.signOut(); } catch (e) {}
  }

  /* ---------- 行为记录 ---------- */
  function logVisit(action, target) {
    try {
      session().then(function (s) {
        if (!s) return;
        db().from('visits').insert({ owner_id: s.user.id, action: action, target: target || null })
          .then(function () {}).catch(function () {});
      });
    } catch (e) {}
  }

  /* 在线心跳 */
  var timer = null;
  function startHeartbeat() {
    if (timer) return;
    function beat() { try { db().rpc('touch_seen', { is_login: false }); } catch (e) {} }
    beat();
    timer = setInterval(beat, 60000);
  }

  /* ---------- 错误文案 ---------- */
  function translate(msg) {
    var m = String(msg || '');
    if (/Invalid login credentials/i.test(m)) return '用户名或密码错误';
    if (/User already registered/i.test(m)) return '该用户名已被占用';
    if (/Password should be at least/i.test(m)) return '密码太短，至少 6 位';
    if (/Email not confirmed/i.test(m)) return '账号未激活，请联系大帝审核';
    if (/invalid format|Unable to validate email/i.test(m)) return '用户名里有不支持的字符，换一个（中文、字母、数字、下划线、点、连字符都可以）';
    if (/rate limit|too many/i.test(m)) return '尝试过于频繁，请稍后再试';
    return m;
  }

  /* ---------- 页面守卫 ---------- */
  function nextUrl() { return location.pathname.split('/').pop() + location.hash; }

  async function requireActive() {
    var me = await whoami();
    if (!me.signedIn) {
      location.replace('login.html?next=' + encodeURIComponent(nextUrl()));
      return null;
    }
    if (me.role === 'admin') { startHeartbeat(); return me; }
    if (me.status === 'banned') {
      location.replace('login.html?state=banned');
      return null;
    }
    if (me.status !== 'active') {
      location.replace('login.html?state=' + encodeURIComponent(me.status));
      return null;
    }
    startHeartbeat();
    return me;
  }

  async function requireAdmin() {
    var me = await whoami();
    if (!me.signedIn || me.role !== 'admin') {
      location.replace('login.html?next=' + encodeURIComponent('admin.html'));
      return null;
    }
    startHeartbeat();
    return me;
  }

  /* 牛魔端：牛魔大帝可进，大帝也能进 */
  async function requireNiumo() {
    var me = await whoami();
    if (!me.signedIn || (me.role !== 'niumo' && me.role !== 'admin')) {
      location.replace('login.html?next=' + encodeURIComponent('niumo.html'));
      return null;
    }
    if (me.role === 'niumo' && me.status === 'banned') {
      location.replace('login.html?state=banned');
      return null;
    }
    if (me.role === 'niumo' && me.status !== 'active') {
      location.replace('login.html?state=' + encodeURIComponent(me.status || 'pending'));
      return null;
    }
    startHeartbeat();
    return me;
  }

  /* 顶栏显示当前用户 */
  /* 大帝/牛魔常驻悬浮按钮：任何页面右下角都能一键回后台 */
  function mountAdminFab(me) {
    var old = document.getElementById('admin-fab');
    var role = me && me.signedIn ? me.role : null;
    if (role !== 'admin' && role !== 'niumo') {
      if (old) old.parentNode.removeChild(old);
      return;
    }
    /* 徽章配色跟随角色：大帝端 = 金黄，牛魔端 = 大红（见 role-theme.css） */
    var roleClass = 'admin-fab ' + (role === 'niumo' ? 'niumo' : 'admin');
    if (old) {
      old.className = roleClass;
      old.setAttribute('data-role', role);
      old.href = role === 'niumo' ? 'niumo.html' : 'admin.html';
      old.textContent = role === 'niumo' ? '牛魔端' : '大帝端';
      old.title = role === 'niumo' ? '回到牛魔端' : '回到大帝端审核台';
      return;
    }
    var a = document.createElement('a');
    a.id = 'admin-fab';
    a.className = roleClass;
    a.setAttribute('data-role', role);
    a.href = role === 'niumo' ? 'niumo.html' : 'admin.html';
    a.title = role === 'niumo' ? '回到牛魔端' : '回到大帝端审核台';
    a.textContent = role === 'niumo' ? '牛魔端' : '大帝端';
    document.body.appendChild(a);
  }

  function paintNav(me) {
    var slot = document.getElementById('nav-user');
    var isAdmin = !!(me && me.signedIn && me.role === 'admin');
    var isNiumo = !!(me && me.signedIn && me.role === 'niumo');
    mountAdminFab(me);
    if (!slot) return;
    if (!me || !me.signedIn) {
      slot.innerHTML = '<a class="nav-login" href="login.html">登录</a>';
      return;
    }
    var name = me.profile ? me.profile.username : '我';
    /* 页面自己导航里已经有「好友」链接时就不再重复插一个 */
    var hasFriendLink = !!document.querySelector('.nav-links a[href="friends.html"]');
    slot.innerHTML = (isAdmin ? '<a class="nav-badge" href="admin.html">大帝端</a>' : '') +
      (isNiumo ? '<a class="nav-badge" href="niumo.html">牛魔端</a>' : '') +
      (hasFriendLink ? '' : '<a class="nav-friend" href="friends.html" title="好友与私信">好友</a>') +
      '<a class="nav-user-name" href="account.html">' + name + '</a>' +
      '<a class="nav-logout" href="#" id="nav-logout">退出</a>';
    var out = document.getElementById('nav-logout');
    if (out) out.addEventListener('click', function (e) {
      e.preventDefault();
      logout().then(function () { location.href = 'index.html'; });
    });
  }

  window.DADI = {
    url: SB_URL,
    key: SB_KEY,
    db: db,
    toEmail: toEmail,
    session: session,
    profile: profile,
    whoami: whoami,
    register: register,
    login: login,
    logout: logout,
    logVisit: logVisit,
    startHeartbeat: startHeartbeat,
    requireActive: requireActive,
    requireAdmin: requireAdmin,
    requireNiumo: requireNiumo,
    paintNav: paintNav,
    translate: translate
  };
})();
