/* 牛魔端 · 进贡给大帝 */
(function () {
  'use strict';

  var db = null;
  var me = null;
  var picked = [];
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  };
  var KINDS = { problem: '妙题', paper: '妙文档', note: '妙知识点' };
  var STATUS = { pending: '待大帝批阅', accepted: '已接纳', rejected: '已驳回' };

  function status(msg, isErr) {
    var el = $('#tb-status');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = isErr ? '#a8332c' : '#22664f';
  }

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

  function fmt(t) {
    if (!t) return '—';
    var d = new Date(t);
    var p = function (n) { return n < 10 ? '0' + n : n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function isPdf(f) {
    return f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''));
  }

  function renderPicked() {
    var box = $('#tb-files-list');
    if (!box) return;
    box.innerHTML = picked.map(function (f, i) {
      return '<span class="tb-chip"><span class="tb-chip-name">' + esc(f.name) + '</span>' +
        '<button type="button" data-tb-remove="' + i + '">×</button></span>';
    }).join('');
  }

  async function uploadOne(file) {
    if (file.size > 50 * 1024 * 1024) throw new Error('文件不能超过 50 MB：' + file.name);
    var path = 'tributes/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '-' + safeName(file.name);
    var type = file.type || (isPdf(file) ? 'application/pdf' : 'application/octet-stream');
    var up = await db.storage.from('exam-pdfs').upload(path, file, {
      contentType: type, upsert: false, cacheControl: '3600'
    });
    if (up.error) {
      var m = up.error.message || '';
      if (/mime|content.?type|not supported|invalid/i.test(m)) {
        up = await db.storage.from('exam-pdfs').upload(path, file, {
          contentType: 'application/pdf', upsert: false, cacheControl: '3600'
        });
        m = up.error ? (up.error.message || '') : '';
      }
      if (up.error) throw new Error('文件上传失败：' + m);
    }
    var pub = db.storage.from('exam-pdfs').getPublicUrl(path);
    if (!pub || !pub.data || !pub.data.publicUrl) throw new Error('拿不到文件公开链接');
    return {
      url: pub.data.publicUrl,
      label: file.name,
      size: (file.size / 1048576).toFixed(2) + ' MB',
      type: type
    };
  }

  async function submit() {
    var kind = $('#tb-kind').value;
    var title = $('#tb-title').value.trim();
    var subject = $('#tb-subject').value.trim();
    var level = $('#tb-level').value;
    var note = $('#tb-note').value.trim();
    var text = $('#tb-text').value.trim();
    var files = picked.slice();

    if (!title) { status('请先填标题', true); return; }
    if (kind === 'paper' && !files.some(isPdf)) {
      status('妙文档请上传一个 PDF 文件', true); return;
    }
    if (kind !== 'paper' && !text && !files.length) {
      status('妙题/知识点请贴文字，或上传 PDF/截图', true); return;
    }
    if (kind === 'paper') files = files.filter(isPdf);

    var btn = $('#tb-submit');
    btn.disabled = true; btn.textContent = '正在上传…';
    try {
      var uploaded = [];
      for (var i = 0; i < files.length; i++) {
        status('正在上传 ' + (i + 1) + ' / ' + files.length + '：' + files[i].name);
        uploaded.push(await uploadOne(files[i]));
      }
      var row = {
        id: 'T-' + Date.now(),
        owner_id: me.uid,
        username: me.profile ? (me.profile.username || '') : '',
        kind: kind,
        title: title,
        subject: subject,
        level: level,
        note: note,
        raw_text: text,
        files: uploaded,
        status: 'pending'
      };
      var r = await db.from('tributes').insert(row);
      if (r.error) {
        var m = r.error.message || '';
        if (/relation|does not exist|schema cache/i.test(m)) {
          throw new Error('进贡表还没建，请先执行 08_进贡与批奏折.sql');
        }
        throw new Error(m);
      }
      status('已进贡给大帝，等大帝批奏折。');
      $('#tb-title').value = '';
      $('#tb-subject').value = '';
      $('#tb-note').value = '';
      $('#tb-text').value = '';
      picked = [];
      $('#tb-files').value = '';
      renderPicked();
      await loadList();
    } catch (e) {
      status('进贡失败：' + e.message, true);
    } finally {
      btn.disabled = false; btn.textContent = '上传并进贡';
    }
  }

  async function loadList() {
    var box = $('#tb-list');
    if (!box) return;
    var r = await db.from('tributes')
      .select('id,kind,title,subject,level,status,files,created_at')
      .eq('owner_id', me.uid)
      .order('created_at', { ascending: false })
      .limit(20);
    if (r.error) {
      box.innerHTML = '<div class="tb-empty">读取失败：' + esc(r.error.message) + '</div>';
      return;
    }
    var rows = r.data || [];
    var pending = rows.filter(function (x) { return x.status === 'pending'; }).length;
    if ($('#tb-count')) $('#tb-count').textContent = pending ? (pending + ' 份待批') : '';
    box.innerHTML = rows.length
      ? '<table class="tb-table"><thead><tr><th>时间</th><th>类型</th><th>标题</th><th>文件</th><th>状态</th></tr></thead><tbody>' +
        rows.map(function (x) {
          var files = (x.files || []).map(function (f) {
            return '<a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.label || '文件') + '</a>';
          }).join('<br>');
          return '<tr><td>' + fmt(x.created_at) + '</td><td>' + (KINDS[x.kind] || x.kind) +
            '</td><td>' + esc(x.title) + '<br><span style="color:var(--ink-3);font-size:12px">' +
            esc([x.subject, x.level === 'junior' ? '初中' : x.level === 'senior' ? '高中' : '大学'].filter(Boolean).join(' · ')) +
            '</span></td><td>' + (files || '—') + '</td><td><span class="pill ' + esc(x.status) + '">' +
            (STATUS[x.status] || x.status) + '</span></td></tr>';
        }).join('') + '</tbody></table>'
      : '<div class="tb-empty">还没有进贡记录。</div>';
  }

  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'tb-files') {
      var fs = Array.prototype.slice.call(e.target.files || []);
      picked = picked.concat(fs);
      e.target.value = '';
      renderPicked();
    }
  });

  document.addEventListener('click', function (e) {
    var rm = e.target.closest('[data-tb-remove]');
    if (rm) {
      picked.splice(Number(rm.getAttribute('data-tb-remove')), 1);
      renderPicked();
      return;
    }
    if (e.target.closest('#tb-submit')) submit();
  });

  window.TRIBUTE = {
    init: function (user) {
      me = user;
      db = DADI.db();
      renderPicked();
      loadList();
    }
  };
})();
