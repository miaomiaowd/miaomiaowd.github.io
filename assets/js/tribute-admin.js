/* 大帝端 · 批奏折 */
(function () {
  'use strict';

  var db = null;
  var byId = {};
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  };
  var KINDS = { problem: '妙题', paper: '妙文档', note: '妙知识点' };
  var STATUS = { pending: '待批', accepted: '已接纳', rejected: '已驳回' };
  var LEVELS = { junior: '初中', senior: '高中', college: '大学' };

  function status(msg, isErr) {
    var el = $('#tribute-status');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = isErr ? '#a8332c' : '#22664f';
  }

  function fmt(t) {
    if (!t) return '—';
    var d = new Date(t);
    var p = function (n) { return n < 10 ? '0' + n : n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function today() {
    var d = new Date();
    var p = function (n) { return n < 10 ? '0' + n : n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function filesHtml(t) {
    var fs = t.files || [];
    if (!fs.length) return '—';
    return '<div class="tb-files-mini">' + fs.map(function (f) {
      return '<a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.label || '文件') + '</a>';
    }).join('<br>') + '</div>';
  }

  function rowHtml(t) {
    var detail = '';
    if (t.raw_text) detail += t.raw_text;
    if (t.note) detail += (detail ? '\n\n' : '') + '说明：' + t.note;
    var ops = '';
    if (t.status === 'pending') {
      ops = '<button class="btn-xs" data-tb-accept="' + esc(t.id) + '">接纳</button>' +
        '<button class="btn-xs danger" data-tb-reject="' + esc(t.id) + '">驳回</button>';
    }
    return '<tr>' +
      '<td>' + fmt(t.created_at) + '</td>' +
      '<td>' + esc(t.username || '牛魔大帝') + '</td>' +
      '<td>' + (KINDS[t.kind] || esc(t.kind)) + '</td>' +
      '<td><b>' + esc(t.title) + '</b><br><span style="color:var(--ink-3);font-size:12px">' +
        esc([t.subject, LEVELS[t.level] || t.level].filter(Boolean).join(' · ')) + '</span>' +
        (detail ? '<details style="margin-top:6px"><summary style="cursor:pointer;font-size:12px;color:var(--navy)">查看内容</summary><div class="tb-detail">' + esc(detail) + '</div></details>' : '') +
      '</td>' +
      '<td>' + filesHtml(t) + '</td>' +
      '<td><span class="pill ' + esc(t.status) + '">' + (STATUS[t.status] || t.status) + '</span></td>' +
      '<td>' + ops + '</td>' +
    '</tr>';
  }

  async function load() {
    var box = $('#tribute-list');
    if (!box) return;
    var r = await db.from('tributes').select('*').order('created_at', { ascending: false }).limit(50);
    if (r.error) {
      box.innerHTML = '<div class="adm-empty">读取奏折失败：' + esc(r.error.message) + '</div>';
      return;
    }
    var rows = r.data || [];
    byId = {};
    rows.forEach(function (t) { byId[t.id] = t; });
    var pending = rows.filter(function (t) { return t.status === 'pending'; }).length;
    if ($('#tribute-count')) $('#tribute-count').textContent = pending ? (pending + ' 份待批') : '暂无待批';
    box.innerHTML = rows.length
      ? '<table class="adm"><thead><tr><th>时间</th><th>进贡人</th><th>类型</th><th>内容</th><th>文件</th><th>状态</th><th>操作</th></tr></thead><tbody>' +
        rows.map(rowHtml).join('') + '</tbody></table>'
      : '<div class="adm-empty">还没有奏折。</div>';
  }

  async function acceptOne(id, btn) {
    var t = byId[id];
    if (!t) return;
    if (!confirm('接纳「' + t.title + '」并发布到网站？\n妙题/妙知识点会交给 AI 整理，妙文档会直接发布。')) return;
    btn.disabled = true;
    btn.textContent = '处理中…';
    status('正在处理「' + t.title + '」…');
    try {
      if (t.kind === 'paper') {
        var fs = (t.files || []).filter(function (f) { return /\.pdf($|\?)/i.test(f.url || '') || /pdf/i.test(f.type || ''); });
        if (!fs.length) throw new Error('这份奏折没有 PDF 文件');
        var pid = 'PP-' + Date.now();
        var row = {
          id: pid, title: t.title, subject: t.subject || '数学', level: t.level || 'college',
          kind: '进贡', author: '命题人：牛魔大帝', owner_id: t.owner_id, duration: '', score: '',
          date: today(), note: t.note || '',
          files: fs.map(function (f) {
            return { label: 'PDF', file: f.url, pages: 0, size: f.size || '' };
          })
        };
        var ir = await db.from('papers').insert(row);
        if (ir.error) throw new Error('文档发布失败：' + ir.error.message);
        var ur = await db.from('tributes').update({
          status: 'accepted', accepted_at: new Date().toISOString(), result_ids: [pid]
        }).eq('id', t.id);
        if (ur.error) throw new Error('已发布，但更新奏折状态失败：' + ur.error.message);
        if (window.DADI_CONTENT) await DADI_CONTENT.reload();
        status('已接纳并发布文档：' + t.title);
      } else {
        if (!window.DADI_CM || !DADI_CM.acceptTribute) throw new Error('内容模块还没加载，请刷新页面');
        await DADI_CM.acceptTribute(t);
        status('已接纳并发布：' + t.title);
      }
      await load();
    } catch (e) {
      status('接纳失败：' + e.message, true);
      btn.disabled = false;
      btn.textContent = '接纳';
    }
  }

  async function rejectOne(id, btn) {
    var t = byId[id];
    if (!t) return;
    if (!confirm('驳回「' + t.title + '」？牛魔会看到已驳回。')) return;
    btn.disabled = true;
    var r = await db.from('tributes').update({ status: 'rejected' }).eq('id', t.id);
    if (r.error) {
      status('驳回失败：' + r.error.message, true);
      btn.disabled = false;
      return;
    }
    status('已驳回：' + t.title);
    await load();
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-tb-accept]');
    if (a) { acceptOne(a.getAttribute('data-tb-accept'), a); return; }
    var r = e.target.closest('[data-tb-reject]');
    if (r) { rejectOne(r.getAttribute('data-tb-reject'), r); }
  });

  window.DADI_TRIBUTE = {
    init: async function () {
      db = DADI.db();
      await load();
    },
    reload: load
  };
})();
