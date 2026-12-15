/* ============================================================
   内容数据层 —— 从 Supabase 读取题库 / 知识点 / 试卷
   ------------------------------------------------------------
   · 在 auth.js 之后加载，复用 DADI.db()
   · 读到的内容覆盖 problems.js / notes.js / papers.js 定义的数组
   · 表不存在或读取失败时保留本地数组，离线也能看
   · 暴露 window.DADI_CONTENT 供大帝端刷新内容
   ============================================================ */
(function () {
  'use strict';

  var pending = null;
  var cached = null;

  function mapProblem(r) {
    var p = {
      id: r.id,
      level: r.level || 'college',
      subject: r.subject || '',
      title: r.title || '',
      tags: r.tags || [],
      difficulty: Number(r.difficulty || 3),
      source: r.source || '',
      owner_id: r.owner_id || '',
      added: r.added || '',
      question: r.question || '',
      answer: r.answer || '',
      solution: r.solution || '',
      section: r.section || ''          /* 小节 id，空 = 未分小节 */
    };
    if (r.updated) p.updated = r.updated;
    if (r.paper_file) p.paper = { file: r.paper_file, page: Number(r.paper_page || 1) };
    return p;
  }

  function mapNote(r) {
    return {
      no: r.no,
      level: r.level || 'college',
      subject: r.subject || '',
      title: r.title || '',
      tags: r.tags || [],
      summary: r.summary || '',
      body: r.body || '',
      owner_id: r.owner_id || ''
    };
  }

  function mapPaper(r) {
    var d = r.date || '';
    return {
      id: r.id,
      title: r.title || '',
      subject: r.subject || '',
      level: r.level || 'college',
      kind: r.kind || '',
      author: r.author || '',
      owner_id: r.owner_id || '',
      duration: r.duration || '',
      score: r.score || '',
      date: String(d).slice(0, 10),
      note: r.note || '',
      files: r.files || []
    };
  }

  function replaceArray(target, rows) {
    if (!target) return;
    target.length = 0;
    for (var i = 0; i < rows.length; i++) target.push(rows[i]);
  }

  function load() {
    if (pending) return pending;
    pending = new Promise(function (resolve) {
      var db = null;
      try { if (window.DADI && DADI.db) db = DADI.db(); } catch (e) {}
      if (!db) { resolve(false); return; }

      Promise.all([
        db.from('problems').select('*').order('id', { ascending: true }),
        db.from('notes').select('*').order('level', { ascending: true }).order('no', { ascending: true }),
        db.from('papers').select('*').order('date', { ascending: false }),
        db.from('profile_cards').select('owner_id,username').limit(2000),
        db.from('chapters').select('*').order('sort', { ascending: true }),
        db.from('sections').select('*').order('sort', { ascending: true })
      ]).then(function (rs) {
        if (rs.slice(0, 3).some(function (r) { return r && r.error; })) { resolve(false); return; }

        /* 章节 / 小节：12 号 SQL 还没跑时这两张表不存在，
           这里不能把整页判死，只记一个 DADI_TAXONOMY_OK=false 让前端降级 */
        var chs = (rs[4] && !rs[4].error && rs[4].data) || [];
        var secs = (rs[5] && !rs[5].error && rs[5].data) || [];
        window.CHAPTERS = chs;
        window.SECTIONS = secs;
        window.DADI_TAXONOMY_OK = !!(rs[4] && !rs[4].error && rs[5] && !rs[5].error);
        var names = {};
        ((rs[3] && rs[3].data) || []).forEach(function (x) { if (x && x.owner_id) names[x.owner_id] = x.username || ''; });

        var ps = (rs[0].data || []).map(mapProblem);
        var ns = (rs[1].data || []).map(mapNote);
        var aps = (rs[2].data || []).map(mapPaper);
        ps.forEach(function (p) { p.owner_name = names[p.owner_id] || ''; });
        ns.forEach(function (n) { n.owner_name = names[n.owner_id] || ''; });
        aps.forEach(function (p) { p.owner_name = names[p.owner_id] || ''; });
        if (!ps.length && !ns.length && !aps.length) { resolve(false); return; }

        if (ps.length && typeof PROBLEMS !== 'undefined') {
          replaceArray(PROBLEMS, ps);
          if (typeof LATEST !== 'undefined') {
            replaceArray(LATEST, ps.slice().sort(function (a, b) {
              var ta = a.updated || a.added || '';
              var tb = b.updated || b.added || '';
              return ta < tb ? 1 : -1;
            }));
          }
        }
        if (ns.length && typeof NOTES !== 'undefined') replaceArray(NOTES, ns);
        if (aps.length && typeof PAPERS !== 'undefined') {
          replaceArray(PAPERS, aps);
          if (typeof PAPERS_SORTED !== 'undefined') replaceArray(PAPERS_SORTED, aps);
        }

        cached = { problems: ps, notes: ns, papers: aps, fromDb: true };
        resolve(true);
      }).catch(function () { resolve(false); });
    });
    return pending;
  }

  window.DADI_CONTENT = {
    ready: load,
    reload: function () { pending = null; cached = null; return load(); },
    get cached() { return cached; }
  };

  /* app.js 可能先于本文件注册启动钩子，加载完就通知它渲染 */
  if (typeof window.DADI_BOOT === 'function') {
    var boot = window.DADI_BOOT;
    window.DADI_BOOT = null;
    load().then(boot, boot);
  }
})();
