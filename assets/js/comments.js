/* ============================================================
   评论区：题目 / 知识点 / 试卷 通用（支持回复 + 点赞 + 进主页）
   ------------------------------------------------------------
   用法：在页面里放 <div class="cmt" data-cmt-type="problem" data-cmt-id="PR-20"></div>
         然后调用 COMMENTS.mount(document)
   数据表：public.comments（回复靠 parent_id，永远是挂在顶层留言下面）
           public.comment_likes（点赞，主键 comment_id+owner_id）
   ============================================================ */
(function () {
  'use strict';

  var mounted = {};       // key -> true
  var pending = {};       // key -> promise

  function db() { return window.DADI ? DADI.db() : null; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmt(t) {
    var d = new Date(t);
    var p = function (n) { return n < 10 ? '0' + n : n; };
    var now = new Date();
    var sameDay = d.toDateString() === now.toDateString();
    if (sameDay) return '今天 ' + p(d.getHours()) + ':' + p(d.getMinutes());
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  /* 联表取名：public_names.username 最新；取不到时退回留言时的快照 */
  function nameOf(r) {
    var n = r.public_names && r.public_names.username;
    return n || r.author_name || '匿名';
  }

  var SELECT_EMBED = 'id, owner_id, author_name, body, created_at, parent_id, public_names!comments_name_fkey(username)';
  var SELECT_PLAIN = 'id, owner_id, author_name, body, created_at, parent_id';
  var SELECT_LEGACY = 'id, owner_id, author_name, body, created_at';

  function shell(el) {
    if (el.dataset.cmtReady) return false;
    el.dataset.cmtReady = '1';
    el.innerHTML =
      '<div class="cmt-head"><span class="cmt-title">留言</span><span class="cmt-count" data-cmt-count>—</span></div>' +
      '<div class="cmt-list" data-cmt-list><div class="cmt-empty">加载中…</div></div>' +
      '<form class="cmt-form" data-cmt-form>' +
        '<textarea data-cmt-input rows="2" maxlength="500" placeholder="说点什么…（登录后可见）"></textarea>' +
        '<div class="cmt-actions">' +
          '<span class="cmt-tip" data-cmt-tip></span>' +
          '<button type="submit" class="btn-xs" data-cmt-send>发送</button>' +
        '</div>' +
      '</form>';
    return true;
  }

  function avatarHtml(row, href) {
    var name = nameOf(row);
    var initial = name.slice(0, 1).toUpperCase();
    var a = row.avatar_url;
    var style = a ? ' style="background-image:url(' + "'" + esc(a) + "'" + ')"' : '';
    return '<a class="cmt-avatar"' + style + ' href="' + href + '" title="看看 TA 的主页">' +
      (a ? '' : esc(initial)) + '</a>';
  }

  function itemHtml(r, opt) {
    /* opt: { me, isReply, likes, myLikes, parentName } */
    var me = opt.me;
    var signedIn = me && me.signedIn;
    var mine = signedIn && (r.owner_id === me.uid || me.role === 'admin');
    var liked = opt.myLikes[r.id];
    var likeCount = opt.likes[r.id] || 0;
    var who = nameOf(r);
    var href = r.owner_id ? 'user.html?u=' + encodeURIComponent(r.owner_id) : '#';
    var prefix = opt.parentName ? '<span class="cmt-at">回复 @' + esc(opt.parentName) + '</span> ' : '';

    return '<div class="cmt-item' + (opt.isReply ? ' is-reply' : '') + '" data-cid="' + r.id + '" data-root="' + (opt.rootId || r.id) + '">' +
        avatarHtml(r, href) +
        '<div class="cmt-main">' +
          '<div class="cmt-meta">' +
            '<a class="cmt-name" href="' + href + '">' + esc(who) + '</a>' +
            '<span class="cmt-time">' + fmt(r.created_at) + '</span>' +
            '<span class="cmt-tools">' +
              '<button type="button" class="cmt-like' + (liked ? ' is-on' : '') + '" data-cmt-like="' + r.id + '"' +
                (signedIn ? '' : ' disabled title="登录后才能点赞"') + '>' +
                '<span class="heart">' + (liked ? '♥' : '♡') + '</span>' +
                '<span class="n">' + (likeCount || '') + '</span>' +
              '</button>' +
              '<button type="button" class="cmt-reply" data-cmt-respond="' + r.id + '"' +
                (signedIn ? '' : ' disabled title="登录后才能回复"') + '>回复</button>' +
              (mine ? '<button type="button" class="cmt-del" data-cmt-del="' + r.id + '">删除</button>' : '') +
            '</span>' +
          '</div>' +
          '<div class="cmt-body">' + prefix + esc(r.body).replace(/\n/g, '<br>') + '</div>' +
          '<form class="cmt-replyform" data-reply-form="' + r.id + '" hidden>' +
            '<textarea rows="2" maxlength="500" placeholder="回复 ' + esc(who) + '…"></textarea>' +
            '<div class="cmt-actions">' +
              '<span class="cmt-tip"></span>' +
              '<button type="button" class="btn-plain" data-reply-cancel>取消</button>' +
              '<button type="submit" class="btn-xs">发送回复</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</div>';
  }

  function load(el) {
    var key = el.dataset.cmtType + '|' + el.dataset.cmtId;
    if (pending[key]) return pending[key];
    var list = el.querySelector('[data-cmt-list]');
    pending[key] = (async function () {
      var me = await DADI.whoami().catch(function () { return null; });
      function ask(sel) {
        return db().from('comments').select(sel)
          .eq('target_type', el.dataset.cmtType)
          .eq('target_id', el.dataset.cmtId)
          .order('created_at', { ascending: true })
          .limit(200);
      }
      var q = await ask(SELECT_EMBED);
      if (q.error) q = await ask(SELECT_PLAIN);
      if (q.error) q = await ask(SELECT_LEGACY);
      var rows = q.data || [];
      if (q.error) {
        list.innerHTML = '<div class="cmt-empty">读取失败：' + esc(q.error.message) + '</div>';
        delete pending[key];
        return;
      }

      /* 点赞一次查完 */
      var likes = {}, myLikes = {};
      var ids = rows.map(function (r) { return r.id; });
      if (ids.length) {
        var lr = await db().from('comment_likes').select('comment_id, owner_id').in('comment_id', ids).limit(1000);
        if (!lr.error) {
          (lr.data || []).forEach(function (x) {
            likes[x.comment_id] = (likes[x.comment_id] || 0) + 1;
            if (me && me.signedIn && x.owner_id === me.uid) myLikes[x.comment_id] = 1;
          });
        }
      }

      /* 头像从公开名片视图补齐（可选，失败就只用首字母） */
      var avatars = {};
      var owners = [];
      rows.forEach(function (r) { if (r.owner_id && owners.indexOf(r.owner_id) < 0) owners.push(r.owner_id); });
      if (owners.length) {
        var pr = await db().from('profile_cards').select('owner_id, avatar_url, username').in('owner_id', owners).limit(200);
        if (!pr.error) {
          (pr.data || []).forEach(function (p) { avatars[p.owner_id] = p; });
        }
      }
      rows.forEach(function (r) {
        var p = avatars[r.owner_id];
        if (p) {
          r.avatar_url = p.avatar_url || '';
          if (!(r.public_names && r.public_names.username) && !r.author_name) r.author_name = p.username;
        }
      });

      var tops = rows.filter(function (r) { return !r.parent_id; });
      var kids = {};
      rows.forEach(function (r) {
        if (r.parent_id) {
          (kids[r.parent_id] = kids[r.parent_id] || []).push(r);
        }
      });

      var known = {};
      rows.forEach(function (r) { known[r.id] = r; });

      el.querySelector('[data-cmt-count]').textContent =
        rows.length ? rows.length + ' 条' + (rows.length > tops.length ? '（' + tops.length + ' 条主留言）' : '') : '还没有人留言';

      if (!rows.length) {
        list.innerHTML = '<div class="cmt-empty">还没有人留言，来做第一个。</div>';
        delete pending[key];
        return;
      }

      list.innerHTML = tops.map(function (r) {
        var replies = kids[r.id] || [];
        var html = itemHtml(r, { me: me, likes: likes, myLikes: myLikes, rootId: r.id });
        if (replies.length) {
          html += '<div class="cmt-replies">' + replies.map(function (k) {
            var p = k.parent_id && known[k.parent_id];
            var pname = p && p.id !== r.id ? nameOf(p) : '';
            return itemHtml(k, {
              me: me, isReply: true, likes: likes, myLikes: myLikes,
              rootId: r.id, parentName: pname
            });
          }).join('') + '</div>';
        }
        return html;
      }).join('');
      delete pending[key];
    })();
    return pending[key];
  }

  /* 全部挂上，但请求排队限流（同时最多 3 个） */
  var queue = [], active = 0, MAX_CONCURRENT = 3;

  function pump() {
    while (active < MAX_CONCURRENT && queue.length) {
      var el = queue.shift();
      if (!el || !el.isConnected || el.dataset.cmtReady) continue;
      active++;
      start(el);
    }
  }

  function start(el) {
    shell(el);
    function done() { active--; pump(); }
    load(el).then(done, done);
  }

  function mount(root) {
    if (!window.DADI) return;
    /* 允许直接把留言框本身传进来（懒加载时就是这么用的），
       querySelectorAll 不含节点自身，所以要单独判一下 */
    var els = [];
    if (root && root.matches && root.matches('[data-cmt-type]')) els.push(root);
    els = els.concat(Array.prototype.slice.call((root || document).querySelectorAll('[data-cmt-type]')));
    var added = false;
    els.forEach(function (el) {
      if (el.dataset.cmtReady || el.dataset.cmtQueued) return;
      el.dataset.cmtQueued = '1';
      queue.push(el);
      added = true;
    });
    if (added) pump();
  }

  function reload(box) {
    box.dataset.cmtReady = '';
    shell(box);
    load(box);
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', async function (e) {
    var t = e.target;

    /* 删除 */
    var del = t.closest && t.closest('[data-cmt-del]');
    if (del) {
      if (!confirm('删除这条留言？')) return;
      var box = del.closest('[data-cmt-type]');
      var r = await db().from('comments').delete().eq('id', del.getAttribute('data-cmt-del'));
      if (r.error) { alert('删除失败：' + r.error.message); return; }
      reload(box);
      return;
    }

    /* 点赞 / 取消 */
    var like = t.closest && t.closest('[data-cmt-like]');
    if (like && !like.disabled) {
      var me = await DADI.whoami().catch(function () { return null; });
      if (!me || !me.signedIn) { alert('请先登录。'); return; }
      var cid = like.getAttribute('data-cmt-like');
      var on = like.classList.contains('is-on');
      like.disabled = true;
      var lr;
      if (on) {
        lr = await db().from('comment_likes').delete().eq('comment_id', cid).eq('owner_id', me.uid);
      } else {
        lr = await db().from('comment_likes').insert({ comment_id: cid, owner_id: me.uid });
      }
      like.disabled = false;
      if (lr.error) {
        if (/duplicate|23505/i.test(lr.error.message)) { /* 已经点过 */ }
        else { alert('操作失败：' + lr.error.message); return; }
      }
      /* 局部更新 */
      var nEl = like.querySelector('.n');
      var n = parseInt(nEl.textContent || '0', 10) || 0;
      n = on ? Math.max(0, n - 1) : n + 1;
      like.classList.toggle('is-on', !on);
      like.querySelector('.heart').textContent = on ? '♡' : '♥';
      nEl.textContent = n || '';
      return;
    }

    /* 展开回复框 */
    var resp = t.closest && t.closest('[data-cmt-respond]');
    if (resp && !resp.disabled) {
      var item = resp.closest('.cmt-item');
      var form = item.querySelector('[data-reply-form]');
      if (!form) return;
      var isOpen = !form.hidden;
      /* 关掉同一评论区里其他打开的表单 */
      var all = resp.closest('[data-cmt-type]').querySelectorAll('[data-reply-form]');
      Array.prototype.forEach.call(all, function (f) { f.hidden = true; });
      form.hidden = isOpen;
      if (!isOpen) {
        var ta = form.querySelector('textarea');
        ta.focus();
        ta.value = '';
      }
      return;
    }

    /* 取消回复 */
    var cancel = t.closest && t.closest('[data-reply-cancel]');
    if (cancel) {
      var f2 = cancel.closest('[data-reply-form]');
      if (f2) f2.hidden = true;
      return;
    }
  });

  /* 发送顶层留言 / 回复 */
  document.addEventListener('submit', async function (e) {
    var form = e.target.closest && e.target.closest('[data-cmt-form], [data-reply-form]');
    if (!form) return;
    e.preventDefault();

    var isReply = form.hasAttribute('data-reply-form');
    var box = form.closest('[data-cmt-type]');
    var input = form.querySelector('textarea');
    var tip = form.querySelector('.cmt-tip');
    var btn = form.querySelector('button[type=submit]');
    var body = (input.value || '').trim();
    if (body.length < 1) { if (tip) tip.textContent = '写点什么再发。'; return; }
    if (body.length > 500) { if (tip) tip.textContent = '最多 500 字。'; return; }

    var me = await DADI.whoami();
    if (!me || !me.signedIn) { if (tip) tip.textContent = '请先登录。'; return; }

    var payload = {
      target_type: box.dataset.cmtType,
      target_id: box.dataset.cmtId,
      author_name: (me.profile && me.profile.username) || '匿名',
      body: body
    };

    if (isReply) {
      var item = form.closest('.cmt-item');
      var rootId = item.getAttribute('data-root') || item.getAttribute('data-cid');
      var targetId = form.getAttribute('data-reply-form');
      payload.parent_id = rootId;
      /* 回复的是别人的回复时，正文前面带上 @对方，读起来更清楚 */
      if (targetId !== rootId) {
        var nm = item.querySelector('.cmt-name');
        if (nm) payload.body = '@' + nm.textContent.trim() + ' ' + body;
      }
    }

    btn.disabled = true; var old = btn.textContent; btn.textContent = '发送中…';
    var r = await db().from('comments').insert(payload);
    btn.disabled = false; btn.textContent = old;
    if (r.error) {
      var m = r.error.message;
      if (/parent_id/i.test(m)) m = '数据库还没升级，请先执行社交功能 SQL（父评论字段）';
      if (tip) tip.textContent = '发送失败：' + m;
      return;
    }
    input.value = '';
    if (isReply) form.hidden = true;
    reload(box);
  });

  /* ---------------- 首页「最近留言」 ---------------- */
  var TYPE_LABEL = { problem: '妙题', note: '妙知识点', paper: '妙文档' };

  function findTarget(type, id) {
    var list = null, key = null, hrefBase = '', hashPrefix = '';
    if (type === 'problem' && typeof PROBLEMS !== 'undefined') { list = PROBLEMS; hrefBase = 'problems.html#'; }
    else if (type === 'note' && typeof NOTES !== 'undefined') { list = NOTES; hrefBase = 'notes.html#note-'; }
    else if (type === 'paper' && typeof PAPERS !== 'undefined') { list = PAPERS; hrefBase = 'papers.html#'; }
    if (!list) return { title: TYPE_LABEL[type] + ' · ' + id, href: hrefBase + id };
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (type === 'problem' && it.id === id) return { title: it.title, href: hrefBase + it.id };
      if (type === 'note' && it.no === id) return { title: it.title, href: hrefBase + it.no };
      if (type === 'paper' && it.id === id) return { title: it.title, href: hrefBase + it.id };
    }
    return { title: TYPE_LABEL[type] + ' · ' + id, href: hrefBase + id };
  }

  async function renderRecent(el, limit) {
    if (!el) return;
    if (!window.DADI) { el.innerHTML = ''; return; }
    var me = await DADI.whoami().catch(function () { return null; });
    if (!me || !me.signedIn) {
      el.innerHTML = '<div class="cmt-empty">登录后可以看到子民们的最新留言。</div>';
      return;
    }
    function ask(sel) {
      return db().from('comments')
        .select(sel + ', target_type, target_id')
        .order('created_at', { ascending: false })
        .limit(limit || 6);
    }
    var r = await ask('id, owner_id, parent_id, author_name, body, created_at, public_names!comments_name_fkey(username)');
    if (r.error) r = await ask('id, owner_id, author_name, body, created_at');
    if (r.error) {
      el.innerHTML = '<div class="cmt-empty">读取失败：' + esc(r.error.message) + '</div>';
      return;
    }
    var rows = r.data || [];
    if (!rows.length) {
      el.innerHTML = '<div class="cmt-empty">还没有人留言，去做第一个。</div>';
      return;
    }
    el.innerHTML = rows.map(function (c) {
      var t = findTarget(c.target_type, c.target_id);
      var initial = nameOf(c).slice(0, 1).toUpperCase();
      var body = c.body.length > 58 ? c.body.slice(0, 58) + '…' : c.body;
      return '<a class="rcmt-item" href="' + t.href + '">' +
          '<span class="rcmt-avatar">' + esc(initial) + '</span>' +
          '<span class="rcmt-main">' +
            '<span class="rcmt-meta"><b>' + esc(nameOf(c)) + '</b>' +
              ' 在 <em>' + esc(t.title) + '</em> ' + (c.parent_id ? '回复' : '留言') + '</span>' +
            '<span class="rcmt-body">' + esc(body) + '</span>' +
          '</span>' +
          '<span class="rcmt-time">' + fmt(c.created_at) + '</span>' +
        '</a>';
    }).join('');
  }

  window.COMMENTS = { mount: mount, renderRecent: renderRecent };
})();
