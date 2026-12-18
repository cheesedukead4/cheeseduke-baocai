/*
 * 資料保護與裝置紀錄（2026-12-18 資料被「清空全部資料」誤清後加上）
 *  1. 「清空全部資料」加鎖：只有管理員能按；要輸入「清空全部資料」這幾個字才會執行；執行前自動下載一份備份檔。
 *  2. 裝置同步紀錄（系統設定 → 裝置同步紀錄）：每次上傳都帶著這台裝置的代號；重大操作（一次刪除資料欄位、一次改 3 個以上欄位）
 *     會記一筆在 db.deviceLog（時間、裝置、人員、改了什麼），出事時可以查到是哪一台、誰操作的。
 *  同步層（js/cloud-sync.js）另外有兩道保護：還沒成功讀到雲端資料前不上傳；一次要刪 3 項以上雲端資料會先警告。
 */
(function (root, X) {
  'use strict';
  if (!X) return;
  var esc = X.esc;
  var MAX_LOG = 200;

  // ---------- 1. 清空全部資料加鎖 ----------
  function installWipe() {
    var prev = root.wipeAll;
    if (typeof prev !== 'function' || prev.__cmsStrong) return;
    var strong = function () {
      if (!X.isAdmin()) { root.alert('只有管理員可以清空全部資料。'); return; }
      var t = root.prompt('⚠ 這會清空「全部資料」，而且會同步給所有人、所有裝置。\n（包材、禮盒、配方、檔期、訂單、庫存與折盒紀錄…全部會消失）\n\n按確定後，系統會先自動下載一份備份檔。\n\n真的要清空，請輸入這幾個字：清空全部資料');
      if (t === null) return;
      if (String(t).trim() !== '清空全部資料') { root.alert('輸入的字不對，沒有清空。'); return; }
      try { if (typeof root.exportData === 'function') root.exportData(); }
      catch (e) { if (!root.confirm('自動備份失敗：' + (e && e.message) + '\n\n沒有備份，仍要清空嗎？')) return; }
      if (root.CMSCloud && CMSCloud.allowMassDelete) CMSCloud.allowMassDelete(60000); // 已經輸入確認字樣，同步層不用再問一次
      var oc = root.confirm; root.confirm = function () { return true; }; // 原本那個簡單的確認框略過
      try { return prev.apply(this, arguments); } finally { root.confirm = oc; }
    };
    strong.__cmsStrong = true; strong.__cmsGuarded = true;
    root.wipeAll = strong;
  }
  root.addEventListener('load', function () { setTimeout(installWipe, 0); });

  // ---------- 2. 裝置同步紀錄 ----------
  function addLog(p) {
    try {
      var log = X.ensure('deviceLog');
      log.push({ id: X.uid('dl'), at: Date.now(), dev: p.dev, by: X.userName(), n: p.keys.length, del: p.deleted || [] });
      if (log.length > MAX_LOG) log.splice(0, log.length - MAX_LOG);
      X.save({ silent: true });
    } catch (e) { console.warn('裝置同步紀錄寫入失敗', e); }
  }
  if (root.CMSCloud && CMSCloud.on) {
    CMSCloud.on(function (type, p) {
      if (type !== 'pushed' || !p) return;
      var onlyLog = p.keys.length === 1 && p.keys[0] === 'deviceLog';
      if (onlyLog) return;
      if ((p.deleted && p.deleted.length) || p.keys.length >= 3) addLog(p);
    });
  }

  function fmtAt(ms) { var d = new Date(Number(ms)); if (isNaN(d.getTime())) return ''; var z = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '/' + z(d.getMonth() + 1) + '/' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()); }
  function render(el) {
    var log = (X.get('deviceLog') || []).filter(function (e) { return e && typeof e === 'object'; }).slice().sort(function (a, b) { return Number(b.at) - Number(a.at); });
    var me = root.CMSCloud && CMSCloud.device ? CMSCloud.device() : '';
    var cols = [
      { label: '時間', render: function (e) { return esc(fmtAt(e.at)); } },
      { label: '裝置', render: function (e) { return esc(e.dev || '（舊版，沒有代號）') + (e.dev && e.dev === me ? ' ' + X.ui.tag('這一台', 'info') : ''); } },
      { label: '人員（登入帳號）', render: function (e) { return esc(e.by || ''); } },
      { label: '上傳了幾項資料', num: true, render: function (e) { return esc(String(e.n || 0)); } },
      { label: '刪除的資料', render: function (e) { return e.del && e.del.length ? '<b style="color:var(--bad,#b42318)">' + esc(e.del.length + ' 項：' + e.del.slice(0, 8).join('、') + (e.del.length > 8 ? ' 等' : '')) + '</b>' : '<span class="small" style="color:#9aa">—</span>'; } }
    ];
    el.innerHTML = X.ui.banner('info', '這一台裝置是 <b>' + esc(me || '（未知）') + '</b>。只記「重大操作」：一次刪除雲端資料、或一次上傳 3 項以上的資料（例如匯入備份、清空資料）。一般的輸入、登記不會記。') +
      X.ui.card('裝置同步紀錄（最近 ' + MAX_LOG + ' 筆）', X.ui.table(cols, log, { empty: '還沒有紀錄' }) +
        '<p class="small" style="margin:8px 0 0">帳號相同的裝置靠「裝置代號」分辨（系統＋瀏覽器＋4 碼）。換瀏覽器、清除瀏覽器資料後，代號會換一個新的。</p>');
  }
  X.registerPage({
    id: 'xDeviceLog', group: 'system', order: 6, stage: 'ready', admin: true,
    title: '裝置同步紀錄', sub: '重大操作（刪除資料、一次大量上傳）是哪一台裝置、誰做的',
    icon: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    render: render
  });
})(window, window.CMSX);
