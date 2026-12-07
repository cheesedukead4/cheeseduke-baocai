/*
 * 禮盒換算（xGiftConv，規劃與庫存）
 * ---------------------------------------------------------------
 * 每天填「要裝幾盒」，自動換算出：
 *   1. 單條需求＝每個禮盒數量 × 「禮盒資料」裡的單條內容物（單條資料），再加上直接填的單賣單條 → 禮盒換算、單賣、總數量
 *   2. 包材領取＝每個禮盒（或單條）數量 × 「禮盒資料」裡的包材配方，各包材加總
 * 沒設單條內容物、但名稱和某個單條一樣的禮盒，當 1 盒＝1 條（同「計算規則」的 singlesSameName，關掉就不套用）。
 * 資料：db.giftConv = { 'YYYY-MM-DD': { 品項 id: 數量 } }（見 ext-core.js），所有人看到的一樣。
 * 換算只看目前進行中檔期的配方（db.recipes）與單條內容物（db.components）。
 */
(function (X) {
  'use strict';
  if (!X) return;
  var esc = X.esc;
  var st = { date: '', listedOnly: true };

  function today() { return X.today(); }
  function isSingle(p) { return String((p && p.category) || '').trim() === '單條'; }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase(); }
  function label(p) { return (p && p.code ? p.code + ' ' : '') + (p ? p.name : ''); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function shift(date, n) { var t = new Date(date + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.getUTCFullYear() + '-' + pad2(t.getUTCMonth() + 1) + '-' + pad2(t.getUTCDate()); }
  function md(date) { var m = /^\d{4}-(\d{2})-(\d{2})$/.exec(date || ''); return m ? Number(m[1]) + '/' + Number(m[2]) : ''; }
  function dayOf(date) { var o = X.get('giftConv'); return (o && !Array.isArray(o) && o[date]) || {}; }
  function codeCmp(a, b) { return String(a.code || '').localeCompare(String(b.code || ''), 'zh-TW', { numeric: true }); }

  function setQty(date, pid, qty) {
    var all = X.ensure('giftConv');
    var day = all[date] || (all[date] = {});
    if (qty == null) delete day[pid]; else day[pid] = qty;
    if (!Object.keys(day).length) delete all[date];
    X.save({ silent: true });
  }

  // ---------- 換算 ----------
  function compute(date) {
    var day = dayOf(date), prods = X.products().filter(Boolean), byId = {}, singleByName = {}, comps = {}, recs = {};
    prods.forEach(function (p) { byId[String(p.id)] = p; if (isSingle(p) && !singleByName[norm(p.name)]) singleByName[norm(p.name)] = p; });
    X.components().forEach(function (c) { if (c) (comps[String(c.productId)] = comps[String(c.productId)] || []).push({ sid: String(c.componentProductId), qty: X.num(c.qty) }); });
    X.recipes().forEach(function (r) { if (r) (recs[String(r.productId)] = recs[String(r.productId)] || []).push({ mid: String(r.materialId), qty: X.num(r.qty) }); });
    var sameOk = !window.CMSRules || CMSRules.get('singlesSameName');
    var singles = {}, mats = {}, noComp = [], noRecipe = [], total = 0;
    Object.keys(day).forEach(function (pid) {
      var q = X.num(day[pid]), p = byId[pid];
      if (!p || !(q > 0)) return;
      total += q;
      var s = singles[pid] || null;
      if (isSingle(p)) {
        s = singles[pid] = singles[pid] || { p: p, gift: 0, direct: 0 };
        s.direct += q;
      } else {
        var list = comps[pid];
        if (!list || !list.length) { var same = sameOk ? singleByName[norm(p.name)] : null; list = same ? [{ sid: String(same.id), qty: 1 }] : []; }
        if (!list.length) noComp.push(p);
        list.forEach(function (c) {
          var sp = byId[c.sid];
          if (!sp) return;
          var row = singles[c.sid] = singles[c.sid] || { p: sp, gift: 0, direct: 0 };
          row.gift += q * c.qty;
        });
      }
      var rl = recs[pid] || [];
      if (!rl.length && !isSingle(p)) noRecipe.push(p);
      rl.forEach(function (r) { mats[r.mid] = (mats[r.mid] || 0) + q * r.qty; });
    });
    var srows = Object.keys(singles).map(function (k) { return singles[k]; }).sort(function (a, b) { return codeCmp(a.p, b.p); });
    var mrows = X.materials().filter(function (m) { return m && mats[String(m.id)] > 0; }).map(function (m) { return { m: m, qty: Math.round(mats[String(m.id)] * 100) / 100 }; });
    return { day: day, singles: srows, mats: mrows, noComp: noComp, noRecipe: noRecipe, total: total };
  }

  // ---------- 畫面 ----------
  function inputRows() {
    var day = dayOf(st.date), prods = X.products().filter(Boolean);
    var list = prods.filter(function (p) { return !st.listedOnly || p.isListedCurrent === true || X.num(day[String(p.id)]) > 0; }).sort(function (a, b) {
      return ((isSingle(a) ? 1 : 0) - (isSingle(b) ? 1 : 0)) || codeCmp(a, b);
    });
    return list;
  }
  function inputTable() {
    var day = dayOf(st.date), list = inputRows();
    if (!list.length) return X.ui.empty('沒有品項。到「禮盒資料」勾選「本期上架」，或取消上面的「只顯示本期上架」。');
    var body = list.map(function (p) {
      var v = day[String(p.id)];
      return '<tr><td style="padding:4px 8px;border:1px solid var(--line,#e3e7ef);white-space:nowrap">' + esc(p.code || '') + '</td>' +
        '<td style="padding:4px 8px;border:1px solid var(--line,#e3e7ef)">' + esc(p.name || '') + (isSingle(p) ? ' <span class="small" style="color:var(--muted,#667)">單條</span>' : '') + '</td>' +
        '<td style="padding:2px 4px;border:1px solid var(--line,#e3e7ef);background:#fffbe9"><input type="number" min="0" step="any" inputmode="numeric" data-qty="' + esc(p.id) + '" value="' + (v != null ? esc(v) : '') + '" aria-label="' + esc(label(p) + ' 數量') + '" style="width:92px;text-align:right;border:0;background:transparent;font:inherit"></td></tr>';
    }).join('');
    return '<div class="tablewrap" style="max-height:70vh;overflow:auto"><table class="sheet-table" style="border-collapse:collapse;width:100%"><thead><tr><th>品號</th><th>品名</th><th>數量</th></tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  function outHtml() {
    var r = compute(st.date), warn = '';
    if (r.noComp.length) warn += X.ui.banner('warn', '這些禮盒沒有設定<b>單條內容物</b>，換算不到單條：' + r.noComp.map(function (p) { return esc(p.name); }).join('、') + '。到「禮盒資料」補上。');
    if (r.noRecipe.length) warn += X.ui.banner('warn', '這些禮盒沒有設定<b>包材配方</b>，換算不到包材：' + r.noRecipe.map(function (p) { return esc(p.name); }).join('、') + '。到「禮盒資料」補上。');
    if (!r.total) return warn + X.ui.card('換算結果', X.ui.empty('左邊填上 ' + md(st.date) + ' 要裝的盒數，這裡就會算出需要的單條與包材。'));
    var sTotals = r.singles.reduce(function (t, s) { return { gift: t.gift + s.gift, direct: t.direct + s.direct }; }, { gift: 0, direct: 0 });
    var sTable = r.singles.length ? X.ui.table([
      { label: '單條', render: function (s) { return '<b>' + esc(s.p.name || '') + '</b> <span class="small">' + esc(s.p.code || '') + '</span>'; } },
      { label: '禮盒換算', num: true, render: function (s) { return s.gift ? X.fmt(s.gift) : '<span class="small">—</span>'; } },
      { label: '單賣', num: true, render: function (s) { return s.direct ? X.fmt(s.direct) : '<span class="small">—</span>'; } },
      { label: '總數量', num: true, render: function (s) { return '<b style="background:#ffe08a;padding:1px 8px;border-radius:4px">' + X.fmt(s.gift + s.direct) + '</b>'; } }
    ], r.singles, { empty: '' }) + '<p class="small" style="margin:6px 0 0">合計：禮盒換算 ' + X.fmt(sTotals.gift) + '、單賣 ' + X.fmt(sTotals.direct) + '、總數量 <b>' + X.fmt(sTotals.gift + sTotals.direct) + '</b></p>' : X.ui.empty('沒有單條需求');
    var mTable = r.mats.length ? X.ui.table([
      { label: '包材', render: function (m) { return '<b>' + esc(m.m.name || X.materialLabel(m.m)) + '</b>' + (m.m.code ? ' <span class="small">' + esc(m.m.code) + '</span>' : ''); } },
      { label: '總數量', num: true, render: function (m) { return '<b style="background:#cfe6bf;padding:1px 8px;border-radius:4px">' + X.fmt(m.qty) + '</b> <span class="small">' + esc(m.m.unit || '') + '</span>'; } }
    ], r.mats, { empty: '' }) : X.ui.empty('沒有包材需求');
    return warn + X.ui.card('單條需求（需調整）', sTable) + X.ui.card('包材領取', mTable);
  }

  function render(el) {
    if (!st.date) st.date = today();
    var cnt = Object.keys(dayOf(st.date)).filter(function (k) { return X.num(dayOf(st.date)[k]) > 0; }).length;
    var bar = '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px">' +
      '<button type="button" class="btn gray" data-act="gc-prev" style="min-height:34px">‹ 前一天</button>' +
      '<input type="date" id="gcDate" value="' + esc(st.date) + '" aria-label="日期" style="padding:6px;border:1px solid var(--line-strong,#cfd8c8);border-radius:8px;font:inherit;font-size:18px;font-weight:700">' +
      '<button type="button" class="btn gray" data-act="gc-next" style="min-height:34px">後一天 ›</button>' +
      '<button type="button" class="btn gray" data-act="gc-today" style="min-height:34px">今天</button>' +
      '<span class="small">已填 ' + cnt + ' 個品項</span>' +
      '<label style="display:inline-flex;gap:6px;align-items:center;margin-left:8px"><input type="checkbox" id="gcListed"' + (st.listedOnly ? ' checked' : '') + '> <span class="small">只顯示本期上架</span></label>' +
      '<span style="flex:1"></span>' +
      '<button type="button" class="btn gray" data-act="gc-copy" style="min-height:34px" title="把前一天填的數量帶到這一天（這一天要是空的才行）">複製前一天</button>' +
      '<button type="button" class="btn gray" data-act="gc-clear" style="min-height:34px">清空這天</button>' +
      '<button type="button" class="btn primary" data-act="gc-export" style="min-height:34px">匯出 Excel</button></div>';
    el.innerHTML = bar + '<div style="display:grid;grid-template-columns:minmax(260px,380px) minmax(0,1fr);gap:14px;align-items:start" class="gc-grid">' +
      '<div>' + X.ui.card(md(st.date) + ' 要裝的數量', inputTable()) + '</div><div id="gcOut">' + outHtml() + '</div></div>' +
      '<p class="small" style="margin:10px 0 0">在左邊填每天要裝的盒數（禮盒），單賣的單條也可以填。右邊自動換算：<b>單條需求</b>＝禮盒數 × 「禮盒資料」的單條內容物（加上直接填的單賣單條）；<b>包材領取</b>＝數量 × 「禮盒資料」的包材配方。換算用目前進行中檔期的配方。填完離開格子就會儲存，大家看到的一樣。</p>';
    var g = el.querySelector('.gc-grid');
    if (g && window.matchMedia && window.matchMedia('(max-width: 760px)').matches) g.style.gridTemplateColumns = '1fr';
  }

  function refreshOut(el) {
    var o = el.querySelector('#gcOut'); if (o) o.innerHTML = outHtml();
    var n = Object.keys(dayOf(st.date)).filter(function (k) { return X.num(dayOf(st.date)[k]) > 0; }).length;
    var sp = el.querySelector('.small'); if (sp && /^已填/.test(sp.textContent)) sp.textContent = '已填 ' + n + ' 個品項';
  }

  // ---------- Excel ----------
  function exportXlsx() {
    if (typeof X.buildXlsx !== 'function') { X.toast('匯出功能還沒載入，請重新整理後再試'); return; }
    var r = compute(st.date), H = function (t) { return { v: t, s: 'h' }; }, num = function (v) { return { v: v, s: 'i' }; };
    var rows = [[{ v: md(st.date) + ' 禮盒換算', s: 'b' }], [], [H('品號'), H('品名'), H('數量')]];
    inputRows().forEach(function (p) { var q = X.num(dayOf(st.date)[String(p.id)]); if (q > 0) rows.push([p.code || '', p.name || '', num(q)]); });
    rows.push([], [{ v: '單條需求（需調整）', s: 'b' }], [H('單條'), H('品號'), H('禮盒換算'), H('單賣'), H('總數量')]);
    r.singles.forEach(function (s) { rows.push([s.p.name || '', s.p.code || '', num(s.gift), num(s.direct), num(s.gift + s.direct)]); });
    rows.push([], [{ v: '包材領取', s: 'b' }], [H('包材'), H('品號'), H('總數量'), H('單位')]);
    r.mats.forEach(function (m) { rows.push([m.m.name || X.materialLabel(m.m), m.m.code || '', num(m.qty), m.m.unit || '']); });
    var blob = X.buildXlsx([{ name: '禮盒換算 ' + md(st.date).replace('/', '-'), widths: [26, 24, 14, 12, 14], rows: rows }]), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = '禮盒換算_' + st.date + '.xlsx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }

  function bind(el) {
    el.onchange = function (e) {
      var t = e.target;
      if (!t) return;
      if (t.id === 'gcDate') { if (/^\d{4}-\d{2}-\d{2}$/.test(t.value)) { st.date = t.value; render(el); bind(el); } return; }
      if (t.id === 'gcListed') { st.listedOnly = !!t.checked; render(el); bind(el); return; }
      if (t.dataset && t.dataset.qty != null) {
        var raw = String(t.value || '').trim();
        if (raw === '') setQty(st.date, t.dataset.qty, null);
        else setQty(st.date, t.dataset.qty, Math.max(0, Math.round(Number(raw) * 100) / 100) || 0);
        refreshOut(el);
      }
    };
    el.oninput = function (e) {
      var t = e.target;
      if (t && t.dataset && t.dataset.qty != null) { // 邊打邊算（存檔等離開格子）
        var day = dayOf(st.date), raw = String(t.value || '').trim(), keep = day[t.dataset.qty];
        var all = X.ensure('giftConv'), dd = all[st.date] || (all[st.date] = {});
        if (raw === '') delete dd[t.dataset.qty]; else dd[t.dataset.qty] = Math.max(0, Number(raw) || 0);
        if (!Object.keys(dd).length) delete all[st.date];
        refreshOut(el);
      }
    };
    el.onclick = function (e) {
      var b = e.target && e.target.closest && e.target.closest('[data-act]');
      if (!b) return;
      var a = b.dataset.act;
      if (a === 'gc-prev') { st.date = shift(st.date, -1); render(el); bind(el); }
      else if (a === 'gc-next') { st.date = shift(st.date, 1); render(el); bind(el); }
      else if (a === 'gc-today') { st.date = today(); render(el); bind(el); }
      else if (a === 'gc-export') exportXlsx();
      else if (a === 'gc-clear') {
        if (!Object.keys(dayOf(st.date)).length) return;
        if (!confirm('清空 ' + md(st.date) + ' 填的所有數量？')) return;
        var all = X.ensure('giftConv'); delete all[st.date]; X.save({ silent: true }); render(el); bind(el);
      }
      else if (a === 'gc-copy') {
        var prev = shift(st.date, -1), src = dayOf(prev);
        if (!Object.keys(src).length) { X.toast(md(prev) + ' 沒有填資料可以複製'); return; }
        if (Object.keys(dayOf(st.date)).length && !confirm(md(st.date) + ' 已經有填資料，要用 ' + md(prev) + ' 的數量取代嗎？')) return;
        var all2 = X.ensure('giftConv'); all2[st.date] = JSON.parse(JSON.stringify(src)); X.save({ silent: true }); render(el); bind(el);
      }
    };
  }

  X.registerPage({
    id: 'xGiftConv', group: 'plan', order: 25, stage: 'ready',
    title: '禮盒換算', sub: '每天填要裝的盒數，自動換算需要的單條與包材',
    icon: '<rect x="3" y="8" width="18" height="12" rx="1.5"/><path d="M3 12h18M12 8v12"/><path d="M12 8c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.500-2-5 1z"/>',
    render: function (el) { render(el); bind(el); },
    _fn: { compute: compute }
  });
})(window.CMSX);
