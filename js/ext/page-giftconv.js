/*
 * 禮盒換算（xGiftConv，規劃與庫存）
 * ---------------------------------------------------------------
 * 每天填「要裝幾盒」，自動換算出：
 *   1. 單條需求＝每個禮盒數量 × 「禮盒資料」裡的單條內容物（單條資料），再加上直接填的單賣單條 → 禮盒換算、單賣、總數量
 *   2. 包材領取＝每個禮盒（或單條）數量 × 「禮盒資料」裡的包材配方，各包材加總
 * 沒設單條內容物、但名稱和某個單條一樣的禮盒，當 1 盒＝1 條（同「計算規則」的 singlesSameName，關掉就不套用）。
 * 盒子、袖套的使用會直接聯動到「進貨與使用」的「使用」（2026-12-07）：這一天的「包材領取」裡，類別是盒子的包材（不含內襯、隔板），
 *   自動登記成這一天的「使用」（db.movements，type='use'、auto=true、gcDate＝日期、batchId＝'gc-日期'，標「自動連動」，不能單獨修改或撤銷）；
 *   數量改了、清空了，這些紀錄跟著改、跟著刪。只同步今天以前（含今天）的日期，還沒到的日子不寫（movements 不分日期都會算進庫存）。
 *   內襯、隔板不同步：它們本來就由折盒的連動規則登記使用，同步會重複扣。可以用「同步到使用」開關關掉（db.giftConvLinkOff）。
 * 「從總表帶入」（2026-12-07）：按一下，雲端後端讀入口網站總表 API（daily-summary）那一天每個品號的數字，
 *   單條＝總需求量；禮盒＝總需求量－期初現貨（最少 0），填進數量欄。不會直接蓋掉你手填的，有衝突會先問。
 * 需求與現貨（2026-12-17）：每個禮盒填的是「需求盒數」，現貨（入口網站總表）填需求當下記一份快照；需撿貨＝需求和現貨取小、需裝＝需求－現貨（最少 0）。
 *   只有「需裝」才換算單條、包材，也只有它記成「使用」；現貨夠的部分只列在撿貨清單，不扣任何數量。舊資料沒有現貨快照，現貨當 0，需裝＝需求，換算結果不變。
 * 同一天可以換算好幾次：「第 1 次」存在日期底下，第 2 次以後存在 _r；單條、包材是當天各次加總。
 * 資料：db.giftConv = { 'YYYY-MM-DD': { 品項 id: 需求, _s: { 品項 id: 現貨快照 }, _r: { '2': { q: { 品項 id: 需求 }, s: { 品項 id: 現貨快照 } } } } }（見 ext-core.js），所有人看到的一樣。
 * 換算只看目前進行中檔期的配方（db.recipes）與單條內容物（db.components）。
 */
(function (X) {
  'use strict';
  if (!X) return;
  var esc = X.esc;
  var st = { date: '', listedOnly: true, run: 1 };

  function today() { return X.today(); }
  function isSingle(p) { return String((p && p.category) || '').trim() === '單條'; }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase(); }
  function label(p) { return (p && p.code ? p.code + ' ' : '') + (p ? p.name : ''); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function shift(date, n) { var t = new Date(date + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.getUTCFullYear() + '-' + pad2(t.getUTCMonth() + 1) + '-' + pad2(t.getUTCDate()); }
  function md(date) { var m = /^\d{4}-(\d{2})-(\d{2})$/.exec(date || ''); return m ? Number(m[1]) + '/' + Number(m[2]) : ''; }
  function dayOf(date) { var o = X.get('giftConv'); return (o && !Array.isArray(o) && o[date]) || {}; }
  function codeCmp(a, b) { return String(a.code || '').localeCompare(String(b.code || ''), 'zh-TW', { numeric: true }); }

  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function rd(n) { return Math.round(n * 100) / 100; }
  // 一天底下的「需求」：第 1 次直接放在日期物件上（品項 id → 數量），_s＝現貨快照，_r＝第 2 次以後；以 _ 開頭的 key 不是品項
  function qtyKeys(o) { return Object.keys(o || {}).filter(function (k) { return k.charAt(0) !== '_'; }); }
  function runNums(date) {
    var r = dayOf(date)._r;
    return [1].concat(Object.keys(isObj(r) ? r : {}).map(Number).filter(function (n) { return n >= 2; }).sort(function (a, b) { return a - b; }));
  }
  // 取某一次的 { q: 需求, s: 現貨快照 }；create＝沒有就建起來（可寫入）
  function runOf(date, n, create) {
    var day = create ? (X.ensure('giftConv')[date] || (X.ensure('giftConv')[date] = {})) : dayOf(date);
    if (n === 1) {
      if (create && !isObj(day._s)) day._s = {};
      return { q: day, s: isObj(day._s) ? day._s : {} };
    }
    var r = isObj(day._r) ? day._r : (create ? (day._r = {}) : {}), o = r[String(n)];
    if (!o && create) o = r[String(n)] = { q: {}, s: {} };
    if (o && create) { if (!isObj(o.q)) o.q = {}; if (!isObj(o.s)) o.s = {}; }
    return o ? { q: o.q || {}, s: o.s || {} } : { q: {}, s: {} };
  }
  function liveStock(p) { try { var v = window.CMSStock && CMSStock.giftStock(p.id); return v == null ? null : Math.max(0, rd(X.num(v))); } catch (e) { return null; } }
  function prodOf(pid) { return X.products().filter(Boolean).filter(function (p) { return String(p.id) === String(pid); })[0] || null; }
  // 寫入一個品項的需求（qty＝null 清掉）；stock：undefined＝不動、null＝清掉、數字＝現貨快照
  function putQty(date, n, pid, qty, stock) {
    var r = runOf(date, n, true);
    if (qty == null) { delete r.q[pid]; delete r.s[pid]; return; }
    r.q[pid] = qty;
    if (stock === null) delete r.s[pid]; else if (stock !== undefined) r.s[pid] = stock;
  }
  // 整理：沒有任何內容的日子整個拿掉
  function prune(date) {
    var all = X.ensure('giftConv'), day = all[date];
    if (!day) return;
    if (isObj(day._s) && !Object.keys(day._s).length) delete day._s;
    if (isObj(day._r) && !Object.keys(day._r).length) delete day._r;
    if (!qtyKeys(day).length && !isObj(day._r)) delete all[date];
  }
  // 填需求：第一次填、而且是今天或以後的日子，就把當下的總表現貨記一份（之後要改可以直接改現貨格）
  function applyQty(date, n, pid, raw, save) {
    var p = prodOf(pid);
    if (raw === '') putQty(date, n, pid, null);
    else {
      var q = Math.max(0, rd(Number(raw))) || 0, r = runOf(date, n, true), snap;
      if (p && !isSingle(p) && n === 1 && r.s[pid] == null && date >= today()) { var lv = liveStock(p); if (lv != null) snap = lv; }
      putQty(date, n, pid, q, snap);
    }
    if (save) { prune(date); X.save({ silent: true }); }
  }
  function setQty(date, n, pid, qty, stock) { putQty(date, n, pid, qty, stock); prune(date); X.save({ silent: true }); }

  // ---------- 盒子、袖套的使用 → 聯動到「進貨與使用」 ----------
  function linkOn() { var d = X.db(); return !(d && d.giftConvLinkOff === true); }
  function linkable(m) { return /盒/.test(String((m && m.category) || '')) && !/內襯|隔板/.test(String((m && m.name) || '')); }
  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  // 讓這一天的自動「使用」紀錄和換算結果一致；回傳有沒有改動
  function syncUse(date) {
    if (!linkOn() || !/^\d{4}-\d{2}-\d{2}$/.test(date || '') || date > today()) return false;
    var movs = X.ensure('movements'), r = compute(date), want = {}, changed = false;
    r.mats.forEach(function (x) { if (linkable(x.m) && x.qty > 0) want[String(x.m.id)] = x.qty; });
    for (var i = movs.length - 1; i >= 0; i--) {
      var rec = movs[i];
      if (!isObj(rec) || rec.gcDate !== date || rec.voided === true) continue;
      var k = String(rec.materialId);
      if (want[k] == null) { movs.splice(i, 1); changed = true; }
      else {
        if (X.num(rec.qty) !== want[k]) { rec.qty = want[k]; rec.by = X.userName(); rec.at = Date.now(); changed = true; }
        delete want[k];
      }
    }
    var at = Date.now(), by = X.userName();
    Object.keys(want).forEach(function (mid) {
      movs.push({ id: X.uid('mv'), batchId: 'gc-' + date, at: at, by: by, date: date, materialId: mid, type: 'use', qty: want[mid], note: '禮盒換算 ' + md(date), voided: false, auto: true, gcDate: date });
      changed = true;
    });
    if (changed) X.save({ silent: true });
    return changed;
  }
  function linkedCount(date) { return X.ensure('movements').filter(function (x) { return isObj(x) && x.gcDate === date && x.voided !== true; }).length; }

  // ---------- 換算 ----------
  // only＝只算某一次（匯出用）；不給＝當天各次加總
  function compute(date, only) {
    var prods = X.products().filter(Boolean), byId = {}, singleByName = {}, comps = {}, recs = {};
    prods.forEach(function (p) { byId[String(p.id)] = p; if (isSingle(p) && !singleByName[norm(p.name)]) singleByName[norm(p.name)] = p; });
    X.components().forEach(function (c) { if (c) (comps[String(c.productId)] = comps[String(c.productId)] || []).push({ sid: String(c.componentProductId), qty: X.num(c.qty) }); });
    X.recipes().forEach(function (r) { if (r) (recs[String(r.productId)] = recs[String(r.productId)] || []).push({ mid: String(r.materialId), qty: X.num(r.qty) }); });
    var sameOk = !window.CMSRules || CMSRules.get('singlesSameName');
    var singles = {}, mats = {}, noComp = [], noRecipe = [], total = 0, byPid = {}, rows = [], allRuns = runNums(date), runs = only ? [only] : allRuns;
    // 每一次、每個品項：需求、現貨撿貨（需求和當時現貨取小）、需裝（需求－撿貨）
    runs.forEach(function (n) {
      var idx = allRuns.indexOf(n), r = runOf(date, n, false);
      qtyKeys(r.q).forEach(function (pid) {
        var q = X.num(r.q[pid]), p = byId[pid];
        if (!p || !(q > 0)) return;
        var stock = isSingle(p) || n !== 1 ? 0 : Math.max(0, X.num(r.s[pid])), pick = Math.min(q, stock), pack = rd(q - pick); // 第 2 次以後不看現貨：需求全部要裝
        if (!byPid[pid]) { byPid[pid] = { p: p, demand: 0, pick: 0, pack: 0, runs: [] }; rows.push(byPid[pid]); }
        var row = byPid[pid]; row.demand += q; row.pick += pick; row.pack += pack; row.runs.push({ i: idx + 1, q: q, pick: pick, pack: pack });
        total += q;
      });
    });
    var packTotal = 0;
    rows.forEach(function (row) {
      row.demand = rd(row.demand); row.pick = rd(row.pick); row.pack = rd(row.pack);
      var p = row.p, pid = String(p.id), q = row.pack;
      if (!(q > 0)) return;
      packTotal += q;
      if (isSingle(p)) {
        var s = singles[pid] = singles[pid] || { p: p, gift: 0, direct: 0 };
        s.direct += q;
      } else {
        var list = comps[pid];
        if (!list || !list.length) { var same = sameOk ? singleByName[norm(p.name)] : null; list = same ? [{ sid: String(same.id), qty: 1 }] : []; }
        if (!list.length) noComp.push(p);
        list.forEach(function (c) {
          var sp = byId[c.sid];
          if (!sp) return;
          var srow = singles[c.sid] = singles[c.sid] || { p: sp, gift: 0, direct: 0 };
          srow.gift += q * c.qty;
        });
      }
      var rl = recs[pid] || [];
      if (!rl.length && !isSingle(p)) noRecipe.push(p);
      rl.forEach(function (r2) { mats[r2.mid] = (mats[r2.mid] || 0) + q * r2.qty; });
    });
    rows.sort(function (a, b) { return ((isSingle(a.p) ? 1 : 0) - (isSingle(b.p) ? 1 : 0)) || codeCmp(a.p, b.p); });
    var srows = Object.keys(singles).map(function (k) { return singles[k]; }).sort(function (a, b) { return codeCmp(a.p, b.p); });
    var mrows = X.materials().filter(function (m) { return m && mats[String(m.id)] > 0; }).map(function (m) { return { m: m, qty: Math.round(mats[String(m.id)] * 100) / 100 }; });
    return { rows: rows, byPid: byPid, picks: rows.filter(function (x) { return x.pick > 0; }), singles: srows, mats: mrows, noComp: noComp, noRecipe: noRecipe, total: total, packTotal: rd(packTotal), runs: runs.length };
  }

  // ---------- 畫面 ----------
  function inputRows() {
    var r = runOf(st.date, st.run, false), prods = X.products().filter(Boolean);
    return prods.filter(function (p) { return !st.listedOnly || p.isListedCurrent === true || X.num(r.q[String(p.id)]) > 0; }).sort(function (a, b) {
      return ((isSingle(a) ? 1 : 0) - (isSingle(b) ? 1 : 0)) || codeCmp(a, b);
    });
  }
  var TD = 'padding:4px 8px;border:1px solid var(--line,#e3e7ef)';
  function stockCellHtml(p, r) {
    if (isSingle(p)) return '';
    if (st.run !== 1) return '<span class="small" title="第 2 次以後不看現貨，需求全部要裝">不看</span>';
    var sv = r.s[String(p.id)];
    if (sv != null) return '<input type="number" min="0" step="any" inputmode="numeric" data-stock="' + esc(p.id) + '" value="' + esc(sv) + '" aria-label="' + esc(label(p) + ' 現貨') + '" style="width:70px;text-align:right;border:0;background:transparent;font:inherit">';
    var lv = st.date >= today() ? liveStock(p) : null;
    return lv != null ? '<span class="small" style="color:var(--muted,#667)" title="目前總表現貨；填了需求就會記下這個數字">' + X.fmt(lv) + '</span>' : '<span class="small">—</span>';
  }
  function pickPack(r, pid) { var q = X.num(r.q[pid]), sv = st.run !== 1 ? 0 : Math.max(0, X.num(r.s[pid])), pk = Math.min(q, sv); return { q: q, pick: pk, pack: rd(q - pk) }; }
  function inputTable() {
    var r = runOf(st.date, st.run, false), list = inputRows();
    if (!list.length) return X.ui.empty('沒有品項。到「禮盒資料」勾選「本期上架」，或取消上面的「只顯示本期上架」。');
    var body = list.map(function (p) {
      var pid = String(p.id), v = r.q[pid], pp = pickPack(r, pid), single = isSingle(p);
      return '<tr><td style="' + TD + ';white-space:nowrap">' + esc(p.code || '') + '</td>' +
        '<td style="' + TD + '">' + esc(p.name || '') + (single ? ' <span class="small" style="color:var(--muted,#667)">單條</span>' : '') + '</td>' +
        '<td style="padding:2px 4px;border:1px solid var(--line,#e3e7ef);background:#fffbe9"><input type="number" min="0" step="any" inputmode="numeric" data-qty="' + esc(p.id) + '" value="' + (v != null ? esc(v) : '') + '" aria-label="' + esc(label(p) + ' 需求') + '" style="width:76px;text-align:right;border:0;background:transparent;font:inherit"></td>' +
        '<td style="' + TD + ';text-align:right" data-stockcell="' + esc(p.id) + '">' + stockCellHtml(p, r) + '</td>' +
        '<td style="' + TD + ';text-align:right" data-pick="' + esc(p.id) + '">' + (!single && pp.q > 0 && pp.pick > 0 ? X.fmt(pp.pick) : '—') + '</td>' +
        '<td style="' + TD + ';text-align:right;font-weight:700" data-pack="' + esc(p.id) + '">' + (pp.q > 0 ? X.fmt(pp.pack) : '—') + '</td></tr>';
    }).join('');
    return '<div class="tablewrap" style="max-height:70vh;overflow:auto"><table class="sheet-table" style="border-collapse:collapse;width:100%"><thead><tr><th>品號</th><th>品名</th><th>需求</th><th title="填需求當下的總表現貨（可以直接改）">現貨</th><th title="需求和現貨取小：從現貨撿出來，不換算、不扣數量">撿貨</th><th title="需求－現貨（最少 0）：要裝的盒數，才換算單條與包材">需裝</th></tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  // 邊打邊算：只更新這一次每一列的撿貨、需裝
  function paintRows(el) {
    var r = runOf(st.date, st.run, false);
    el.querySelectorAll('[data-pick]').forEach(function (c) { var pid = c.dataset.pick, pp = pickPack(r, pid), p = prodOf(pid); c.textContent = p && !isSingle(p) && pp.q > 0 && pp.pick > 0 ? X.fmt(pp.pick) : '—'; });
    el.querySelectorAll('[data-pack]').forEach(function (c) { var pp = pickPack(r, c.dataset.pack); c.textContent = pp.q > 0 ? X.fmt(pp.pack) : '—'; });
  }
  function outHtml() {
    var r = compute(st.date), warn = '';
    if (r.noComp.length) warn += X.ui.banner('warn', '這些禮盒沒有設定<b>單條內容物</b>，換算不到單條：' + r.noComp.map(function (p) { return esc(p.name); }).join('、') + '。到「禮盒資料」補上。');
    if (r.noRecipe.length) warn += X.ui.banner('warn', '這些禮盒沒有設定<b>包材配方</b>，換算不到包材：' + r.noRecipe.map(function (p) { return esc(p.name); }).join('、') + '。到「禮盒資料」補上。');
    if (!r.total) return warn + X.ui.card('換算結果', X.ui.empty('左邊填上 ' + md(st.date) + ' 的需求盒數，這裡就會算出要撿的貨、需要的單條與包材。') + (linkOn() ? '<p class="small" style="margin:8px 0 0">盒子、袖套的使用會直接記到「進貨與使用」的「使用」。</p>' : ''));
    var pickCard = '';
    if (r.picks.length) {
      var multi = r.runs > 1;
      pickCard = X.ui.card('撿貨清單（現貨夠的部分，不扣單條與包材）', X.ui.table([
        { label: '禮盒', render: function (x) { return '<b>' + esc(x.p.name || '') + '</b> <span class="small">' + esc(x.p.code || '') + '</span>'; } },
        { label: '需求', num: true, render: function (x) { return X.fmt(x.demand); } },
        { label: '現貨撿貨', num: true, render: function (x) { return '<b style="background:#cfe0f7;padding:1px 8px;border-radius:4px">' + X.fmt(x.pick) + '</b>'; } },
        { label: '需裝（要換算）', num: true, render: function (x) { return x.pack > 0 ? X.fmt(x.pack) : '0'; } }
      ].concat(multi ? [{ label: '各次', render: function (x) { return x.runs.map(function (u) { return '第 ' + u.i + ' 次：撿 ' + X.fmt(u.pick) + '／裝 ' + X.fmt(u.pack); }).join('<br>'); } }] : []), r.picks, { empty: '' }) +
        '<p class="small" style="margin:6px 0 0">撿貨＝需求和當時現貨取小，只列在這裡；只有「需裝」才換算成單條、包材，也才記成使用。</p>');
      if (!r.packTotal) pickCard = X.ui.banner('info', '這一天的需求現貨都夠，只要撿貨，不用裝盒，所以沒有單條與包材的需求。') + pickCard;
    }
    var sTotals = r.singles.reduce(function (t, s) { return { gift: t.gift + s.gift, direct: t.direct + s.direct }; }, { gift: 0, direct: 0 });
    var sTable = r.singles.length ? X.ui.table([
      { label: '單條', render: function (s) { return '<b>' + esc(s.p.name || '') + '</b> <span class="small">' + esc(s.p.code || '') + '</span>'; } },
      { label: '禮盒換算', num: true, render: function (s) { return s.gift ? X.fmt(s.gift) : '<span class="small">—</span>'; } },
      { label: '單賣', num: true, render: function (s) { return s.direct ? X.fmt(s.direct) : '<span class="small">—</span>'; } },
      { label: '總數量', num: true, render: function (s) { return '<b style="background:#ffe08a;padding:1px 8px;border-radius:4px">' + X.fmt(s.gift + s.direct) + '</b>'; } }
    ], r.singles, { empty: '' }) + '<p class="small" style="margin:6px 0 0">合計：禮盒換算 ' + X.fmt(sTotals.gift) + '、單賣 ' + X.fmt(sTotals.direct) + '、總數量 <b>' + X.fmt(sTotals.gift + sTotals.direct) + '</b></p>' : X.ui.empty('沒有單條需求');
    var future = st.date > today(), on = linkOn();
    var mTable = r.mats.length ? X.ui.table([
      { label: '包材', render: function (m) { return '<b>' + esc(m.m.name || X.materialLabel(m.m)) + '</b>' + (m.m.code ? ' <span class="small">' + esc(m.m.code) + '</span>' : ''); } },
      { label: '總數量', num: true, render: function (m) { return '<b style="background:#cfe6bf;padding:1px 8px;border-radius:4px">' + X.fmt(m.qty) + '</b> <span class="small">' + esc(m.m.unit || '') + '</span>'; } },
      { label: '進貨與使用', render: function (m) { return !linkable(m.m) ? '<span class="small" title="內襯、隔板由折盒的連動規則登記使用，這裡不重複記">不同步</span>' : (!on ? X.ui.tag('同步已關', 'muted') : (future ? X.ui.tag('還沒到這天', 'warn') : X.ui.tag('已記成使用', 'ok')));
      } }
    ], r.mats, { empty: '' }) : X.ui.empty('沒有包材需求');
    var linkNote = '<label style="display:flex;gap:6px;align-items:center;margin:8px 0 0"><input type="checkbox" id="gcLink"' + (on ? ' checked' : '') + '> <span class="small"><b>盒子、袖套的使用直接記到「進貨與使用」的「使用」</b>' + (on ? (future ? '（這一天還沒到，到當天開啟這頁才會寫進去）' : '（' + md(st.date) + ' 目前 ' + linkedCount(st.date) + ' 筆自動連動的使用紀錄；改數量會跟著改）') : '（已關閉）') + '</span></label>';
    var multiNote = r.runs > 1 ? X.ui.banner('info', md(st.date) + ' 共換算 ' + r.runs + ' 次，下面的單條、包材是<b>當天各次加總</b>。') : '';
    return warn + multiNote + pickCard + X.ui.card('單條需求（需調整）', sTable) + X.ui.card('包材領取', mTable + linkNote);
  }

  function cntOf(date, n) { var r = runOf(date, n, false); return qtyKeys(r.q).filter(function (k) { return X.num(r.q[k]) > 0; }).length; }
  function render(el) {
    if (!st.date) st.date = today();
    try { syncUse(st.date); } catch (e) { console.warn('禮盒換算：同步使用失敗', e); }
    var nums = runNums(st.date);
    if (nums.indexOf(st.run) < 0) st.run = 1;
    var cnt = cntOf(st.date, st.run);
    var bar = '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px">' +
      '<button type="button" class="btn gray" data-act="gc-prev" style="min-height:34px">‹ 前一天</button>' +
      '<input type="date" id="gcDate" value="' + esc(st.date) + '" aria-label="日期" style="padding:6px;border:1px solid var(--line-strong,#cfd8c8);border-radius:8px;font:inherit;font-size:18px;font-weight:700">' +
      '<button type="button" class="btn gray" data-act="gc-next" style="min-height:34px">後一天 ›</button>' +
      '<button type="button" class="btn gray" data-act="gc-today" style="min-height:34px">今天</button>' +
      '<span class="small">已填 ' + cnt + ' 個品項</span>' +
      '<label style="display:inline-flex;gap:6px;align-items:center;margin-left:8px"><input type="checkbox" id="gcListed"' + (st.listedOnly ? ' checked' : '') + '> <span class="small">只顯示本期上架</span></label>' +
      '<span style="flex:1"></span>' +
      '<button type="button" class="btn primary" data-act="gc-pull" style="min-height:34px" title="從入口網站總表帶入這一天的需求量與期初現貨（填進目前這一次）">從總表帶入</button>' +
      '<button type="button" class="btn gray" data-act="gc-copy" style="min-height:34px" title="把前一天第 1 次填的需求帶到這一天（這一天要是空的才行）">複製前一天</button>' +
      '<button type="button" class="btn gray" data-act="gc-clear" style="min-height:34px">清空這天</button>' +
      '<button type="button" class="btn gray" data-act="gc-export" style="min-height:34px">匯出 Excel</button>' +
      (runNums(st.date).length > 1 ? '<button type="button" class="btn gray" data-act="gc-export-sum" style="min-height:34px" title="各次的單條、包材加起來，另外一個檔案（不放在每一次的匯出裡）">匯出當天加總</button>' : '') + '</div>';
    var tabs = '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 10px"><b class="small">當天換算</b>' +
      nums.map(function (n, i) { var c = cntOf(st.date, n); return '<button type="button" class="btn ' + (n === st.run ? 'primary' : 'gray') + '" data-act="gc-run" data-run="' + n + '" style="min-height:34px">第 ' + (i + 1) + ' 次' + (c ? '（' + c + '）' : '') + '</button>'; }).join('') +
      '<button type="button" class="btn gray" data-act="gc-run-add" style="min-height:34px" title="同一天要再換算一次（例如下午又要裝一批）：新增一份數量表，單條、包材當天加總">＋ 新增一次</button>' +
      (nums.length > 1 ? '<button type="button" class="btn gray" data-act="gc-run-del" style="min-height:34px">' + (st.run === 1 ? '清空這一次' : '刪除這一次') + '</button>' : '') + '</div>';
    el.innerHTML = bar + tabs + '<div style="display:grid;grid-template-columns:minmax(300px,480px) minmax(0,1fr);gap:14px;align-items:start" class="gc-grid">' +
      '<div>' + pullNoteHtml() + X.ui.card(md(st.date) + ' 第 ' + (nums.indexOf(st.run) + 1) + ' 次：填需求的盒數', (st.run !== 1 ? '<p class="small" style="margin:0 0 8px">第 2 次以後<b>不看現貨</b>：需求全部要裝，不算撿貨。</p>' : '') + inputTable()) + '</div><div id="gcOut">' + outHtml() + '</div></div>' +
      '<p class="small" style="margin:10px 0 0">在左邊填每天的<b>需求盒數</b>（禮盒），單賣的單條也可以填。<b>現貨</b>是第 1 次填需求當下入口網站總表的現貨（可以改；第 2 次以後不看現貨，需求全部要裝）：<b>撿貨</b>＝需求和現貨取小，從現貨撿出來，不換算、不扣數量；<b>需裝</b>＝需求－現貨（最少 0），才換算：<b>單條需求</b>＝需裝盒數 × 「禮盒資料」的單條內容物（加上直接填的單賣單條）；<b>包材領取</b>＝需裝盒數 × 「禮盒資料」的包材配方。同一天要換算好幾次就按「＋ 新增一次」，單條、包材是各次加總。換算用目前進行中檔期的配方。填完離開格子就會儲存，大家看到的一樣。</p>';
    var g = el.querySelector('.gc-grid');
    if (g && window.matchMedia && window.matchMedia('(max-width: 760px)').matches) g.style.gridTemplateColumns = '1fr';
  }

  function refreshOut(el) {
    var o = el.querySelector('#gcOut'); if (o) o.innerHTML = outHtml();
    var sp = el.querySelector('.small'); if (sp && /^已填/.test(sp.textContent)) sp.textContent = '已填 ' + cntOf(st.date, st.run) + ' 個品項';
  }

  // ---------- 從總表帶入 ----------
  var pullNote = null; // { date, text, tone }
  function pullNoteHtml() { return pullNote && pullNote.date === st.date ? X.ui.banner(pullNote.tone || 'info', pullNote.text) : ''; }
  function pullFromLedger(el) {
    if (!window.CMSAuth || !CMSAuth.api) { X.toast('要登入後才能從總表帶入'); return; }
    var date = st.date;
    X.toast('從總表讀取 ' + md(date) + ' 中…');
    CMSAuth.api('hqSummary', { date: date }).then(function (j) {
      if (date !== st.date) return; // 讀取中換了日期
      if (!j.rows || !j.rows.length) { pullNote = { date: date, tone: 'warn', text: '總表 ' + esc(md(date)) + ' 沒有資料（還沒開帳、公休，或還沒到這一天）。' }; render(el); bind(el); return; }
      var byCode = {}, fill = {}, unmatched = [], nS = 0, nG = 0;
      X.products().forEach(function (p) { if (p && p.code) byCode[String(p.code).trim()] = p; });
      j.rows.forEach(function (r) {
        var p = byCode[String(r.c || '').trim()], dem = X.num(r.d), open = X.num(r.o);
        if (!p) { if (dem > 0) unmatched.push(r.c + (r.n ? ' ' + r.n : '') + '（' + X.fmt(dem) + '）'); return; }
        var q = rd(dem);
        if (q > 0) { fill[String(p.id)] = { q: q, s: isSingle(p) ? null : Math.max(0, rd(open)) }; if (isSingle(p)) nS++; else nG++; }
      });
      var cur = runOf(date, st.run, false).q, diff = Object.keys(fill).filter(function (id) { return cur[id] != null && X.num(cur[id]) > 0 && X.num(cur[id]) !== fill[id].q; });
      var replace = true;
      if (diff.length) replace = confirm(diff.length + ' 個品項已經填了和總表不一樣的數量。\n\n按「確定」：用總表的數字取代。\n按「取消」：這些保留你填的，只補還沒填的。');
      var n = 0;
      Object.keys(fill).forEach(function (id) {
        var has = cur[id] != null && X.num(cur[id]) > 0;
        if (has && !replace) return;
        putQty(date, st.run, id, fill[id].q, st.run !== 1 || fill[id].s == null ? null : fill[id].s); n++;
      });
      prune(date); X.save({ silent: true });
      pullNote = { date: date, tone: n ? 'ok' : 'info', text: '已從總表帶入 <b>' + n + '</b> 個品項（單條 ' + nS + '、禮盒 ' + nG + '）' + (j.status === 'open' ? '；<b>這一天總表還沒鎖帳，是即時數字，會變</b>' : '') + '。單條＝總需求量；禮盒＝需求量，現貨＝期初現貨（需求比現貨小的，只撿貨、不換算）。' +
        (unmatched.length ? '<br>總表有需求、但 App 的「禮盒資料／單條資料」找不到<b>同品號</b>的（沒帶入）：' + esc(unmatched.slice(0, 12).join('、')) + (unmatched.length > 12 ? ' 等 ' + unmatched.length + ' 個' : '') : '') };
      render(el); bind(el);
    }).catch(function (e) { X.toast('從總表帶入失敗：' + (e && e.message ? e.message : e)); });
  }

  // ---------- Excel（版面同你原本的 Excel：左邊品號／品名／數量，右邊「需調整」單條表與「包材領取」）----------
  function exportXlsx() {
    if (typeof X.buildXlsx !== 'function') { X.toast('匯出功能還沒載入，請重新整理後再試'); return; }
    var r = compute(st.date, st.run), prods = X.products().filter(Boolean), bp = r.byPid; // 每次匯出都是當次（目前選的這一次）
    var nums = runNums(st.date), tag = nums.length > 1 ? ' 第' + (nums.indexOf(st.run) + 1) + '次' : '';
    var grid = [], put = function (ri, ci, v) { (grid[ri] = grid[ri] || [])[ci] = v; };
    var C_HDR = { bold: true, align: 'center', border: true }, C_BOX = { border: true }, C_NUM = { border: true, align: 'right' };
    // 標題（日期）與左邊：所有品項依品號排（禮盒、單條混在一起），數量欄填的盒數
    put(0, 0, { v: md(st.date) + tag + ' 需裝盒', st: { bold: true, size: 26, align: 'center' } });
    put(1, 0, { v: '品號', st: { bold: true, align: 'center' } }); put(1, 1, { v: '品名', st: { bold: true, align: 'center' } }); put(1, 2, { v: '數量', st: { bold: true, align: 'center' } });
    var left = prods.filter(function (p) { return !st.listedOnly || p.isListedCurrent === true || bp[String(p.id)]; }).sort(codeCmp);
    left.forEach(function (p, i) {
      var q = bp[String(p.id)] ? bp[String(p.id)].pack : 0; // 數量＝需裝（現貨撿貨的部分另列在右下「撿貨」）
      put(2 + i, 0, p.code || ''); put(2 + i, 1, p.name || '');
      if (q > 0) put(2 + i, 2, { v: q, st: { align: 'right' } });
    });
    // 右上：需調整（單條）：費雪類（紫）在前、蛋捲類（灰）在後；禮盒＝禮盒換算、單條＝單賣、總數量＝兩者相加
    var sm = {}; r.singles.forEach(function (s) { sm[String(s.p.id)] = s; });
    var singles = prods.filter(function (p) { return isSingle(p) && (p.isListedCurrent === true || sm[String(p.id)]); }).sort(function (a, b) {
      return ((X.isEggGift(a) ? 1 : 0) - (X.isEggGift(b) ? 1 : 0)) || codeCmp(a, b);
    });
    put(2, 4, { v: '需調整', st: { bold: true, align: 'center', border: true, fill: 'F4B183' } });
    put(2, 5, { v: '禮盒', st: C_HDR }); put(2, 6, { v: '單條', st: C_HDR }); put(2, 7, { v: '總數量', st: { bold: true, align: 'center', border: true, fill: 'FFE699' } });
    var row = 3;
    singles.forEach(function (p) {
      var s = sm[String(p.id)] || { gift: 0, direct: 0 }, rr = row + 1;
      put(row, 4, { v: p.name || '', st: { border: true, fill: X.isEggGift(p) ? 'D9D9D9' : 'B4A7D6' } });
      put(row, 5, s.gift ? { v: s.gift, st: C_NUM } : { v: '', st: C_BOX });
      put(row, 6, s.direct ? { v: s.direct, st: C_NUM } : { v: '', st: C_BOX });
      put(row, 7, { v: s.gift + s.direct, f: 'SUM(F' + rr + ':G' + rr + ')', st: { border: true, align: 'right', bold: true, fill: 'FFE699' } });
      row++;
    });
    // 右下：包材領取（有需求的，加上目前配方裡用到的包材，沒需求的留白）
    row += 2;
    put(row, 4, { v: '包材領取', st: { bold: true, align: 'center', border: true, fill: 'A9D08E' } }); put(row, 5, { v: '總數量', st: { bold: true, align: 'center', border: true, fill: 'F8CBAD' } });
    row++;
    var need = {}; r.mats.forEach(function (m) { need[String(m.m.id)] = m.qty; });
    var used = {}; X.recipes().forEach(function (rc) { var p = rc && prods.find(function (x) { return String(x.id) === String(rc.productId); }); if (p && (p.isListedCurrent === true || bp[String(p.id)])) used[String(rc.materialId)] = true; });
    X.materials().filter(function (m) { return m && (need[String(m.id)] > 0 || used[String(m.id)]); }).forEach(function (m) {
      put(row, 4, { v: m.name || X.materialLabel(m), st: C_BOX });
      put(row, 5, need[String(m.id)] > 0 ? { v: need[String(m.id)], st: { border: true, align: 'right', fill: 'F8CBAD' } } : { v: '', st: { border: true, fill: 'F8CBAD' } });
      row++;
    });
    // 同一張工作表，上面是需裝盒（單條、包材），下面是叫揀貨（現貨撿貨清單，不換算）
    var top = Math.max(grid.length, row) + 1, multi = r.runs > 1, PH = { bold: true, align: 'center', border: true, fill: '9DC3E6' };
    // 只有當天第一次才有叫揀貨（第 2 次起不管現貨，不撿貨），之後的匯出只有需裝盒
    var hasPick = nums.indexOf(st.run) <= 0, pr = top - 1, heights = { 0: 42 };
    if (hasPick) {
      put(top, 0, { v: md(st.date) + tag + ' 叫揀貨', st: { bold: true, size: 26, align: 'center' } });
      put(top + 1, 0, { v: '品號', st: PH }); put(top + 1, 1, { v: '品名', st: PH });
      put(top + 1, 2, { v: '撿貨數量', st: { bold: true, align: 'center', border: true, fill: 'FFE699' } });
      if (multi) put(top + 1, 4, { v: '各次', st: PH });
      put(top + 1, 5, { v: '需求', st: PH }); put(top + 1, 6, { v: '需裝', st: PH });
      pr = top + 2;
      r.picks.forEach(function (x) {
        put(pr, 0, { v: x.p.code || '', st: C_BOX }); put(pr, 1, { v: x.p.name || '', st: C_BOX });
        put(pr, 2, { v: x.pick, st: { border: true, align: 'right', bold: true, fill: 'FFF2CC' } });
        if (multi) put(pr, 4, { v: x.runs.map(function (u) { return '第' + u.i + '次 撿' + u.pick + '／裝' + u.pack; }).join('、'), st: C_BOX });
        put(pr, 5, { v: x.demand, st: C_NUM }); put(pr, 6, { v: x.pack, st: C_NUM });
        pr++;
      });
      if (r.picks.length) { put(pr, 1, { v: '合計', st: { bold: true, align: 'right' } }); put(pr, 2, { v: r.picks.reduce(function (t, x) { return t + x.pick; }, 0), f: 'SUM(C' + (top + 3) + ':C' + pr + ')', st: { border: true, align: 'right', bold: true, fill: 'FFE699' } }); pr++; }
      else { put(pr, 0, { v: '這一天沒有要撿的貨（需求都要裝，或沒有現貨）', st: { color: '7F7F7F' } }); pr++; }
    }
    if (hasPick) heights[top] = 42;
    var extraMerge = [];
    var nRows = Math.max(grid.length, pr), rows = [];
    for (var i = 0; i < nRows; i++) { var rw = grid[i] || [], out = []; for (var j = 0; j < 8; j++) out.push(rw[j] == null ? '' : rw[j]); rows.push(out); }
    // A4 直式，寬、高都縮到剛好一頁
    var blob = X.buildXlsx([{ name: md(st.date).replace('/', '-'), widths: [14, 26, 10, 3, 26, 11, 11, 13], rows: rows, noFreeze: true, merges: ['A1:C1'].concat(hasPick ? ['A' + (top + 1) + ':C' + (top + 1)] : []).concat(extraMerge), rowHeights: heights, page: { orient: 'portrait', fit: true, fitH: true, center: true, vcenter: false, margin: 0.4, footer: true } }]), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = '禮盒換算_' + st.date + (nums.length > 1 ? '_第' + (nums.indexOf(st.run) + 1) + '次' : '') + '.xlsx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  // 當天加總（單條、包材）：另外一個檔案，不放在每一次的匯出裡；當天有 2 次以上才有
  function exportTotalXlsx() {
    if (typeof X.buildXlsx !== 'function') { X.toast('匯出功能還沒載入，請重新整理後再試'); return; }
    var nums = runNums(st.date);
    if (nums.length < 2) { X.toast('這一天只有 1 次換算，不用另外加總'); return; }
    var tot = compute(st.date), grid = [], put = function (ri, ci, v) { (grid[ri] = grid[ri] || [])[ci] = v; };
    var C_BOX = { border: true }, PH = { bold: true, align: 'center', border: true, fill: '9DC3E6' };
    put(0, 0, { v: md(st.date) + ' 當天加總（共 ' + nums.length + ' 次）', st: { bold: true, size: 26, align: 'center' } });
    put(1, 0, { v: '單條品號', st: PH }); put(1, 1, { v: '單條', st: PH }); put(1, 2, { v: '總數量', st: { bold: true, align: 'center', border: true, fill: 'FFE699' } });
    put(1, 4, { v: '包材', st: { bold: true, align: 'center', border: true, fill: 'A9D08E' } }); put(1, 5, { v: '總數量', st: { bold: true, align: 'center', border: true, fill: 'F8CBAD' } });
    var k1 = 2, k2 = 2;
    tot.singles.forEach(function (x) { put(k1, 0, { v: x.p.code || '', st: C_BOX }); put(k1, 1, { v: x.p.name || '', st: C_BOX }); put(k1, 2, { v: x.gift + x.direct, st: { border: true, align: 'right', bold: true, fill: 'FFF2CC' } }); k1++; });
    tot.mats.forEach(function (m) { put(k2, 4, { v: m.m.name || X.materialLabel(m.m), st: C_BOX }); put(k2, 5, { v: m.qty, st: { border: true, align: 'right', fill: 'F8CBAD' } }); k2++; });
    var nRows = Math.max(k1, k2, 3), rows = [];
    for (var i = 0; i < nRows; i++) { var rw = grid[i] || [], out = []; for (var j = 0; j < 6; j++) out.push(rw[j] == null ? '' : rw[j]); rows.push(out); }
    var blob = X.buildXlsx([{ name: md(st.date).replace('/', '-') + ' 加總', widths: [14, 26, 10, 3, 26, 11], rows: rows, noFreeze: true, merges: ['A1:F1'], rowHeights: { 0: 42 }, page: { orient: 'portrait', fit: true, fitH: true, center: true, vcenter: false, margin: 0.4, footer: true } }]), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = '禮盒換算_' + st.date + '_當天加總.xlsx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  function bind(el) {
    el.onchange = function (e) {
      var t = e.target;
      if (!t) return;
      if (t.id === 'gcDate') { if (/^\d{4}-\d{2}-\d{2}$/.test(t.value)) { st.date = t.value; st.run = 1; render(el); bind(el); } return; }
      if (t.id === 'gcLink') {
        var d0 = X.db();
        if (!t.checked) {
          if (!confirm('關閉後，這頁已經記到「進貨與使用」的自動連動使用紀錄會全部移除，之後也不再自動記。要關閉嗎？')) { t.checked = true; return; }
          var mv = X.ensure('movements'), n0 = 0;
          for (var i = mv.length - 1; i >= 0; i--) if (isObj(mv[i]) && mv[i].gcDate) { mv.splice(i, 1); n0++; }
          if (d0) d0.giftConvLinkOff = true;
          X.save({ silent: true }); X.toast('已關閉同步，移除 ' + n0 + ' 筆自動連動的使用紀錄');
        } else {
          if (d0) delete d0.giftConvLinkOff;
          var n1 = 0; Object.keys(X.ensure('giftConv')).forEach(function (dt) { if (syncUse(dt)) n1++; });
          X.save({ silent: true }); X.toast('已開啟同步（今天以前有填數量的日子都已記成使用）');
        }
        render(el); bind(el); return;
      }
      if (t.id === 'gcListed') { st.listedOnly = !!t.checked; render(el); bind(el); return; }
      if (t.dataset && (t.dataset.qty != null || t.dataset.stock != null)) {
        if (t.dataset.qty != null) applyQty(st.date, st.run, t.dataset.qty, String(t.value || '').trim(), true);
        else {
          var rawS = String(t.value || '').trim(), rr = runOf(st.date, st.run, true);
          if (rawS === '') delete rr.s[t.dataset.stock]; else rr.s[t.dataset.stock] = Math.max(0, rd(Number(rawS))) || 0;
          prune(st.date); X.save({ silent: true });
        }
        var pid = t.dataset.qty != null ? t.dataset.qty : t.dataset.stock, cell = el.querySelector('[data-stockcell="' + pid + '"]'), pr = prodOf(pid);
        if (cell && pr && t.dataset.stock == null) cell.innerHTML = stockCellHtml(pr, runOf(st.date, st.run, false)); // 第一次填需求：現貨格變成可改的快照
        paintRows(el);
        try { if (syncUse(st.date) && st.date < today()) X.toast('已同步更新 ' + md(st.date) + ' 的使用紀錄'); } catch (e2) { console.warn(e2); }
        refreshOut(el);
      }
    };
    el.oninput = function (e) {
      var t = e.target;
      if (!t || !t.dataset) return;
      if (t.dataset.qty != null) { // 邊打邊算（存檔等離開格子）
        applyQty(st.date, st.run, t.dataset.qty, String(t.value || '').trim(), false);
        paintRows(el); refreshOut(el);
      } else if (t.dataset.stock != null) {
        var rawS = String(t.value || '').trim(), rr = runOf(st.date, st.run, true);
        if (rawS === '') delete rr.s[t.dataset.stock]; else rr.s[t.dataset.stock] = Math.max(0, Number(rawS) || 0);
        paintRows(el); refreshOut(el);
      }
    };
    el.onclick = function (e) {
      var b = e.target && e.target.closest && e.target.closest('[data-act]');
      if (!b) return;
      var a = b.dataset.act;
      if (a === 'gc-prev') { st.date = shift(st.date, -1); st.run = 1; render(el); bind(el); }
      else if (a === 'gc-next') { st.date = shift(st.date, 1); st.run = 1; render(el); bind(el); }
      else if (a === 'gc-today') { st.date = today(); st.run = 1; render(el); bind(el); }
      else if (a === 'gc-export') exportXlsx();
      else if (a === 'gc-export-sum') exportTotalXlsx();
      else if (a === 'gc-pull') pullFromLedger(el);
      else if (a === 'gc-run') { st.run = Number(b.dataset.run) || 1; render(el); bind(el); }
      else if (a === 'gc-run-add') {
        var nn = runNums(st.date), k = nn[nn.length - 1] + 1;
        runOf(st.date, k, true); X.save({ silent: true }); st.run = k; render(el); bind(el);
      }
      else if (a === 'gc-run-del') {
        var isFirst = st.run === 1, dayO = X.ensure('giftConv')[st.date];
        if (!dayO) return;
        if (!confirm(isFirst ? '清空第 1 次填的所有數量？' : '刪除這一次填的所有數量？')) return;
        if (isFirst) { qtyKeys(dayO).forEach(function (k) { delete dayO[k]; }); delete dayO._s; }
        else if (isObj(dayO._r)) delete dayO._r[String(st.run)];
        prune(st.date); X.save({ silent: true }); st.run = 1; render(el); bind(el);
      }
      else if (a === 'gc-clear') {
        if (!Object.keys(dayOf(st.date)).length) return;
        if (!confirm('清空 ' + md(st.date) + ' 填的所有數量' + (runNums(st.date).length > 1 ? '（全部 ' + runNums(st.date).length + ' 次）' : '') + '？')) return;
        var all = X.ensure('giftConv'); delete all[st.date]; X.save({ silent: true }); st.run = 1; render(el); bind(el); // render 會順便清掉這天的自動使用紀錄
      }
      else if (a === 'gc-copy') {
        var prev = shift(st.date, -1), src = runOf(prev, 1, false);
        if (!qtyKeys(src.q).length) { X.toast(md(prev) + ' 沒有填資料可以複製'); return; }
        if (Object.keys(dayOf(st.date)).length && !confirm(md(st.date) + ' 已經有填資料，要用 ' + md(prev) + ' 第 1 次的需求取代嗎？（其他次會清掉）')) return;
        delete X.ensure('giftConv')[st.date];
        qtyKeys(src.q).forEach(function (pid) { if (X.num(src.q[pid]) > 0) applyQty(st.date, 1, pid, String(src.q[pid]), false); });
        prune(st.date); X.save({ silent: true }); st.run = 1; render(el); bind(el);
      }
    };
  }

  X.registerPage({
    id: 'xGiftConv', group: 'plan', order: 25, stage: 'ready',
    title: '禮盒換算', sub: '每天填需求盒數：現貨夠的撿貨、不夠的才換算需要的單條與包材（一天可換算多次）',
    icon: '<rect x="3" y="8" width="18" height="12" rx="1.5"/><path d="M3 12h18M12 8v12"/><path d="M12 8c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.500-2-5 1z"/>',
    render: function (el) { render(el); bind(el); },
    _fn: { compute: compute }
  });
})(window.CMSX);
