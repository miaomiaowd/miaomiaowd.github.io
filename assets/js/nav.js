/* 全站右上角账号显示：所有页面统一调用，避免"时有时无" */
(function () {
  function boot() {
    if (!window.DADI) return;
    DADI.whoami().then(function (me) {
      DADI.paintNav(me);
      if (me && me.signedIn) {
        DADI.startHeartbeat();
        unreadDot(me);
      }
    }).catch(function () {});
  }

  /* 好友入口上的新消息红点（失败就静默，说明表还没建） */
  function unreadDot(me) {
    try {
      DADI.db().from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('recipient', me.uid).is('read_at', null)
        .then(function (r) {
          if (r.error || !r.count) return;
          var a = document.querySelector('.nav-friend');
          if (a) a.classList.add('has-unread');
        }, function () {});
    } catch (e) {}
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
