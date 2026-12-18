/*
 * 裝盒（每日作業，xPackDay）
 *  - 把「禮盒換算」當天（可選第幾次）要裝的禮盒帶進來：預計＝禮盒換算的「需裝」（需求扣掉現貨撿貨後要裝的盒數）。
 *  - 現場填「實際裝了幾盒」，旁邊自動算差異；「帶入禮盒換算」＝把預計數填進還沒填的實際格，再改有差的就好。
 *  - 只是回報、對照：不扣任何庫存（包材、單條仍然只由禮盒換算的「使用」扣），所以不會重複計算。
 *  - 單條進貨：當天收到的單條數量（每天一份，不分第幾次），旁邊列出禮盒換算這一次需要的單條對照；只是登記，不改任何庫存。
 *  - 資料：db.packDay[日期][第幾次] = { items: { 禮盒 id: 實際盒數 }, by, at }；db.packDay[日期]._single = { 單條 id: 進貨數量 }。
 *    （2026-10-15 取消的舊「裝盒回報」packRecords 不受影響，也不再使用。）
 */
(function (X) {
  'use strict';
  if (!X) return;
  var esc = X.esc, num = X.num, fmt = X.fmt;
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  var st = { date: '', run: 1 };

  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function today() { return X.today(); }
  function shift(date, n) { var p = String(date).split('-').map(Number), t = new Date(p[0], p[1] - 1, p[2] + n); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }
  function md(date) { var m = /^\d{4}-(\d{2})-(\d{2})$/.exec(date || ''); return m ? Number(m[1]) + '/' + Number(m[2]) : ''; }
  function isSingle(p) { return String((p && p.category) || '').trim() === '單條'; }
  function codeCmp(a, b) { return String(a.code || '').localeCompare(String(b.code || ''), 'zh-TW', { numeric: true }); }
  function gc() { var p = X.pages && X.pages.xGiftConv; return p && p._fn ? p._fn : null; }

  function runNumsOf(date) {
    var d = X.get('giftConv'), day = isObj(d) && isObj(d[date]) ? d[date] : {}, r = isObj(day._r) ? day._r : {};
    return [1].concat(Object.keys(r).map(Number).filter(function (n) { return n >= 2; }).sort(function (a, b) { return a - b; }));
  }
  function saved(date, run) {
    var all = X.get('packDay'), day = isObj(all) && isObj(all[date]) ? all[date] : null, o = day && isObj(day[String(run)]) ? day[String(run)] : null;
    return o && isObj(o.items) ? o : { items: {} };
  }
  function slot(date, run) {
    var all = X.ensure('packDay'), day = all[date] || (all[date] = {}), o = day[String(run)] || (day[String(run)] = { items: {} });
    if (!isObj(o.items)) o.items = {};
    return o;
  }

  function singleIn(date) {
    var all = X.get('packDay'), day = isObj(all) && isObj(all[date]) ? all[date] : null;
    return day && isObj(day._single) ? day._single : {};
  }
  function setSingleIn(date, pid, raw) {
    var all = X.ensure('packDay'), day = all[date] || (all[date] = {}), t = String(raw == null ? '' : raw).trim();
    if (!isObj(day._single)) day._single = {};
    if (t === '') delete day._single[pid];
    else { var n = Math.max(0, Math.round(Number(t))); if (!isFinite(n)) return false; day._single[pid] = n; }
    if (!Object.keys(day._single).length) delete day._single;
    if (!Object.keys(day).length) delete all[date];
    return true;
  }
  // 單條進貨列：這一次禮盒換算需要的單條（禮盒＋單賣），加上已登記進貨的、以及手動加進來的
  var extraSingles = {};
  function singleRows(date, run) {
    var f = gc(), need = {}, rows = [], seen = {}, rec = singleIn(date);
    (f ? f.compute(date, run).singles || [] : []).forEach(function (x) { if (x && x.p) need[String(x.p.id)] = num(x.gift) + num(x.direct); });
    var byId = {}; X.products().filter(Boolean).forEach(function (p) { byId[String(p.id)] = p; });
    var ids = Object.keys(need).concat(Object.keys(rec)).concat(Object.keys(extraSingles[date] || {}));
    ids.forEach(function (id) {
      if (seen[id] || !byId[id] || !isSingle(byId[id])) return; seen[id] = 1;
      rows.push({ p: byId[id], need: need[id] || 0, got: rec[id] });
    });
    return rows.sort(function (a, b) { return codeCmp(a.p, b.p); });
  }
  function singleCard(date, run) {
    var rows = singleRows(date, run);
    var cols = [
      { label: '品號', render: function (r) { return esc(r.p.code || ''); } },
      { label: '單條', render: function (r) { return '<span style="white-space:normal">' + esc(r.p.name || '') + '</span>'; } },
      { label: '這一次需要', num: true, render: function (r) { return r.need > 0 ? '<b>' + esc(fmt(r.need, 2)) + '</b>' : '<span class="small" style="color:#9aa">—</span>'; } },
      { label: '當天進貨', num: true, render: function (r) {
        return '<input type="number" inputmode="numeric" min="0" step="1" data-pks="' + esc(String(r.p.id)) + '" aria-label="' + esc((r.p.name || '') + ' 單條進貨數') + '" value="' + (r.got == null || r.got === '' ? '' : esc(String(r.got))) + '" style="width:92px;padding:8px;border:1px solid var(--line-strong,#cfd8c8);border-radius:8px;font:inherit;font-size:18px;text-align:right">';
      } }
    ];
    var shown = {}; rows.forEach(function (r) { shown[String(r.p.id)] = 1; });
    var opts = '<option value="">＋ 加入其他單條…</option>' + X.products().filter(function (p) { return p && isSingle(p) && !shown[String(p.id)]; }).sort(codeCmp).map(function (p) { return '<option value="' + esc(String(p.id)) + '">' + esc((p.code ? p.code + ' ' : '') + (p.name || '')) + '</option>'; }).join('');
    var tot = rows.reduce(function (t, r) { return t + (r.got != null && r.got !== '' ? num(r.got) : 0); }, 0);
    return X.ui.card('單條進貨（' + md(date) + '）', X.ui.table(cols, rows, { empty: '這一次沒有需要的單條。要登記進貨，從下面「加入其他單條」選。' }) +
      '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:10px 0 0"><select id="pkAddSingle" aria-label="加入其他單條" style="padding:8px;border:1px solid var(--line-strong,#cfd8c8);border-radius:8px;font:inherit">' + opts + '</select>' +
      '<span id="pkSingleTotal">當天單條進貨共 <b>' + esc(fmt(tot, 2)) + '</b></span></div>' +
      '<p class="small" style="margin:8px 0 0">單條進貨<b>只是登記</b>（當天收到幾條），不會改任何庫存；「這一次需要」來自禮盒換算的單條需求（禮盒用的加單賣的）。進貨數是整天一份，不分第幾次。</p>');
  }

  // 這一次的列：禮盒換算的禮盒（預計＝需裝），加上已填過實際但現在沒有預計的品項（不讓資料藏起來）
  function rowsOf(date, run) {
    var f = gc(), byPid = f ? (f.compute(date, run).byPid || {}) : {}, sv = saved(date, run).items, out = [], seen = {};
    Object.keys(byPid).forEach(function (pid) {
      var r = byPid[pid]; if (!r || !r.p || isSingle(r.p)) return;
      var plan = num(r.pack); if (!(plan > 0) && !(num(r.pick) > 0)) return;
      seen[pid] = 1; out.push({ p: r.p, plan: plan, pick: num(r.pick), demand: num(r.demand), actual: sv[pid] });
    });
    Object.keys(sv).forEach(function (pid) {
      if (seen[pid]) return;
      var p = X.products().filter(Boolean).filter(function (x) { return String(x.id) === String(pid); })[0];
      if (p) out.push({ p: p, plan: 0, pick: 0, demand: 0, actual: sv[pid] });
    });
    return out.sort(function (a, b) { return codeCmp(a.p, b.p); });
  }
  function diffHtml(plan, actual) {
    if (actual == null || actual === '') return '<span class="small" style="color:#9aa">—</span>';
    var d = num(actual) - plan;
    return d === 0 ? '<span class="small">0</span>' : '<b style="color:' + (d < 0 ? 'var(--bad,#b42318)' : 'var(--warn,#b45309)') + '">' + (d > 0 ? '+' : '') + esc(fmt(d, 2)) + '</b>';
  }
  function totals(rows) {
    var plan = 0, act = 0, filled = 0;
    rows.forEach(function (r) { plan += r.plan; if (r.actual != null && r.actual !== '') { act += num(r.actual); filled++; } });
    return { plan: plan, act: act, filled: filled, n: rows.length };
  }
  function totalHtml(rows) {
    var t = totals(rows);
    return '預計共 <b>' + esc(fmt(t.plan, 2)) + '</b> 盒　實際已填 <b>' + esc(fmt(t.act, 2)) + '</b> 盒（' + t.filled + '／' + t.n + ' 個品項）' +
      (t.filled ? '　差異 ' + diffHtml(t.plan, t.act).replace(/<\/?span[^>]*>/g, '') : '');
  }

  function render(el) {
    if (!DATE_RE.test(st.date)) st.date = today();
    var f = gc(), nums = runNumsOf(st.date);
    if (nums.indexOf(st.run) < 0) st.run = 1;
    var rows = f ? rowsOf(st.date, st.run) : [];
    var bar = '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px">' +
      '<button type="button" class="btn gray" data-act="pk-prev" style="min-height:34px">‹ 前一天</button>' +
      '<input type="date" id="pkDate" value="' + esc(st.date) + '" aria-label="日期" style="padding:6px;border:1px solid var(--line-strong,#cfd8c8);border-radius:8px;font:inherit;font-size:18px;font-weight:700">' +
      '<button type="button" class="btn gray" data-act="pk-next" style="min-height:34px">後一天 ›</button>' +
      '<button type="button" class="btn gray" data-act="pk-today" style="min-height:34px">今天</button>' +
      '<span style="flex:1"></span>' +
      '<button type="button" class="btn primary" data-act="pk-pull" style="min-height:34px" title="把禮盒換算這一次的「需裝」盒數，填進還沒填的實際格（已經填的不動），再改有差的就好">帶入禮盒換算</button>' +
      '<button type="button" class="btn gray" data-act="pk-clear" style="min-height:34px">清空這一次</button></div>';
    var tabs = nums.length > 1 ? '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 10px"><b class="small">禮盒換算的次數</b>' +
      nums.map(function (n) { return '<button type="button" class="btn ' + (n === st.run ? 'primary' : 'gray') + '" data-act="pk-run" data-run="' + n + '" style="min-height:34px">第 ' + n + ' 次</button>'; }).join('') + '</div>' : '';
    var cols = [
      { label: '品號', render: function (r) { return esc(r.p.code || ''); } },
      { label: '禮盒', render: function (r) { return '<span style="white-space:normal">' + esc(r.p.name || '') + '</span>'; } },
      { label: '預計裝（需裝）', num: true, render: function (r) { return '<b>' + esc(fmt(r.plan, 2)) + '</b>' + (r.pick > 0 ? '<div class="small" style="color:#6b7">另撿貨 ' + esc(fmt(r.pick, 2)) + '</div>' : ''); } },
      { label: '實際裝', num: true, render: function (r) {
        return '<input type="number" inputmode="numeric" min="0" step="1" data-pk="' + esc(String(r.p.id)) + '" data-plan="' + r.plan + '" aria-label="' + esc((r.p.name || '') + ' 實際裝盒數') + '" value="' + (r.actual == null || r.actual === '' ? '' : esc(String(r.actual))) + '" style="width:92px;padding:8px;border:1px solid var(--line-strong,#cfd8c8);border-radius:8px;font:inherit;font-size:18px;text-align:right">';
      } },
      { label: '差異', num: true, render: function (r) { return '<span data-diff="' + esc(String(r.p.id)) + '">' + diffHtml(r.plan, r.actual) + '</span>'; } }
    ];
    var body = !f ? X.ui.empty('「禮盒換算」還沒載入，請重新整理後再試')
      : X.ui.table(cols, rows, { empty: md(st.date) + (nums.length > 1 ? ' 第 ' + st.run + ' 次' : '') + ' 禮盒換算沒有要裝的禮盒。先到「禮盒換算」填需求盒數。' }) +
        (rows.length ? '<p id="pkTotal" style="margin:10px 0 0">' + totalHtml(rows) + '</p>' : '');
    var s = saved(st.date, st.run);
    var note = X.ui.banner('info', '這一頁只是<b>回報與對照</b>：預計數來自「禮盒換算」，現場填實際裝了幾盒；<b>不會扣任何庫存</b>（包材、單條仍由禮盒換算的「使用」扣），所以不會重複計算。') +
      (s.at ? '<p class="small" style="margin:0 0 8px">最後修改：' + esc(s.by || '') + ' ' + esc(X.fmtTime ? X.fmtTime(Number(s.at)) : '') + '</p>' : '');
    el.innerHTML = bar + tabs + note + X.ui.card(md(st.date) + (nums.length > 1 ? ' 第 ' + st.run + ' 次' : '') + ' 裝盒', body) + (f ? singleCard(st.date, st.run) : '');
  }

  function setActual(date, run, pid, raw) {
    var s = String(raw == null ? '' : raw).trim(), o = slot(date, run);
    if (s === '') delete o.items[pid];
    else { var n = Math.max(0, Math.round(Number(s))); if (!isFinite(n)) return false; o.items[pid] = n; }
    o.by = X.userName(); o.at = Date.now();
    if (!Object.keys(o.items).length) { var day = X.ensure('packDay')[date]; delete day[String(run)]; if (!Object.keys(day).length) delete X.ensure('packDay')[date]; }
    return true;
  }

  function bind(el) {
    var timer = 0;
    el.onchange = function (e) {
      var t = e.target;
      if (t.id === 'pkAddSingle') { if (t.value) { (extraSingles[st.date] = extraSingles[st.date] || {})[t.value] = 1; render(el); } return; }
      if (t.matches && t.matches('[data-pks]')) {
        if (!setSingleIn(st.date, t.dataset.pks, t.value)) return;
        X.save({ silent: true });
        var s1 = el.querySelector('#pkSingleTotal'), rec = singleIn(st.date), sum = Object.keys(rec).reduce(function (a, k) { return a + num(rec[k]); }, 0);
        if (s1) s1.innerHTML = '當天單條進貨共 <b>' + esc(fmt(sum, 2)) + '</b>';
        return;
      }
      if (t.id === 'pkDate') { if (DATE_RE.test(t.value)) { st.date = t.value; st.run = 1; render(el); } return; }
      if (t.matches && t.matches('[data-pk]')) {
        if (!setActual(st.date, st.run, t.dataset.pk, t.value)) return;
        X.save({ silent: true });
        var d = el.querySelector('[data-diff="' + t.dataset.pk + '"]'); if (d) d.innerHTML = diffHtml(num(t.dataset.plan), t.value === '' ? null : t.value);
        var tt = el.querySelector('#pkTotal'); if (tt) tt.innerHTML = totalHtml(rowsOf(st.date, st.run));
      }
    };
    el.oninput = function (e) {
      var t = e.target; if (!(t.matches && t.matches('[data-pk]'))) return;
      var d = el.querySelector('[data-diff="' + t.dataset.pk + '"]'); if (d) d.innerHTML = diffHtml(num(t.dataset.plan), t.value === '' ? null : t.value);
    };
    el.onclick = function (e) {
      var b = e.target.closest && e.target.closest('[data-act]'); if (!b) return;
      var a = b.dataset.act;
      if (a === 'pk-prev') { st.date = shift(st.date, -1); st.run = 1; render(el); }
      else if (a === 'pk-next') { st.date = shift(st.date, 1); st.run = 1; render(el); }
      else if (a === 'pk-today') { st.date = today(); st.run = 1; render(el); }
      else if (a === 'pk-run') { st.run = Number(b.dataset.run) || 1; render(el); }
      else if (a === 'pk-pull') {
        var rows = rowsOf(st.date, st.run), n = 0;
        rows.forEach(function (r) { if ((r.actual == null || r.actual === '') && r.plan > 0) { setActual(st.date, st.run, String(r.p.id), String(r.plan)); n++; } });
        if (n) X.save({ silent: true });
        X.toast(n ? '已帶入 ' + n + ' 個品項的預計數（已經填的沒動），有差的請直接改' : (rows.length ? '每個品項都已經填過，沒有需要帶入的' : '禮盒換算這一次沒有要裝的禮盒'));
        render(el);
      }
      else if (a === 'pk-clear') {
        if (!Object.keys(saved(st.date, st.run).items).length) { X.toast('這一次還沒有填任何實際數'); return; }
        if (!confirm('要清空 ' + md(st.date) + (runNumsOf(st.date).length > 1 ? ' 第 ' + st.run + ' 次' : '') + ' 已填的實際裝盒數嗎？')) return;
        var all = X.ensure('packDay'), day = all[st.date]; if (day) { delete day[String(st.run)]; if (!Object.keys(day).length) delete all[st.date]; }
        X.save({ silent: true }); render(el);
      }
    };
  }

  X.registerPage({
    id: 'xPackDay', group: 'daily', order: 12, stage: 'ready', admin: true,
    title: '裝盒', sub: '把禮盒換算當天要裝的盒數帶進來，填實際裝了幾盒、看差異（只回報，不扣庫存）',
    icon: '<rect x="3" y="8" width="18" height="12" rx="1.5"/><path d="M3 12h18M12 8v12"/><path d="m8.5 16 2 2 4-4"/>',
    render: function (el) { render(el); bind(el); }
  });
})(window.CMSX);
