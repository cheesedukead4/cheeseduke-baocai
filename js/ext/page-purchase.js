/*
 * 採購叫貨（xPurchase，規劃與庫存）
 * ---------------------------------------------------------------
 * 叫貨一律以「條」計算：禮盒依「禮盒資料」的單條內容物換算成條（1 盒 CO-43＝5 條鳳費），單條單賣直接算條。
 * 流程：檔期一開始就「整批一次叫完」，之後只有加量、異動——所以這頁不再逐筆叫貨、不再算「建議再叫」，改成：
 *   ① 「整批叫貨」：一鍵把每個有預估的品項，依目標叫貨量建立成這個檔期的叫貨量（起始量）。
 *   ② 每個品項的「修改叫貨量」：直接改成新的叫貨量（加量或減量），可以寫異動原因，系統自動記錄修改前後。
 *   ③ 「叫貨量異動歷程」：只增不改，時間、品項、修改前、修改後、差異、原因、修改人，都看得到。
 * 數字：
 *   預估量       ＝ 業績預估頁（禮盒、單條）所有部門、所有日期的預估量
 *   100%／70%    ＝ 預估量 × 100%／預估量 × 70%（70% 是「計算規則」的費雪進貨比例，每個品項各自無條件進位）都列出來可以對照
 *   目標叫貨     ＝ 依規則：費雪 70%、蛋捲 100%（預估多少就下單多少），名稱有「蛋捲」的禮盒、單條用蛋捲比例；禮盒先算目標盒數再 × 每盒條數（不看現貨、也不扣現貨）
 *   叫貨量       ＝ 這個檔期這個品項目前實際叫的條數（整批叫貨＋之後的加量／減量）；與目標的差異另外列出
 * 禮盒那一列另外列出「轉換單條」：目標條數拆成各單條的條數。
 * 資料（都會同步給所有人）：
 *   db.purchaseOrders 叫貨量：{ id, seasonId（叫貨當時進行中的檔期）, date, eta（預計到貨日）, productId（禮盒或單條 id；舊紀錄叫 singleId＝單條）,
 *     qty（目前叫貨量）, unit（'條'＝一律以條計；沒有 unit 的舊禮盒紀錄是盒、舊單條紀錄是條，修改叫貨量時會一併換成條）, supplierId, supplier（廠商名稱）,
 *     batch（true＝整批叫貨建立的）, initQty（整批叫貨的起始量）, status, receivedDate, note, by, at }
 *     每個品項在一個檔期通常只有一筆；以前逐筆叫貨留下的多筆舊紀錄，叫貨量＝加總，修改時從整批那筆（或最新一筆）增減。
 *   db.orderChanges 叫貨量異動歷程（只增不改）：{ id, seasonId, productId, at, by, kind（'create' 整批叫貨／首次設定｜'add' 加量｜'cut' 減量）, fromQty, toQty, reason }
 *   預估區間：業績預估頁每個品項每一週有「起～迄」（例如 1/4～1/11）；「到貨日期」＝區間起往前推一週的星期三（1/4～1/11 → 12/30）。
 *   日期篩選：表格上方可以只看某幾週的預估區間（可複選）：預估、100%、70%、目標叫貨只算選到的週；叫貨量是整個檔期的，不分週。
 *   db.forecastChanges 業績異動（業績預估頁鎖定日期之後改預估量的紀錄，只讀）：這頁下方「業績異動」表列出異動前後盒數、轉單條數量。
 *   db.suppliers 廠商資料表：{ id, name, contact, phone, leadDays（預設交期，天）, productIds（供應哪些禮盒、單條；舊資料叫 singleIds）, note, active, by, at }
 * 只讀「業績預估」「業績異動」「禮盒資料」，只寫 purchaseOrders、orderChanges、suppliers。
 */
(function (X) {
  'use strict';
  if (!X) return;
  var esc = X.esc;
  var xpExp = {}; // 目前畫面上交貨表（費雪、蛋捲）的內容，匯出 Excel 用
  var poSug = {}; // 叫貨表單自動帶入：'YYYY-MM-DD（到貨日）|單條 id' → { qty, est, actual }
  var st = { week: '', logPid: '', item: '', basis: 'u100', pct: 90, dWeek: '', dItem: '', dDept: '', dOpen: false, mergeSel: {}, xpWhat: 'both' }; // basis：採購交貨表顯示哪一種數量（u100 100%＝預設｜custom 自訂 %（st.pct）｜target 目標叫貨） // week：預估期間／到貨日篩選（選到的那一週的區間起，空＝全部；兩個下拉選單選的是同一週）；item：只看某個品項；logPid：異動歷程只看哪個品項

  function norm(v) { return String(v == null ? '' : v).trim().replace(/\s+/g, '').toUpperCase(); }
  function isSingle(p) { return String((p && p.category) || '').trim() === '單條'; }
  function label(p) { return (p && p.code ? p.code + ' ' : '') + (p ? p.name : '（已刪除）'); }
  function suppliers() { return X.get('suppliers').filter(Boolean); }
  function supplierById(id) { return suppliers().find(function (s) { return s.id === id; }) || null; }
  function recProduct(o) { return String(o.productId || o.singleId || ''); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  // 預估區間的到貨日期：區間起那一週的星期一往前推一週，再取星期三（區間 1/4～1/11 → 12/30）
  function arrivalOf(start) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(start || ''));
    if (!m) return '';
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), dow = (new Date(t).getUTCDay() + 6) % 7; // 0＝星期一
    var d = new Date(t - dow * 86400000 - 7 * 86400000 + 2 * 86400000);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }
  function md(date) { var m = /^\d{4}-(\d{2})-(\d{2})$/.exec(String(date || '')); return m ? Number(m[1]) + '/' + Number(m[2]) : ''; }
  function tm(ms) { var d = new Date(Number(ms)); return isNaN(d.getTime()) ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  var SPEC = { box5: '5入費雪', box8: '8入費雪', egg10: '蛋捲10入', other: '其他禮盒', single: '單條（單賣）' };
  var SPEC_ORDER = ['box5', 'box8', 'egg10', 'other', 'single'];
  function feePct() { return Math.round(X.giftRatio({ name: '' }) * 100); }
  function eggPct() { return Math.round(X.giftRatio({ name: '蛋捲' }) * 100); }

  // 每個禮盒的單條內容物（沒設內容物、但名稱和某個單條一樣的當 1 盒＝1 條，「計算規則」可關閉）
  function convOf() {
    var byId = {}, singleByName = {}, comps = {};
    X.products().forEach(function (p) {
      if (!p) return;
      byId[String(p.id)] = p;
      if (isSingle(p)) { var n = norm(p.name); if (n && !singleByName[n]) singleByName[n] = p; }
    });
    X.components().forEach(function (c) {
      var s = c && byId[String(c.componentProductId)];
      if (s) (comps[String(c.productId)] = comps[String(c.productId)] || []).push({ single: s, qty: X.num(c.qty) });
    });
    var sameOk = !window.CMSRules || CMSRules.get('singlesSameName');
    return {
      byId: byId,
      parts: function (p) { // 回傳 [{ single, qty }]（每盒幾條）或 null
        if (isSingle(p)) return [{ single: p, qty: 1 }];
        var l = comps[String(p.id)];
        if (l && l.length) return l;
        var same = sameOk ? singleByName[norm(p.name)] : null;
        return same ? [{ single: same, qty: 1 }] : null;
      }
    };
  }
  function perBoxOf(cv, p) { var ps = p ? cv.parts(p) : null; return ps ? ps.reduce(function (t, pt) { return t + pt.qty; }, 0) : 0; }
  // 一筆叫貨量換成「條」：新紀錄（unit＝條）直接是條；舊的禮盒紀錄是盒，× 每盒條數；單條都是條
  function unitsOf(o, p, cv) {
    var q = X.num(o.qty);
    if (!p || isSingle(p) || o.unit === '條') return q;
    var per = perBoxOf(cv, p);
    return per > 0 ? q * per : q;
  }
  function seasonId() { var a = X.activeSeason(); return a ? a.id : ''; }
  function seasonRecs(pid) { // 這個檔期、這個品項、數量大於 0 的叫貨量紀錄
    var actId = seasonId();
    return X.get('purchaseOrders').filter(function (o) { return o && recProduct(o) === String(pid) && (!o.seasonId || o.seasonId === actId) && X.num(o.qty) > 0; });
  }
  function changesOf(pid) { // 這個檔期的異動歷程（可只看某個品項），新的在前
    var actId = seasonId();
    return X.get('orderChanges').filter(function (e) { return e && (!e.seasonId || e.seasonId === actId) && (!pid || String(e.productId) === String(pid)); })
      .sort(function (a, b) { return X.num(b.at) - X.num(a.at); });
  }

  // ---------- 計算 ----------
  // opts.all＝不套用日期篩選（整批叫貨用整個檔期的目標）
  function compute(opts) {
    var fb = typeof X.forecastBoxes === 'function' ? X.forecastBoxes() : { byId: {}, dates: {}, ranges: {}, any: false, name: '' };
    var cv = convOf(), byId = cv.byId, actId = seasonId();
    var orders = X.get('purchaseOrders').filter(Boolean), orderedU = {};
    orders.forEach(function (o) {
      var pid = recProduct(o), p = byId[pid], q = unitsOf(o, p, cv);
      if (!(q > 0)) return;
      if (!o.seasonId || o.seasonId === actId) orderedU[pid] = (orderedU[pid] || 0) + q; // 這個檔期叫的
    });
    var sup = suppliers();
    var supplierOf = function (pid) {
      return sup.find(function (s) { return s.active !== false && ((s.productIds || []).indexOf(String(pid)) >= 0 || (s.singleIds || []).indexOf(String(pid)) >= 0); }) || null;
    };
    var ids = {};
    Object.keys(fb.byId).concat(Object.keys(orderedU)).forEach(function (k) { ids[k] = true; });
    X.products().forEach(function (p) { if (p && isSingle(p) && p.isListedCurrent === true) ids[String(p.id)] = true; }); // 本期上架的單條都列出來
    var rows = [];
    Object.keys(ids).forEach(function (pid) {
      var p = byId[pid];
      if (!p) return;
      var single = isSingle(p), est = fb.byId[pid] || 0, ps = cv.parts(p), per = perBoxOf(cv, p), noComp = !single && !ps;
      var unitPer = noComp ? 1 : per; // 沒設單條內容物的禮盒沒辦法換算，先按 1 盒＝1 單位算
      var ratio = X.giftRatio(p), tBoxes = est > 0 ? X.buyBoxes(p, est) : 0; // 目標叫貨（盒；單條是條）
      var feeBoxes = est > 0 ? Math.ceil(est * (feePct() / 100) - 1e-9) : 0; // 費雪比例（70%）
      var target = tBoxes * unitPer, aim = target;
      rows.push({
        p: p, id: pid, single: single, egg: X.isEggGift(p), spec: single ? 'single' : (X.giftGroupKey(p) || 'other'), est: est, per: unitPer, noComp: noComp,
        u100: est * unitPer, u70: feeBoxes * unitPer, ratio: ratio, targetBoxes: tBoxes, target: target, aim: aim,
        ordered: orderedU[pid] || 0, supplier: supplierOf(pid), extra: !(est > 0), dates: fb.dates[pid] || [],
        ranges: (fb.ranges && fb.ranges[pid]) || [], conv: single || noComp ? [] : ps.map(function (pt) { return { p: pt.single, n: tBoxes * pt.qty }; })
      });
    });
    var rank = function (r) { return r.single ? 1 : 0; };
    rows.sort(function (a, b) { return (rank(a) - rank(b)) || (b.est - a.est) || String(a.p.code || '').localeCompare(String(b.p.code || ''), 'zh-TW', { numeric: true }); });
    // 日期篩選：只看選到的預估區間（週）
    var weeksAll = Object.create(null);
    rows.forEach(function (r) { (r.ranges || []).forEach(function (g) { weeksAll[g.start] = g; }); });
    var weekList = Object.keys(weeksAll).sort().map(function (k) { return weeksAll[k]; });
    // 篩選：預估期間、到貨日（下拉選單，選到同一週）；品項另外篩
    var useF = !(opts && opts.all), weekFiltering = useF && !!st.week && !!weeksAll[st.week];
    var sel = weekFiltering ? [st.week] : [];
    if (weekFiltering) {
      rows = rows.filter(function (r) {
        var rg = (r.ranges || []).filter(function (g) { return sel.indexOf(g.start) >= 0; });
        var estSel = rg.reduce(function (t, g) { return t + g.est; }, 0);
        if (!(estSel > 0)) return false;
        var feeB = Math.ceil(estSel * (feePct() / 100) - 1e-9), tB = X.buyBoxes(r.p, estSel), ps = cv.parts(r.p);
        r.est = estSel; r.u100 = estSel * r.per; r.u70 = feeB * r.per; r.targetBoxes = tB; r.target = tB * r.per; r.aim = r.target;
        r.ranges = rg; r.dates = rg.map(function (g) { return g.start; }); r.extra = false;
        r.conv = r.single || r.noComp || !ps ? [] : ps.map(function (pt) { return { p: pt.single, n: tB * pt.qty }; });
        return true;
      });
    }
    if (useF && st.item) rows = rows.filter(function (r) { return String(r.id) === String(st.item); });
    var gifts = rows.filter(function (r) { return !r.single; }), singles = rows.filter(function (r) { return r.single; });
    // 統計：依規格（5 入、8 入、蛋捲 10 入、其他禮盒、單條），都以條計
    var stats = {};
    rows.forEach(function (r) {
      var g = stats[r.spec] || (stats[r.spec] = { key: r.spec, est: 0, u100: 0, u70: 0, target: 0, ordered: 0, n: 0 });
      g.est += r.est; g.u100 += r.u100; g.u70 += r.u70; g.target += r.target; g.ordered += r.ordered; g.n++;
    });
    return { fb: fb, gifts: gifts, singles: singles, rows: rows, orders: orders, cv: cv, weekList: weekList, sel: sel, weekFiltering: weekFiltering,
      stats: SPEC_ORDER.filter(function (k) { return stats[k]; }).map(function (k) { return stats[k]; }),
      noComp: gifts.filter(function (r) { return r.noComp; }) };
  }

  // ---------- 叫貨（精簡版，2026-11-13）：記錄「叫了什麼、叫多少、預計哪天到」----------
  // 品項：單條（條）或包材（個）。紀錄存在 db.purchaseOrders：{ id, seasonId, po: true, date（叫貨日）, eta（預計到貨日）, productId（單條）｜materialId（包材）, qty, unit, note, status（'ordered'｜'received'）, receivedDate, by, at }
  // 首頁「單條內容物」「包材庫存」的「預計進貨」就是取這裡還沒到貨的紀錄（見檔案最後 window.cmsPurchaseEta）。
  function poTarget(o) { return o.materialId != null && o.materialId !== '' ? { kind: 'm', id: String(o.materialId) } : { kind: 's', id: recProduct(o) }; }
  function poLabel(o) {
    var t = poTarget(o);
    if (t.kind === 'm') { var m = X.materialById(t.id); return { type: '包材', name: m ? ((m.code ? m.code + ' ' : '') + m.name) : '（已刪除）' }; }
    var p = X.productById(t.id); return { type: '單條', name: label(p) };
  }
  // 交貨表填了「實際下定量」就自動轉成叫貨（2026-11-17）：每個（類別｜預估區間起｜口味）一筆，預計到貨日＝那一列的到貨日，叫貨量＝實際下定量，紀錄上有 autoKey。
  // 實際下定量改了就跟著改、清空就刪掉；已經按「已到貨」的不再動。已經填過的，開頁面時也會補轉。
  function syncActualOrders() {
    var sid = seasonId(), list = X.ensure('purchaseOrders'), changed = false, want = {}, have = {}, i;
    X.get('deliveryActuals').forEach(function (a) { if (a && (a.group === 'fee' || a.group === 'egg') && (a.seasonId || '') === sid && X.num(a.qty) > 0 && a.week && a.singleId != null) want[a.group + '|' + a.week + '|' + a.singleId] = a; });
    list.forEach(function (o) { if (o && o.po && o.autoKey) have[o.autoKey] = o; });
    Object.keys(want).forEach(function (k) {
      var a = want[k], o = have[k], eta = (o && o.mergeEta) ? o.mergeEta : arrivalOf(a.week), q = Math.round(X.num(a.qty));
      if (!o) { list.push({ id: X.uid('po'), seasonId: sid, po: true, autoKey: k, date: X.today(), eta: eta, productId: String(a.singleId), qty: q, unit: '條', note: '', status: 'ordered', by: a.by || X.userName(), at: Date.now() }); changed = true; }
      else if (o.status !== 'received' && (o.qty !== q || o.eta !== eta)) { o.qty = q; o.eta = eta; o.by = a.by || X.userName(); o.at = Date.now(); changed = true; }
    });
    for (i = list.length - 1; i >= 0; i--) {
      var o2 = list[i];
      if (o2 && o2.po && o2.autoKey && !o2.mergeEta && o2.status !== 'received' && (o2.seasonId || '') === sid && !(o2.autoKey in want)) { list.splice(i, 1); changed = true; }
    }
    if (changed) X.save({ silent: true });
    return changed;
  }
  function poList() { return X.get('purchaseOrders').filter(function (o) { return o && o.po; }); }
  // 選品項／選到貨日時：列出這個單條在交貨表上的到貨日與數量（點一下帶入），到貨日對得上就自動帶入叫貨量（叫貨量是空的或上次是自動帶入的才會換，自己填的不會被蓋掉）
  function poSync(el, from) {
    var itemEl = el.querySelector('#xpPoItem'), etaEl = el.querySelector('#xpPoEta'), qtyEl = el.querySelector('#xpPoQty'), hint = el.querySelector('#xpPoHint');
    if (!itemEl || !hint) return;
    var v = String(itemEl.value || ''), sid = v.charAt(0) === 's' ? v.slice(2) : '';
    if (!v) { hint.textContent = '選單條品項後，會列出交貨表上的到貨日與數量，點一下就帶入到貨日和叫貨量；也可以自己選到貨日，叫貨量會自動帶入。'; return; }
    if (!sid) { hint.textContent = '包材沒有交貨表的預估量，叫貨量請自己填。'; return; }
    var list = Object.keys(poSug).filter(function (k) { return k.split('|')[1] === sid; }).map(function (k) { return { date: k.split('|')[0], s: poSug[k] }; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var cur = etaEl ? etaEl.value : '', hit = list.find(function (x) { return x.date === cur; });
    if (hit && qtyEl && (String(qtyEl.value) === '' || qtyEl.dataset.auto === '1')) { qtyEl.value = hit.s.qty; qtyEl.dataset.auto = '1'; }
    var chips = list.map(function (x) {
      return '<button type="button" class="btn ' + (x.date === cur ? 'primary' : 'gray') + '" data-act="po-pick" data-eta="' + esc(x.date) + '" data-qty="' + esc(x.s.qty) + '" style="min-height:28px;padding:1px 9px;font-size:13px;margin:0 4px 4px 0">' + esc(md(x.date)) + '（' + X.fmt(x.s.qty) + (x.s.actual ? '，實際下定量' : '') + '）</button>';
    }).join('');
    hint.innerHTML = list.length
      ? '交貨表上這個品項的到貨日（點一下帶入）：' + chips + (cur && !hit ? '<div style="color:var(--warn)">你選的 ' + esc(md(cur)) + ' 不是交貨表上的到貨日，叫貨量請自己填。</div>' : (hit ? '<div>已帶入 ' + esc(md(cur)) + ' 的' + (hit.s.actual ? '實際下定量' : '預估量') + ' ' + X.fmt(hit.s.qty) + ' 條，可以再改。</div>' : ''))
      : '交貨表上沒有這個品項的預估量（業績預估還沒填），叫貨量請自己填。';
  }
  // ---------- 匯出 Excel：目前畫面上的交貨表（照目前的篩選與顯示數量），每個表一張工作表；「全部」另外加一張叫貨紀錄 ----------
  function xlCol(i) { var n = i + 1, o = ''; while (n > 0) { var m = (n - 1) % 26; o = String.fromCharCode(65 + m) + o; n = Math.floor((n - 1) / 26); } return o; }
  function xpSheet(key) {
    var d = xpExp[key];
    if (!d) return null;
    var vrows = d.view || d.rows, nc = d.cols.length, H = function (t) { return { v: t, s: 'h' }; }, num = function (v) { return { v: v, s: 'i' }; };
    var what = st.xpWhat || 'both', wantE = what !== 'act', wantA = what !== 'est';
    // 欄位順序同畫面：到貨日｜預估量…每周小計｜預估量備註｜實際下定量…小計｜販售區間｜實際量備註
    var segs = ['day'];
    if (wantE) segs.push('est', 'estnote');
    if (wantA) segs.push('act');
    segs.push('range');
    if (wantA) segs.push('actnote');
    var cE = -1, cA = -1, col = 0;
    segs.forEach(function (sg) { if (sg === 'est') { cE = col; col += nc + 1; } else if (sg === 'act') { cA = col; col += nc + 1; } else col++; });
    var sumF = function (c0, rr) { return 'SUM(' + xlCol(c0) + rr + ':' + xlCol(c0 + nc - 1) + rr + ')'; };
    var head = [];
    segs.forEach(function (sg) {
      if (sg === 'day') head.push(H('到貨日'));
      else if (sg === 'est') head = head.concat(d.cols.map(function (n) { return H('預估量｜' + n); }), [H('預估量｜每周小計')]);
      else if (sg === 'act') head = head.concat(d.cols.map(function (n) { return H('實際下定量｜' + n); }), [H('實際下定量｜小計')]);
      else if (sg === 'estnote') head.push(H('預估量備註'));
      else if (sg === 'range') head.push(H('販售區間'));
      else head.push(H('實際量備註'));
    });
    var rows = [head];
    vrows.forEach(function (r, i) {
      var rr = i + 2, se = r.est.reduce(function (t, v) { return t + v; }, 0), sa = r.act.reduce(function (t, v) { return t + (v || 0); }, 0), row = [];
      segs.forEach(function (sg) {
        if (sg === 'day') row.push(r.day);
        else if (sg === 'est') row = row.concat(r.est.map(num), [{ v: se, f: sumF(cE, rr), s: 'i' }]);
        else if (sg === 'act') row = row.concat(r.act.map(function (v) { return v == null ? '' : num(v); }), [{ v: sa, f: sumF(cA, rr), s: 'i' }]);
        else if (sg === 'estnote') row.push(r.note ? { v: r.note, s: 'w' } : '');
        else if (sg === 'range') row.push(r.range);
        else row.push(r.noteA ? { v: r.noteA, s: 'w' } : '');
      });
      rows.push(row);
    });
    var last = vrows.length + 1, foot = [];
    var footBlock = function (c0, pick) {
      for (var j = 0; j <= nc; j++) {
        var tot = 0;
        vrows.forEach(function (r) { tot += pick(r, j) || 0; });
        foot.push({ v: tot, f: 'SUM(' + xlCol(c0 + j) + '2:' + xlCol(c0 + j) + last + ')', s: 'bi' });
      }
    };
    segs.forEach(function (sg) {
      if (sg === 'day') foot.push({ v: '口味小計', s: 'b' });
      else if (sg === 'est') footBlock(cE, function (r, j) { return j < nc ? r.est[j] : r.est.reduce(function (t, x) { return t + x; }, 0); });
      else if (sg === 'act') footBlock(cA, function (r, j) { return j < nc ? r.act[j] : r.act.reduce(function (t, x) { return t + (x || 0); }, 0); });
      else foot.push('');
    });
    rows.push(foot);
    var widths = [];
    segs.forEach(function (sg) {
      if (sg === 'day') widths.push(12);
      else if (sg === 'est') widths = widths.concat(d.cols.map(function () { return 14; }), [14]);
      else if (sg === 'act') widths = widths.concat(d.cols.map(function () { return 16; }), [16]);
      else if (sg === 'estnote') widths.push(40);
      else if (sg === 'range') widths.push(16);
      else widths.push(34);
    });
    return { name: key === 'fee' ? '費雪交貨表' : '蛋捲交貨表', widths: widths, rows: rows };
  }
  function poSheet() {
    var H = function (t) { return { v: t, s: 'h' }; };
    var rows = [[H('品項'), H('類型'), H('叫貨量'), H('單位'), H('叫貨日'), H('預計到貨日'), H('狀態'), H('實際到貨日'), H('備註')]];
    poList().slice().sort(function (a, b) { return String(a.eta || '').localeCompare(String(b.eta || '')); }).forEach(function (o) {
      var l = poLabel(o);
      rows.push([l.name, l.type, { v: X.num(o.qty), s: 'i' }, o.unit || '', o.date || '', o.eta || '', o.status === 'received' ? '已到貨' : '還沒到貨', o.receivedDate || '', o.note || '']);
    });
    return { name: '叫貨紀錄', widths: [34, 8, 10, 6, 12, 12, 10, 12, 30], rows: rows };
  }
  var directExp = [], directGroups = []; // 直送門市表目前顯示的列（匯出用）；directGroups＝依到貨日（含合併）分好的組
  function directExport() {
    if (typeof X.buildXlsx !== 'function') { X.toast('匯出功能還沒載入，請重新整理後再試'); return; }
    if (!directExp.length) { X.toast('目前沒有直送門市的量可以匯出'); return; }
    var WD = ['日', '一', '二', '三', '四', '五', '六'], dayTxt = function (d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? md(d) + '(' + WD[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()] + ')' : ''; };
    var HD = { bold: true, align: 'center', border: true, fill: 'D9D9D9' };
    var rows = [], merges = [], heights = {};
    var put = function (cells) { rows.push(cells); return rows.length; }; // 回傳這一列的 Excel 列號（1 起算）
    var pad = function (arr) { while (arr.length < 7) arr.push(''); return arr; };
    put(pad([{ v: '直送門市（代工廠直接出貨到京站、A11：蛋捲）', st: { bold: true, size: 20, align: 'left' } }]));
    merges.push('A1:G1'); heights[0] = 34;
    var d0 = new Date(), pd = function (n) { return String(n).padStart(2, '0'); };
    put(pad([{ v: '製表 ' + d0.getFullYear() + '-' + pd(d0.getMonth() + 1) + '-' + pd(d0.getDate()) + '　數量＝業績預估裡京站、A11 兩個單位的預估量（100%），只列蛋捲；禮盒＝盒、單條＝條', st: { color: '7F7F7F' } }]));
    merges.push('A2:G2');
    put([]);
    put([{ v: '品號', st: HD }, { v: '品名', st: HD }, { v: '單位', st: HD }, { v: '京站', st: { bold: true, align: 'center', border: true, fill: 'BDD7EE' } }, { v: 'A11', st: { bold: true, align: 'center', border: true, fill: 'F8CBAD' } }, { v: '合計', st: { bold: true, align: 'center', border: true, fill: 'FFE699' } }, { v: '換算單條（京站＋A11）', st: HD }]);
    // 依到貨日分組
    var groups = directGroups;
    var boxSub = [], oneSub = []; // 各組小計列（總計用）
    var nStyle = { border: true, align: 'right' }, tStyle = { border: true, align: 'right', bold: true, fill: 'FFE699' };
    groups.forEach(function (gr) {
      var hr = put(pad([{ v: gr.title + '　販售區間 ' + gr.range, st: { bold: true, border: true, fill: 'A9D08E', align: 'left' } }]));
      merges.push('A' + hr + ':G' + hr);
      ['box', 'one'].forEach(function (kind) {
        var list = gr.items.filter(function (o) { return (kind === 'one') === !!o.r.single; });
        if (!list.length) return;
        var first = rows.length + 1, jz = 0, aa = 0;
        list.forEach(function (o) {
          var rr = rows.length + 1, tot = o.jz[0] + o.a11[0], conv = (o.r.single || !o.parts.length) ? '' : o.parts.map(function (pt) { return (pt.single.name || label(pt.single)) + ' ' + X.fmt(tot * pt.qty) + ' 條'; }).join('\n');
          jz += o.jz[0]; aa += o.a11[0];
          put([{ v: o.r.p.code || '', st: { border: true } }, { v: o.r.p.name || '', st: { border: true } }, { v: o.r.single ? '條' : '盒', st: { border: true, align: 'center' } },
            o.jz[0] ? { v: o.jz[0], st: nStyle } : { v: '', st: { border: true } }, o.a11[0] ? { v: o.a11[0], st: nStyle } : { v: '', st: { border: true } },
            { v: tot, f: 'SUM(D' + rr + ':E' + rr + ')', st: tStyle }, { v: conv, st: { border: true, wrap: true, valign: 'top' } }]);
          var lines = conv ? conv.split('\n').length : 1; if (lines > 1) heights[rows.length - 1] = 15 * lines + 2;
        });
        var last = rows.length, sr = rows.length + 1, sub = { bold: true, border: true, align: 'right', fill: 'F2F2F2' };
        put([{ v: '小計（' + (kind === 'one' ? '條' : '盒') + '）', st: { bold: true, border: true, fill: 'F2F2F2', align: 'right' } }, { v: '', st: { border: true, fill: 'F2F2F2' } }, { v: '', st: { border: true, fill: 'F2F2F2' } },
          { v: jz, f: 'SUM(D' + first + ':D' + last + ')', st: sub }, { v: aa, f: 'SUM(E' + first + ':E' + last + ')', st: sub }, { v: jz + aa, f: 'SUM(F' + first + ':F' + last + ')', st: sub }, { v: '', st: { border: true, fill: 'F2F2F2' } }]);
        (kind === 'one' ? oneSub : boxSub).push({ row: sr, jz: jz, a: aa });
      });
      put([]);
    });
    // 總計
    var addTot = function (title, subs) {
      if (!subs.length) return;
      var rr = rows.length + 1, ref = function (col) { return subs.map(function (x) { return col + x.row; }).join('+'); };
      var jz = subs.reduce(function (t, x) { return t + x.jz; }, 0), aa = subs.reduce(function (t, x) { return t + x.a; }, 0), st2 = { bold: true, border: true, align: 'right', fill: 'FFD966' };
      put([{ v: title, st: { bold: true, border: true, fill: 'FFD966', align: 'right' } }, { v: '', st: { border: true, fill: 'FFD966' } }, { v: '', st: { border: true, fill: 'FFD966' } },
        { v: jz, f: ref('D'), st: st2 }, { v: aa, f: ref('E'), st: st2 }, { v: jz + aa, f: ref('F'), st: st2 }, { v: '', st: { border: true, fill: 'FFD966' } }]);
    };
    addTot('總計（盒）', boxSub); addTot('總計（單條，單賣）', oneSub);

    // 第二張：單條換算合計（禮盒依內容物換成條數，加上單賣單條）
    var sg = {};
    directExp.forEach(function (o) {
      var add = function (p, j, a2) { var k = String(p.id), e = sg[k] || (sg[k] = { p: p, jz: 0, a: 0 }); e.jz += j; e.a += a2; };
      if (o.r.single) add(o.r.p, o.jz[0], o.a11[0]);
      else o.parts.forEach(function (pt) { add(pt.single, o.jz[0] * pt.qty, o.a11[0] * pt.qty); });
    });
    var slist = Object.keys(sg).map(function (k) { return sg[k]; }).sort(function (a, b) {
      return ((X.isEggGift(a.p) ? 1 : 0) - (X.isEggGift(b.p) ? 1 : 0)) || String(a.p.code || '').localeCompare(String(b.p.code || ''), 'zh-TW', { numeric: true });
    });
    var srows = [[{ v: '單條換算合計（京站＋A11，全部到貨日）', st: { bold: true, size: 16, align: 'left' } }, '', '', '', ''], [], [{ v: '單條', st: HD }, { v: '品號', st: HD }, { v: '京站', st: { bold: true, align: 'center', border: true, fill: 'BDD7EE' } }, { v: 'A11', st: { bold: true, align: 'center', border: true, fill: 'F8CBAD' } }, { v: '合計', st: { bold: true, align: 'center', border: true, fill: 'FFE699' } }]];
    slist.forEach(function (e, i) {
      var rr = srows.length + 1, r2 = Math.round(e.jz * 100) / 100, a2 = Math.round(e.a * 100) / 100;
      srows.push([{ v: e.p.name || '', st: { border: true, fill: X.isEggGift(e.p) ? 'D9D9D9' : 'B4A7D6' } }, { v: e.p.code || '', st: { border: true } },
        r2 ? { v: r2, st: nStyle } : { v: '', st: { border: true } }, a2 ? { v: a2, st: nStyle } : { v: '', st: { border: true } }, { v: r2 + a2, f: 'SUM(C' + rr + ':D' + rr + ')', st: tStyle }]);
    });
    var blob = X.buildXlsx([
      { name: '直送京站A11', widths: [14, 28, 7, 11, 11, 11, 38], rows: rows, noFreeze: true, merges: merges, rowHeights: heights },
      { name: '單條換算合計', widths: [24, 14, 12, 12, 12], rows: srows, noFreeze: true, merges: ['A1:E1'], rowHeights: { 0: 28 } }
    ]), a = document.createElement('a'), d = new Date(), pad2 = function (n) { return String(n).padStart(2, '0'); };
    a.href = URL.createObjectURL(blob);
    a.download = '直送京站A11_' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '.xlsx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  function xpExport(which) {
    if (typeof X.buildXlsx !== 'function') { X.toast('匯出功能還沒載入，請重新整理後再試'); return; }
    var sheets = [];
    (which === 'all' ? ['fee', 'egg'] : [which]).forEach(function (k) { var sh = xpSheet(k); if (sh) sheets.push(sh); });
    if (which === 'all') sheets.push(poSheet());
    if (!sheets.length) { X.toast('沒有可以匯出的表格（業績預估還沒填預估量）'); return; }
    var blob = X.buildXlsx(sheets), a = document.createElement('a'), d = new Date(), pad = function (n) { return String(n).padStart(2, '0'); };
    a.href = URL.createObjectURL(blob);
    a.download = '採購交貨_' + (which === 'all' ? '全部' : (which === 'fee' ? '費雪' : '蛋捲')) + (st.xpWhat === 'est' ? '_預估量' : (st.xpWhat === 'act' ? '_實際量' : '')) + '_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.xlsx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  // ---------- 合併出貨（2026-11-23）：勾選幾個到貨日，加總預估量，一起在同一天出貨／到貨 ----------
  // 在交貨表的到貨日格子勾選（費雪、蛋捲表都可以），按「合併出貨」：選合併後的預計到貨日，系統把每個勾選的到貨日、每個口味各建一筆叫貨
  // （叫貨量＝那格填的實際下定量，沒填就用預估量），預計到貨日都改成合併後的那一天，首頁「預計進貨」就會顯示合併後的日期與加總量。
  // 這些叫貨紀錄有 autoKey（同交貨表帶入）和 mergeEta、mergeNote；「取消合併」會拿掉 mergeEta（沒有實際下定量的那筆會一併刪掉）。
  function mergeCount() { return Object.keys(st.mergeSel).filter(function (k) { return st.mergeSel[k]; }).length; }
  // 蛋捲：把「實際量備註」裡每個品項填的實際量（禮盒盒數 × 每盒各口味條數＋單支條數），拆解成各口味的實際下定量。
  // itemGroup／targetGroup：一般列 'item'→'egg'；合併列 'mitem'→'mact'（idPrefix 'egg|'）。只算有填的品項；有填任何一個品項才會動口味的實際下定量，回傳 true。
  var NOPARTS_MSG = '這個品項沒有設定每盒的單條內容物（或單條名稱沒有「蛋捲」），沒辦法回算；請到「禮盒資料」設定單條內容物';
  function decomposeActuals(key, itemGroup, targetGroup, week, idPrefix) {
    var d = xpExp[key];
    if (!d || !d.partsByItem) return false;
    var arr = X.ensure('deliveryActuals'), sid = seasonId(), tot = {}, any = false, blocked = false;
    arr.forEach(function (x) {
      if (!x || x.group !== itemGroup || x.week !== week || (x.seasonId || '') !== sid) return;
      var ik = String(x.singleId);
      if (idPrefix) { if (ik.indexOf(idPrefix) !== 0) return; ik = ik.slice(idPrefix.length); }
      var ps = d.partsByItem[ik];
      if (!ps) return;
      if (!ps.length) { blocked = true; return; }
      any = true;
      ps.forEach(function (p) { tot[p.id] = (tot[p.id] || 0) + X.num(x.qty) * p.q; });
    });
    if (!any) return blocked ? 'noparts' : false;
    d.ids.forEach(function (id) {
      var fid = (idPrefix || '') + String(id), qty = Math.round((tot[String(id)] || 0) * 100) / 100;
      var rec = arr.find(function (x) { return x && x.group === targetGroup && x.week === week && String(x.singleId) === fid && (x.seasonId || '') === sid; });
      if (qty > 0) {
        if (!rec) { rec = { id: X.uid('da'), seasonId: sid, group: targetGroup, week: week, singleId: fid }; arr.push(rec); }
        rec.qty = qty; rec.by = X.userName(); rec.at = Date.now(); rec.auto = 1;
      } else if (rec) arr.splice(arr.indexOf(rec), 1);
    });
    return true;
  }
  function mergeBarHtml() {
    return '<div id="xpMergeBar" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 0"><span class="small" style="min-width:64px;font-weight:700">合併顯示</span>' +
      '<span class="small">勾選表格裡的到貨日（同一張表內），按表格最下面「合併出貨」列的「合併成一列」，這幾列就併成一列顯示加總；按那一列的「分開」就還原。<b>只是畫面合併，不影響叫貨</b></span>' +
      '<button type="button" class="btn gray" data-act="merge-clear" style="min-height:30px;padding:3px 11px;font-size:15px">清除勾選</button></div>';
  }
  function mergeSelRows(key) { // 這張表（fee｜egg）勾選的列：[{ key, start, d, row }]，依到貨日排序
    var out = [], d = xpExp[key];
    if (!d) return out;
    d.rows.forEach(function (row) { if (st.mergeSel[key + '|' + row.start]) out.push({ key: key, start: row.start, d: d, row: row }); });
    return out.sort(function (a, b) { return a.start < b.start ? -1 : (a.start > b.start ? 1 : 0); });
  }
  // 更新表格最下面「合併出貨」列的加總（勾選時即時更新，不重畫整頁）
  function updateMergeRows(el) {
    ['fee', 'egg'].forEach(function (key) {
      var tr = el.querySelector('tr[data-mrow="' + key + '"]'), d = xpExp[key];
      if (!tr || !d) return;
      var sel = mergeSelRows(key), n = sel.length, estS = d.ids.map(function () { return 0; }), actS = d.ids.map(function () { return null; }), qtyS = d.ids.map(function () { return 0; });
      sel.forEach(function (s0) {
        d.ids.forEach(function (id, j) {
          var e = s0.row.est[j] || 0, a = s0.row.act[j];
          estS[j] += e; if (a != null) actS[j] = (actS[j] || 0) + a; qtyS[j] += (a != null ? a : e);
        });
      });
      var fmtq = function (v) { return n ? X.fmt(v) : '—'; };
      tr.querySelectorAll('[data-mest]').forEach(function (c) { c.textContent = fmtq(estS[Number(c.dataset.mest)]); });
      tr.querySelector('[data-msub]').textContent = fmtq(estS.reduce(function (t, v) { return t + v; }, 0));
      tr.querySelectorAll('[data-mact]').forEach(function (c) { var v = actS[Number(c.dataset.mact)]; c.textContent = n && v != null ? X.fmt(v) : '—'; });
      var aTot = actS.reduce(function (t, v) { return t + (v || 0); }, 0);
      tr.querySelector('[data-masub]').textContent = n && aTot ? X.fmt(aTot) : '—';
      var cnt = tr.querySelector('[data-mcount]');
      cnt.textContent = n ? '已選 ' + n + ' 列的加總' : '勾選上面的到貨日';
      tr.querySelector('[data-act="merge-make"]').disabled = n < 2;
    });
  }
  // 合併成一列（只合併畫面顯示，存在這台裝置的瀏覽器，不動叫貨、不動交貨日）
  function saveMerged() { try { localStorage.setItem('cms_xp_merged', JSON.stringify(st.merged)); } catch (e) {} }
  function mergeMake(el, key) {
    var sel = mergeSelRows(key);
    if (sel.length < 2) { X.toast('請先勾選至少 2 列'); return; }
    (st.merged[key] = st.merged[key] || []).push(sel.map(function (x) { return x.start; }).sort());
    sel.forEach(function (s0) { delete st.mergeSel[s0.key + '|' + s0.start]; });
    saveMerged(); render(el);
  }
  // 交貨表的欄寬：預估量與實際下定量的口味欄一樣寬，小計欄稍寬，備註最寬
  function xpColgroup(n) {
    var rest = 100 - 10 - 8 - 30, w = rest / (2 * n + 2 * 1.2), f = function (v) { return '<col style="width:' + (Math.round(v * 100) / 100) + '%">'; }, o = '<colgroup>' + f(10), i;
    for (i = 0; i < n; i++) o += f(w);
    o += f(w * 1.2) + f(15);
    for (i = 0; i < n; i++) o += f(w);
    o += f(w * 1.2) + f(8) + f(15) + '</colgroup>';
    return o;
  }
  function poCard() {
    var singles = X.products().filter(function (p) { return p && isSingle(p) && p.isListedCurrent === true; }).sort(function (a, b) { return String(a.code || '').localeCompare(String(b.code || ''), 'zh-TW', { numeric: true }); }); // 只列本期上架的單條；包材只列上架中的（下架、封存的不列）
    var mats = X.materials().filter(function (m) { return m && X.materialActive(m); }).sort(function (a, b) { return String(a.code || '').localeCompare(String(b.code || ''), 'zh-TW', { numeric: true }); });
    var opt = function (v, t) { return '<option value="' + esc(v) + '">' + esc(t) + '</option>'; };
    var inp = 'style="padding:6px;border:1px solid var(--line-strong);border-radius:8px;font:inherit"';
    var form = '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin:0 0 12px">' +
      '<label class="small" style="display:flex;flex-direction:column;gap:3px">品項<select id="xpPoItem" ' + inp + ' style="max-width:300px"><option value="">選品項</option>' +
      '<optgroup label="單條（條）">' + singles.map(function (p) { return opt('s:' + p.id, label(p)); }).join('') + '</optgroup>' +
      '<optgroup label="包材（個）">' + mats.map(function (m) { return opt('m:' + m.id, (m.code ? m.code + ' ' : '') + m.name); }).join('') + '</optgroup></select></label>' +
      '<label class="small" style="display:flex;flex-direction:column;gap:3px">叫貨量<input id="xpPoQty" type="number" min="1" step="1" inputmode="numeric" placeholder="數量" ' + inp + ' style="width:100px;text-align:right"></label>' +
      '<label class="small" style="display:flex;flex-direction:column;gap:3px">預計到貨日<input id="xpPoEta" type="date" ' + inp + '></label>' +
      '<label class="small" style="display:flex;flex-direction:column;gap:3px">備註（選填）<input id="xpPoNote" type="text" maxlength="60" placeholder="例：廠商、單號" ' + inp + ' style="width:170px"></label>' +
      '<button type="button" class="btn primary" data-act="po-add" style="min-height:34px">新增叫貨</button></div>' +
      '<div id="xpPoHint" class="small" style="margin:-6px 0 12px;min-height:18px">選單條品項後，會列出交貨表上的到貨日與數量，點一下就帶入到貨日和叫貨量；也可以自己選到貨日，叫貨量會自動帶入。</div>';
    // 不另開卡片：放在「採購交貨」卡片裡最上面（見 render 的採購交貨 card）
    return '<div style="padding:0 0 14px;margin:0 0 14px;border-bottom:1px solid var(--line)"><p style="margin:0 0 8px;font-size:1.05em"><b>叫貨（叫了什麼、預計哪天到）</b></p>' + form + '<div id="xpPoList">' + poListHtml() + '</div></div>';
  }
  function poListHtml() {
    var today = X.today(), all = poList();
    var open = all.filter(function (o) { return o.status !== 'received'; }).sort(function (a, b) { return String(a.eta || '9999').localeCompare(String(b.eta || '9999')); });
    var done = all.filter(function (o) { return o.status === 'received'; }).sort(function (a, b) { return X.num(b.at) - X.num(a.at); }).slice(0, 15);
    var cols = [
      { label: '品項', render: function (o) { var l = poLabel(o); return '<span style="white-space:normal;display:inline-block;min-width:150px"><b>' + esc(l.name) + '</b> <span class="small">' + l.type + '</span>' + (o.autoKey ? ' ' + X.ui.tag('交貨表帶入', 'info') : '') + (o.mergeEta ? ' ' + X.ui.tag('合併出貨', 'warn') : '') + '</span>'; } },
      { label: '叫貨量', num: true, render: function (o) { return X.fmt(o.qty) + ' ' + esc(o.unit || ''); } },
      { label: '叫貨日', render: function (o) { return esc(md(o.date)); } },
      { label: '預計到貨日', render: function (o) {
        if (o.status === 'received') return esc(md(o.eta)) + (o.receivedDate ? ' <span class="small">（' + esc(md(o.receivedDate)) + ' 到）</span>' : '');
        var late = o.eta && o.eta < today;
        return '<input type="date" data-poeta="' + esc(o.id) + '" value="' + esc(o.eta || '') + '" aria-label="預計到貨日" style="padding:3px;border:1px solid var(--line-strong);border-radius:6px;font:inherit;font-size:13px">' + (late ? ' ' + X.ui.tag('逾期', 'bad') : '');
      } },
      { label: '備註', render: function (o) { return '<span class="small">' + esc([o.note, o.mergeNote].filter(Boolean).join('　')) + '</span>'; } },
      { label: '', render: function (o) {
        return o.status === 'received'
          ? '<div class="x-row-actions">' + rowBtn('po-undo', o.id, '改回未到貨') + rowBtn('po-del', o.id, '刪除', 'red') + '</div>'
          : '<div class="x-row-actions">' + rowBtn('po-recv', o.id, '已到貨', 'primary') + (o.mergeEta ? rowBtn('po-unmerge', o.id, '取消合併') : '') + rowBtn('po-del', o.id, '刪除', 'red') + '</div>';
      } }
    ];
    var body =       (open.length ? '<p style="margin:0 0 4px"><b>還沒到貨（' + open.length + ' 筆）</b></p>' + X.ui.table(cols, open, {}) : '<p class="small" style="margin:0 0 6px">目前沒有還沒到貨的叫貨。</p>') +
      (done.length ? '<p style="margin:12px 0 4px"><b>已到貨（最近 ' + done.length + ' 筆）</b></p>' + X.ui.table(cols, done, {}) : '') +
      '<p class="small" style="margin:10px 0 0">這裡記錄實際叫貨：叫了什麼、叫多少、預計哪天到。<b>首頁「單條內容物」「包材庫存」的「預計進貨」就是取這裡還沒到貨的紀錄</b>（最近的預計到貨日與數量）；貨到了按「已到貨」，就不會再顯示。同一品項同一天到的會加總。這頁只記錄，不會送出任何訂單給廠商。</p>';
    return body;
  }

  // ---------- 畫面 ----------
  var chip = function (act, id, text, on) {
    return '<button type="button" class="btn ' + (on ? 'primary' : 'gray') + '" data-act="' + act + '" data-v="' + esc(id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" style="min-height:30px;padding:3px 11px;font-size:15px">' + esc(text) + '</button>';
  };
  function rowBtn(act, id, text, cls) { return '<button type="button" class="btn ' + (cls || 'gray') + '" data-act="' + act + '" data-id="' + esc(id) + '" style="min-height:32px;padding:3px 10px;white-space:nowrap">' + text + '</button>'; }
  function datesText(r) {
    return r.ranges && r.ranges.length
      ? r.ranges.map(function (g) { return esc(md(g.start) + (g.end ? '～' + md(g.end) : '')); }).join('<br>')
      : '<span class="small">未填日期</span>';
  }
  function arrivalText(r) {
    return r.ranges && r.ranges.length ? r.ranges.map(function (g) { return esc(md(arrivalOf(g.start))) + ' <span class="small">（三）</span>'; }).join('<br>') : '<span class="small">—</span>';
  }
  function unitOf(r) { return r.noComp ? '盒' : '條'; }
  function signed(n) { return (n > 0 ? '+' : (n < 0 ? '−' : '')) + X.fmt(Math.abs(n)); }
  // 叫貨量與目標的差異
  function diffHtml(r, filtered) {
    if (!(r.ordered > 0)) return r.aim > 0 ? X.ui.tag('還沒叫', 'bad') : '—';
    if (filtered) return '<span class="small">整個檔期</span>';
    var d = r.ordered - r.aim;
    return d === 0 ? X.ui.tag('和目標一致', 'ok') : '<b style="color:var(--' + (d < 0 ? 'bad' : 'warn') + ')">' + signed(d) + '</b>';
  }
  var KIND_TEXT = { create: ['整批叫貨', 'info'], add: ['加量', 'warn'], cut: ['減量', 'bad'] };
  function kindTag(k) { var t = KIND_TEXT[k] || [k || '', 'muted']; return X.ui.tag(t[0], t[1]); }

  function render(el) {
    try { syncActualOrders(); } catch (e0) { console.warn('實際下定量轉叫貨失敗', e0); }
    if (!st.merged) { try { st.merged = JSON.parse(localStorage.getItem('cms_xp_merged') || '{}') || {}; } catch (e0) { st.merged = {}; } }
    var c = compute(), fee = feePct(), egg = eggPct(), filtered = c.weekFiltering, all = compute({ all: true });
    if (st.item && !all.rows.some(function (r) { return String(r.id) === String(st.item); })) st.item = '';
    var html = '<p class="small" style="margin:0 0 12px">叫貨<b>一律以條計算</b>：禮盒依單條內容物換算成條（1 盒鳳費5入＝5 條鳳費），單條單賣直接算條。下面的<b>採購交貨表</b>依到貨日列出每個口味的<b>預估量</b>（目標叫貨：費雪 ' + fee + '%、蛋捲 ' + egg + '%，比例在「計算規則」可改），右邊是<b>實際下定量</b>，可以直接填。這頁只記錄數字，不會送出任何訂單給廠商。</p>';
    // 篩選：預估期間（可複選）、到貨日（起～迄）、品項
    var filterHtml = '', filterBanner = '';
    if (all.weekList.length || all.rows.length) {
      var lbl = 'class="small" style="min-width:64px;font-weight:700"';
      filterHtml = '<div style="padding:12px 14px;margin:0 0 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2,#f7f8f6)">' +
        (all.weekList.length ? '<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin-bottom:10px">' +
          '<label style="display:inline-flex;gap:8px;align-items:center"><span ' + lbl + '>預估期間</span>' +
          '<select id="xpWeek" aria-label="預估期間篩選" style="padding:6px;border:1px solid var(--line-strong);border-radius:8px;font:inherit"><option value="">全部期間</option>' +
          all.weekList.map(function (g) { return '<option value="' + esc(g.start) + '"' + (g.start === st.week ? ' selected' : '') + '>' + esc(md(g.start) + '～' + md(g.end)) + '</option>'; }).join('') + '</select></label>' +
          '<label style="display:inline-flex;gap:8px;align-items:center"><span ' + lbl + '>到貨日</span>' +
          '<select id="xpArr" aria-label="到貨日篩選" style="padding:6px;border:1px solid var(--line-strong);border-radius:8px;font:inherit"><option value="">全部到貨日</option>' +
          all.weekList.map(function (g) { return '<option value="' + esc(g.start) + '"' + (g.start === st.week ? ' selected' : '') + '>' + esc(md(arrivalOf(g.start)) + '（三）') + '</option>'; }).join('') + '</select></label></div>' : '') +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span ' + lbl + '>品項</span>' +
        '<select id="xpItem" aria-label="品項篩選" style="padding:6px;border:1px solid var(--line-strong);border-radius:8px;font:inherit;max-width:340px"><option value="">全部品項</option>' +
        all.rows.map(function (r) { return '<option value="' + esc(r.id) + '"' + (String(r.id) === String(st.item) ? ' selected' : '') + '>' + esc((r.single ? '單條｜' : '禮盒｜') + label(r.p)) + '</option>'; }).join('') + '</select>' +
        (st.week || st.item ? '<button type="button" class="btn gray" data-act="filter-clear" style="min-height:34px">清除篩選</button>' : '') + '</div></div>';
      if (filtered || st.item) {
        var parts = [];
        if (st.week) { var gw = all.weekList.find(function (x) { return x.start === st.week; }); parts.push('預估期間 ' + esc(md(st.week) + '～' + md(gw ? gw.end : '')) + '（到貨日 ' + esc(md(arrivalOf(st.week))) + '）'); }
        if (st.item) { var ip = all.rows.find(function (r) { return String(r.id) === String(st.item); }); parts.push('品項 ' + esc(ip ? label(ip.p) : '')); }
        filterBanner = X.ui.banner('info', '目前篩選：<b>' + parts.join('；') + '</b>。' + (filtered ? '預估、100%、70%、目標叫貨只算篩到的那幾週；<b>叫貨量是整個檔期的，不分週</b>，所以不顯示和目標的差異。' : '') + '按「清除篩選」回到全部。');
      }
    }

    if (!c.fb.any) {
      html += X.ui.banner('warn', '「業績預估」頁還沒有填預估量（目前檔期：' + esc(c.fb.name || '未命名') + '），算不出要叫多少貨。禮盒和單條的預估量都到「業績預估」填。') +
        '<div style="margin:8px 0"><button type="button" class="btn primary" data-go="xSalesForecast">到「業績預估」</button></div>';
    }

    var sum = function (list, k) { return list.reduce(function (t, r) { return t + r[k]; }, 0); };
    var feeG = c.gifts.filter(function (r) { return !r.egg; }), eggG = c.gifts.filter(function (r) { return r.egg; });
    var todo = all.rows.filter(function (r) { return r.aim > 0 && !(r.ordered > 0); });
    var logsAll = changesOf(''), adjN = logsAll.filter(function (e) { return e.kind !== 'create'; }).length, lastLog = logsAll[0];
    var kp = function (name, list) {
      var o = sum(list, 'ordered'), a = sum(list, 'aim');
      return { label: name + '：叫貨量', value: X.fmt(o) + ' 條', tone: o === 0 && a > 0 ? 'bad' : (o < a ? 'warn' : 'ok'), sub: '目標 ' + X.fmt(a) + (o > 0 && !filtered ? '、差異 ' + (o - a === 0 ? '0' : signed(o - a)) : '') + '；100% ' + X.fmt(sum(list, 'u100')) + '、' + fee + '% ' + X.fmt(sum(list, 'u70')) };
    };
    html += X.ui.kpis([
      kp('費雪禮盒', feeG), kp('蛋捲禮盒', eggG), kp('單條（單賣）', c.singles),
      { label: '叫貨量異動', value: adjN + ' 次', tone: adjN ? 'warn' : 'muted', sub: lastLog ? '最近 ' + tm(lastLog.at) + ' ' + (lastLog.by || '') : '目前沒有異動紀錄' }
    ]);

    if (c.noComp.length) {
      html += X.ui.banner('warn', '這些禮盒還沒有設單條內容物，沒辦法換算成條（先按 1 盒算，單位顯示「盒」）：' + c.noComp.map(function (r) { return esc(label(r.p)); }).join('、') + '。請到「禮盒資料」設定單條內容物。');
    }


    var convText = function (r) {
      if (r.single) return '<span class="small">—</span>';
      if (r.noComp) return X.ui.tag('沒設單條內容物', 'warn');
      return r.conv.length ? r.conv.map(function (x) { return esc(x.p.name) + ' <b>' + X.fmt(x.n, 1) + '</b> 條'; }).join('<br>') : '<span class="small">—</span>';
    };
    var cols = [
      { label: '品項', render: function (r) { return '<span style="display:inline-block;min-width:150px;white-space:normal"><b>' + esc(label(r.p)) + '</b> <span class="small">' + (r.single ? '單條' : (r.egg ? '蛋捲' : '費雪')) + '</span>' + (r.extra ? ' ' + X.ui.tag('預估沒填', 'muted') : '') + '</span>'; } },
      { label: '廠商', render: function (r) { return r.supplier ? esc(r.supplier.name) : '<span class="small">未指定</span>'; } },
      { label: '業績預估', num: true, render: function (r) { return r.est > 0 ? X.fmt(r.est) + (r.single ? ' 條' : ' 盒') : '—'; } },
      { label: '每盒條數', num: true, render: function (r) { return r.single ? '—' : (r.noComp ? '—' : X.fmt(r.per, 2)); } },
      { label: '100%（條）', num: true, render: function (r) { return r.est > 0 ? X.fmt(r.u100) : '—'; } },
      { label: fee + '%（條）', num: true, render: function (r) { return r.est > 0 ? X.fmt(r.u70) : '—'; } },
      { label: '目標叫貨（條）', num: true, render: function (r) { return r.est > 0 ? '<b>' + X.fmt(r.target) + '</b>' + (r.noComp ? ' <span class="small">盒</span>' : '') : '—'; } },
      { label: '轉換單條（目標拆成各單條）', render: convText },
      { label: '叫貨量（條）', num: true, render: function (r) { return r.ordered ? '<b>' + X.fmt(r.ordered) + '</b>' + (r.noComp ? ' <span class="small">盒</span>' : '') : '—'; } },
      { label: '和目標的差異', num: true, render: function (r) { return diffHtml(r, filtered); } },
      { label: '', render: function (r) { return rowBtn('adj', r.id, r.ordered > 0 ? '修改叫貨量' : '設定叫貨量', r.ordered > 0 ? 'gray' : 'primary'); } }
    ];
    // 預估區間與到貨日期：每個品項、每一週各一列（依到貨日排序），不同品項不加總
    var wrows = [];
    c.rows.forEach(function (r) {
      (r.ranges || []).forEach(function (g) {
        if (!(g.est > 0)) return;
        var feeB = Math.ceil(g.est * (fee / 100) - 1e-9), tB = X.buyBoxes(r.p, g.est), ps = c.cv.parts(r.p);
        wrows.push({ r: r, g: g, arr: arrivalOf(g.start), est: g.est, u100: g.est * r.per, u70: feeB * r.per, target: tB * r.per,
          conv: (r.single || r.noComp || !ps) ? [] : ps.map(function (pt) { return { p: pt.single, n: tB * pt.qty }; }) });
      });
    });
    wrows.sort(function (a, b) { return String(a.arr).localeCompare(String(b.arr)) || String(a.g.start).localeCompare(String(b.g.start)) || ((a.r.single ? 1 : 0) - (b.r.single ? 1 : 0)) || String(a.r.p.code || '').localeCompare(String(b.r.p.code || ''), 'zh-TW', { numeric: true }); });
    var wcols = [
      { label: '到貨日期', render: function (w) { return '<b>' + esc(md(w.arr)) + '</b> <span class="small">（三）</span>'; } },
      { label: '預估區間', render: function (w) { return esc(md(w.g.start) + (w.g.end ? '～' + md(w.g.end) : '')); } },
      { label: '品項', render: function (w) { return '<span style="display:inline-block;min-width:150px;white-space:normal"><b>' + esc(label(w.r.p)) + '</b> <span class="small">' + (w.r.single ? '單條' : (w.r.egg ? '蛋捲' : '費雪')) + '</span></span>'; } },
      { label: '廠商', render: function (w) { return w.r.supplier ? esc(w.r.supplier.name) : '<span class="small">未指定</span>'; } },
      { label: '業績預估', num: true, render: function (w) { return X.fmt(w.est) + (w.r.single ? ' 條' : ' 盒'); } },
      { label: '100%（條）', num: true, render: function (w) { return X.fmt(w.u100); } },
      { label: fee + '%（條）', num: true, render: function (w) { return X.fmt(w.u70); } },
      { label: '目標叫貨（條）', num: true, render: function (w) { return '<b>' + X.fmt(w.target) + '</b>' + (w.r.noComp ? ' <span class="small">盒</span>' : ''); } },
      { label: '轉換單條（目標拆成各單條）', render: function (w) { return convText({ single: w.r.single, noComp: w.r.noComp, conv: w.conv }); } }
    ];
    // 採購交貨表（比照 Excel）：每個到貨日一列、每個口味（單條）一欄，每周小計、販售區間、備註；最下面口味小計。費雪、蛋捲各一張，單位都是條
    // 業績預估量改過（鎖定日期後的「業績異動」）：這頁是連動業績預估的，所以同一份算兩次——現在的量、和「原本的量」（第一次異動前），有差的地方標紅
    var fo0 = X.db() && X.db().salesForecastV5, sdepts = typeof SF_LOCATIONS !== 'undefined' ? SF_LOCATIONS : [];
    var deptName = function (k) { return typeof SF_LABELS !== 'undefined' && SF_LABELS[k] ? SF_LABELS[k] : k; };
    var origOf = {}; // 'code|週別(0起)|單位' → 原本的量
    X.get('forecastChanges').filter(function (e) { return e && e.kind === 'change' && (!e.seasonId || e.seasonId === seasonId()); })
      .sort(function (a, b) { return X.num(a.at) - X.num(b.at); })
      .forEach(function (e) { var k = e.code + '|' + (X.num(e.week) - 1) + '|' + e.loc; if (!(k in origOf)) origOf[k] = X.num(e.fromQty); });
    var deptEst = function (code, n, k, orig) {
      var fr = fo0 && fo0.rows && fo0.rows[code];
      if (orig) { var key = code + '|' + n + '|' + k; if (key in origOf) return origOf[key]; }
      return X.num(fr && fr.lines && fr.lines[n] && fr.lines[n][k] && fr.lines[n][k].est);
    };
    var buildPiv = function (orig, cc) {
      cc = cc || c;
      var piv = { fee: { rows: {}, cols: {} }, egg: { rows: {}, cols: {} } }, eggTotals = {}, feeTotals = {}, entries = [];
      cc.rows.forEach(function (r) {
        var code = String(r.p.code || r.p.id), fr = fo0 && fo0.rows && fo0.rows[code];
        if (!fr) return;
        var ps = cc.cv.parts(r.p) || [];
        for (var n = 0; n < 8; n++) {
          var start = fr.dates && fr.dates[n];
          if (!start) continue;
          if (cc.weekFiltering && cc.sel.indexOf(start) < 0) continue;
          var est = 0;
          sdepts.forEach(function (k) { est += deptEst(code, n, k, orig); });
          if (!(est > 0)) continue;
          var g = { start: start, end: (fr.ends && fr.ends[n]) || (typeof sfAddDays === 'function' ? sfAddDays(start, 6) : ''), est: est };
          var boxes = st.basis === 'u100' ? est : (st.basis === 'custom' ? Math.ceil(est * (st.pct / 100) - 1e-9) : X.buyBoxes(r.p, est));
          entries.push({ r: r, g: g, ps: ps, boxes: boxes, extra: 0 });
        }
      });
      // 這個到貨日所有蛋捲禮盒的總盒數（不補整箱，只告訴總數）
      var partsOf = function (e, egg) { return e.ps.filter(function (pt) { return !!X.isEggGift(pt.single) === egg; }); };
      entries.forEach(function (e) {
        if (e.r.single || !(e.boxes > 0)) return;
        if (e.r.egg) eggTotals[e.g.start] = (eggTotals[e.g.start] || 0) + e.boxes;
      });
      entries.forEach(function (e) {
        var r = e.r, g = e.g, boxes = e.boxes;
        // 禮盒（盒）與單賣單條（單支，條）：蛋捲、費雪各自填進這個到貨日的備註；parts＝每盒（每條）含哪些口味、各幾條（實際量回算用）
        var itParts = partsOf(e, !!r.egg);
        if (r.egg) {
          var tk = 'egg', er = piv[tk].rows[g.start] || (piv[tk].rows[g.start] = { start: g.start, end: g.end, v: {} });
          (er.items = er.items || []).push({ name: r.p.name || label(r.p), boxes: boxes, extra: e.extra, single: r.single, parts: itParts.map(function (pt) { return { id: String(pt.single.id), q: X.num(pt.qty) }; }) });
        }
        e.ps.forEach(function (pt) {
          var P = piv[X.isEggGift(pt.single) ? 'egg' : 'fee'];
          var row = P.rows[g.start] || (P.rows[g.start] = { start: g.start, end: g.end, v: {} });
          row.v[pt.single.id] = (row.v[pt.single.id] || 0) + boxes * pt.qty;
          P.cols[pt.single.id] = pt.single;
        });
      });
      return { piv: piv, eggTotals: eggTotals, feeTotals: feeTotals };
    };
    var nowP = buildPiv(false), orgP = buildPiv(true), piv = nowP.piv, eggTotals = nowP.eggTotals, pivDiff = false;
    var wdays = ['日', '一', '二', '三', '四', '五', '六'];
    var dayText = function (d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? md(d) + '(' + wdays[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()] + ')' : ''; };
    var noteOf = function (group, week) { var n = X.get('deliveryNotes').find(function (x) { return x && x.group === group && x.week === week && (x.seasonId || '') === seasonId(); }); return n ? String(n.note || '') : ''; };
    var thS = 'style="background:#2f5d1e;color:#fff;text-align:center;padding:8px 10px;white-space:nowrap;border:1px solid #1f4012"';
    var tdS = 'style="padding:6px 10px;border:1px solid #cfd8c8;text-align:right;white-space:nowrap"';
    var yel = 'background:#fff36b;font-weight:700;';
    var RED = 'color:#c00000;font-weight:700;', REDBG = 'background:#ffe6e6;';
    var cell = function (cv, ov, extraStyle, base) { // 一格數字：有改過 → 紅字 ＋ 下面小字「原 xx」
      if (cv === ov) return '<td ' + (base || tdS) + '>' + X.fmt(cv) + '</td>';
      pivDiff = true;
      return '<td style="padding:6px 10px;border:1px solid #cfd8c8;text-align:right;white-space:nowrap;' + (extraStyle || '') + REDBG + '"><span style="' + RED + '">' + X.fmt(cv) + '</span><div style="color:#c00000;font-size:.8em;font-weight:400">原 ' + X.fmt(ov) + '</div></td>';
    };
    // 實際下定量（db.deliveryActuals：{ seasonId, group, week（區間起）, singleId（口味）, qty }）：採購實際下訂的條數，直接填
    var actualMap = {}, autoAct = {}; // autoAct：由「實際量備註」的禮盒數回算出來的口味實際下定量（淡黃底）
    var AUTO_TIP = '由實際量備註的禮盒數回算（可以手動再改）';
    var autoTd = function (k) { return autoAct[k] ? ' title="' + AUTO_TIP + '" style="padding:2px 4px;border:1px solid #cfd8c8;background:#fff3cf"' : ' style="padding:2px 4px;border:1px solid #cfd8c8"'; };
    X.get('deliveryActuals').forEach(function (a) { if (a && (a.seasonId || '') === seasonId()) { actualMap[a.group + '|' + a.week + '|' + a.singleId] = X.num(a.qty); if (a.auto) autoAct[a.group + '|' + a.week + '|' + a.singleId] = 1; } });
    var pivotHtml = function (key, title) {
      var P = nowP.piv[key], O = orgP.piv[key], colMap = {}, kp = key === 'fee' ? 'F' : '', totN = key === 'egg' ? nowP.eggTotals : nowP.feeTotals, totO = key === 'egg' ? orgP.eggTotals : orgP.feeTotals;
      Object.keys(P.cols).forEach(function (k) { colMap[k] = P.cols[k]; });
      Object.keys(O.cols).forEach(function (k) { colMap[k] = colMap[k] || O.cols[k]; });
      var cols = Object.keys(colMap).map(function (k) { return colMap[k]; }).sort(function (a, b) { return String(a.code || '').localeCompare(String(b.code || ''), 'zh-TW', { numeric: true }); });
      var starts = {};
      Object.keys(P.rows).forEach(function (k) { starts[k] = 1; });
      Object.keys(O.rows).forEach(function (k) { starts[k] = 1; });
      var rows = Object.keys(starts).sort();
      if (!rows.length) return '';
      var colTot = {}, ocolTot = {}, grand = 0, ogrand = 0, colA = {}, grandA = 0;
      var xrows = [];
      // 合併顯示：勾選幾列後按「合併成一列」，這幾列在表上併成一列（預估、實際、小計加總；備註接在一起），按「分開」就還原。只是畫面上的合併，不動叫貨、不動交貨日、不動任何資料。
      var groupOf = {}, mergedExp = {};
      (st.merged[key] || []).forEach(function (g0) { var g1 = g0.filter(function (s0) { return starts[s0]; }).sort(); if (g1.length >= 2) g1.forEach(function (s0) { groupOf[s0] = g1; }); });
      var mergedRowHtml = function (g) {
        var tdb = 'padding:6px 10px;border:1px solid #cfd8c8;', gold = 'background:#fff3cf;';
        var sumV = cols.map(function (cp) { return g.reduce(function (t, s0) { var rr = P.rows[s0]; return t + ((rr && rr.v[cp.id]) || 0); }, 0); });
        var sumO = cols.map(function (cp) { return g.reduce(function (t, s0) { var oo = O.rows[s0]; return t + ((oo && oo.v[cp.id]) || 0); }, 0); });
        var sumA = cols.map(function (cp) { var any = false, t = 0; g.forEach(function (s0) { var k = key + '|' + s0 + '|' + cp.id; if (k in actualMap) { any = true; t += actualMap[k]; } }); return any ? t : null; });
        // 合併列的實際下定量可以直接填（db.deliveryActuals，group＝'mact'，week＝合併的第一列，singleId＝'表別|口味 id'；不連動叫貨）；沒填就顯示底下各列已填的加總
        var g0 = g[0], mOv = cols.map(function (cp) { var k = 'mact|' + g0 + '|' + key + '|' + cp.id; return k in actualMap ? actualMap[k] : null; });
        var effA = cols.map(function (cp, j) { return mOv[j] != null ? mOv[j] : (sumA[j] || 0); });
        var add = function (a, b) { return a + b; }, sub = sumV.reduce(add, 0), osub = sumO.reduce(add, 0), subA = effA.reduce(add, 0);
        var days = g.map(function (s0) { return dayText(arrivalOf(s0)); }).join('＋');
        var ranges = g.map(function (s0) { var rr = P.rows[s0] || O.rows[s0]; return md(s0) + '-' + md(rr ? rr.end : ''); }).join('＋');
        var notes = g.map(function (s0) { return noteOf(key, s0); }).filter(Boolean).join('；'), notesA = g.map(function (s0) { return noteOf('ra' + key, s0); }).filter(Boolean).join('；');
        var egT = g.reduce(function (t, s0) { return t + (totN[s0] || 0); }, 0), egO = g.reduce(function (t, s0) { return t + (totO[s0] || 0); }, 0);
        // 蛋捲的備註：每個禮盒、單支品項也跨列加總（預估；有填的實際也加總），一行一個品項
        var itemHtml = '', itemActHtml = '', itemActSum = 0, plainItems = [], plainAct = [], plainTotal = '', plainTotalA = '';
        {
          var agg = {}, ord = [], actHtmlArr = [];
          g.forEach(function (s0) {
            var r0 = P.rows[s0], o0 = O.rows[s0];
            ((r0 && r0.items) || []).forEach(function (it) { var k = kp + (it.single ? 's:' : 'g:') + it.name, a = agg[k] || (agg[k] = { name: it.name, single: it.single, cur: 0, org: 0, act: null, parts: it.parts || [] }); a.cur += it.boxes; if (ord.indexOf(k) < 0) ord.push(k); });
            ((o0 && o0.items) || []).forEach(function (it) { var k = kp + (it.single ? 's:' : 'g:') + it.name, a = agg[k] || (agg[k] = { name: it.name, single: it.single, cur: 0, org: 0, act: null, parts: it.parts || [] }); a.org += it.boxes; if (ord.indexOf(k) < 0) ord.push(k); });
            ord.forEach(function (k) { var ak = 'item|' + s0 + '|' + k; if (ak in actualMap) agg[k].act = (agg[k].act || 0) + actualMap[ak]; });
          });
          itemHtml = ord.map(function (k) { return agg[k]; }).sort(function (a, b) { return ((a.single ? 1 : 0) - (b.single ? 1 : 0)) || ((b.cur || b.org) - (a.cur || a.org)); }).map(function (a) {
            var unit = a.single ? '條' : '盒', nm = a.single ? a.name + '單支' : a.name;
            var ik = kp + (a.single ? 's:' : 'g:') + a.name, ov = ('mitem|' + g[0] + '|' + key + '|' + ik) in actualMap ? actualMap[('mitem|' + g[0] + '|' + key + '|' + ik)] : null, eff = ov != null ? ov : (a.act != null ? a.act : null);
            if (eff != null && !a.single) itemActSum += eff;
            plainItems.push(nm + '（預估 ' + X.fmt(a.cur) + unit + '）');
            if (eff != null) plainAct.push(nm + '（實際 ' + X.fmt(eff) + unit + '）');
            var act = ' <input type="number" min="0" step="any" inputmode="numeric" data-miact="1" data-week="' + esc(g[0]) + '" data-fid="' + esc(key + '|' + ik) + '" data-item="' + esc(ik) + '" value="' + (ov != null ? esc(ov) : '') + '" placeholder="' + (a.act != null ? esc(a.act) : '實際') + '" aria-label="' + esc(nm + ' 合併後實際' + unit + '數') + '" style="width:66px;text-align:right;padding:1px 4px;border:1px solid #cfd8c8;border-radius:5px;background:#eaf3fb;font:inherit;font-size:13px;font-weight:400"> <span class="small" style="font-weight:400">' + unit + '</span>';
            actHtmlArr.push('<div>' + esc(nm) + act + ((a.parts && a.parts.length) ? '' : ' <span class="small" style="color:#c00000;font-weight:400">⚠沒設單條內容物，無法回算</span>') + '</div>');
            if (a.cur === a.org) return '<div>' + esc(nm) + '（預估 ' + X.fmt(a.cur) + unit + '）</div>';
            pivDiff = true;
            return '<div><span style="' + RED + '">' + esc(nm) + '（預估 現 ' + X.fmt(a.cur) + unit + '，原 ' + X.fmt(a.org) + unit + '）</span></div>';
          }).join('');
          itemActHtml = actHtmlArr.join('');
          if (egT > 0 || egO > 0) itemHtml += '<div style="font-weight:700">' + (egT === egO ? '禮盒預估總盒數 ' + X.fmt(egT) + ' 盒' : '<span style="' + RED + '">禮盒預估總盒數 現 ' + X.fmt(egT) + ' 盒，原 ' + X.fmt(egO) + ' 盒</span>') + '</div>';
          if (ord.length) itemActHtml += '<div style="font-weight:700">實際合計 <span data-misum>' + X.fmt(itemActSum) + '</span> 盒</div>';
        }
        if (egT > 0 || egO > 0) plainTotal = '禮盒預估總盒數 ' + X.fmt(egT) + ' 盒';
        if (plainAct.length) plainTotalA = '實際合計 ' + X.fmt(itemActSum) + ' 盒';
        // 匯出 Excel 用：合併列的內容（預估加總、合併列填的實際量、品項加總＋實際、合併後的到貨日）
        mergedExp[g[0]] = { start: g[0], day: dayText(noteOf('md' + key, g[0]) || arrivalOf(g[0])) + '（合併：' + days + '）', range: ranges, est: sumV,
          act: cols.map(function (cp, j) { return mOv[j] != null ? mOv[j] : sumA[j]; }),
          note: [notes, noteOf('m' + key, g[0])].concat(plainItems, plainTotal ? [plainTotal] : []).filter(Boolean).join('\n'),
          noteA: [notesA, noteOf('mra' + key, g[0])].concat(plainAct, plainTotalA ? [plainTotalA] : []).filter(Boolean).join('\n') };
        return '<tr data-mgroup="' + esc(g[0]) + '"><td style="' + gold + tdb + 'font-weight:700;text-align:center;white-space:normal"><input type="date" data-dnote="md' + key + '" data-mday="1" data-week="' + esc(g[0]) + '" value="' + esc(noteOf('md' + key, g[0]) || arrivalOf(g[0])) + '" aria-label="合併後的到貨日期（可以修改）" title="合併後的到貨日期，可以修改（只是這個畫面的日期，不連動叫貨）" style="width:100%;box-sizing:border-box;border:1px solid #cfd8c8;border-radius:5px;padding:1px;font:inherit;font-size:11.5px;font-weight:700;background:#fff"><div class="small" style="font-weight:400">合併：' + esc(days) + '</div><div style="font-weight:400"><span class="small">已合併 ' + g.length + ' 列</span> <button type="button" class="btn gray" data-act="merge-split" data-v="' + key + '|' + esc(g[0]) + '" style="min-height:26px;padding:1px 8px;font-size:12px">分開</button></div></td>' +
          cols.map(function (cp, j) { return cell(sumV[j], sumO[j], '', 'style="background:#fff9e6;' + tdb + 'text-align:right;white-space:nowrap"'); }).join('') +
          cell(sub, osub, yel, 'style="' + yel + tdb + 'text-align:right;white-space:nowrap"') +
          '<td style="' + tdb + 'white-space:normal">' + (notes ? '<div>' + esc(notes) + '</div>' : '') + itemHtml + '<input type="text" data-dnote="m' + key + '" data-week="' + esc(g[0]) + '" value="' + esc(noteOf('m' + key, g[0])) + '" maxlength="100" placeholder="合併預估量備註" aria-label="合併預估量備註" style="width:100%;min-width:0;box-sizing:border-box;border:0;border-top:1px dashed #cfd8c8;background:transparent;font:inherit;margin-top:4px"></td>' +
          cols.map(function (cp, j) { return '<td' + autoTd('mact|' + g0 + '|' + key + '|' + cp.id) + '><input type="number" min="0" step="any" inputmode="numeric" data-mact="1" data-week="' + esc(g0) + '" data-fid="' + esc(key + '|' + cp.id) + '" value="' + (mOv[j] != null ? esc(mOv[j]) : '') + '" placeholder="' + (sumA[j] != null ? esc(sumA[j]) : '實際') + '" aria-label="' + esc((cp.name || label(cp)) + ' 合併後實際下定量') + '" style="width:100%;min-width:46px;box-sizing:border-box;text-align:right;border:0;background:transparent;font:inherit"></td>'; }).join('') +
          '<td data-masub style="' + yel + tdb + 'text-align:right;white-space:nowrap">' + X.fmt(subA) + '</td>' +
          '<td style="' + tdb + 'text-align:center">' + esc(ranges) + '</td>' +
          '<td style="' + tdb + 'white-space:normal;background:#f4f9fd">' + (notesA ? '<div>' + esc(notesA) + '</div>' : '') + itemActHtml + '<input type="text" data-dnote="mra' + key + '" data-week="' + esc(g[0]) + '" value="' + esc(noteOf('mra' + key, g[0])) + '" maxlength="100" placeholder="合併實際量備註" aria-label="合併實際量備註" style="width:100%;min-width:0;box-sizing:border-box;border:0;border-top:1px dashed #cfd8c8;background:transparent;font:inherit;margin-top:4px"></td></tr>';
      };
      var mergeSwap = function (st0, html) { var g = groupOf[st0]; if (!g) return html; return g[0] === st0 ? mergedRowHtml(g) : ''; };
      var body = rows.map(function (st0) {
        var r = P.rows[st0] || { start: st0, end: O.rows[st0].end, v: {}, items: [] }, o = O.rows[st0] || { v: {}, items: [] };
        var sub = 0, osub = 0;
        var tds = cols.map(function (cp) {
          var v = r.v[cp.id] || 0, ov = o.v[cp.id] || 0;
          sub += v; osub += ov; colTot[cp.id] = (colTot[cp.id] || 0) + v; ocolTot[cp.id] = (ocolTot[cp.id] || 0) + ov;
          return cell(v, ov);
        }).join('');
        grand += sub; ogrand += osub;
        // 實際下定量：每個口味一格（可以填），格子裡淺灰字是預估量，方便照著填
        var subA = 0;
        var atds = cols.map(function (cp) {
          var k = key + '|' + r.start + '|' + cp.id, av = k in actualMap ? actualMap[k] : null, est = r.v[cp.id] || 0;
          if (av != null) { subA += av; colA[cp.id] = (colA[cp.id] || 0) + av; }
          return '<td' + autoTd(k) + '><input type="number" min="0" step="any" inputmode="numeric" data-dact="' + key + '" data-week="' + esc(r.start) + '" data-single="' + esc(cp.id) + '" value="' + (av != null ? esc(av) : '') + '" placeholder="' + esc(est) + '" aria-label="' + esc((cp.name || label(cp)) + ' 實際下定量') + '" style="width:92px;text-align:right;border:0;background:transparent;font:inherit"></td>';
        }).join('');
        grandA += subA;
        var autoNote = '', autoAct = '', plainArr = [], plainAct = [], totalPlain = '', totalPlainAct = '', actSum = 0, actLines = [];
        {
          // 一個品項一行，名稱後面括號才寫數量；改過的那一行紅字，寫現在和原本
          var names = {}, order = [];
          (r.items || []).forEach(function (it) { var k = kp + (it.single ? 's:' : 'g:') + it.name; if (!names[k]) { names[k] = { name: it.name, single: it.single, cur: it, org: null }; order.push(k); } else names[k].cur = it; });
          (o.items || []).forEach(function (it) { var k = kp + (it.single ? 's:' : 'g:') + it.name; if (!names[k]) { names[k] = { name: it.name, single: it.single, cur: null, org: it }; order.push(k); } else names[k].org = it; });
          var lines = order.map(function (k) { return names[k]; }).sort(function (a, b) { return ((a.single ? 1 : 0) - (b.single ? 1 : 0)) || (((b.cur || b.org).boxes) - ((a.cur || a.org).boxes)); }).map(function (x) {
            var cb = x.cur ? x.cur.boxes : 0, ob = x.org ? x.org.boxes : 0, unit = x.single ? '條' : '盒', nm = x.single ? x.name + '單支' : x.name;
            // 每個品項右邊有「實際」格子給採購填（db.deliveryActuals，group＝'item'，singleId＝'g:禮盒名'或's:單支名'，week＝這一列的預估區間起）
            var ik = kp + (x.single ? 's:' : 'g:') + x.name, iv = ('item|' + st0 + '|' + ik) in actualMap ? actualMap['item|' + st0 + '|' + ik] : null;
            if (iv != null && !x.single) actSum += iv;
            var inH = ' <input type="number" min="0" step="any" inputmode="numeric" data-iact="1" data-xk="' + key + '" data-week="' + esc(st0) + '" data-item="' + esc(ik) + '" value="' + (iv != null ? esc(iv) : '') + '" placeholder="實際" aria-label="' + esc(nm + ' 實際' + unit + '數') + '" style="width:66px;text-align:right;padding:1px 4px;border:1px solid #cfd8c8;border-radius:5px;background:#eaf3fb;font:inherit;font-size:13px;font-weight:400"> <span class="small" style="font-weight:400">' + unit + '</span>';
            plainArr.push(nm + '（預估 ' + X.fmt(cb) + unit + '）');
            if (iv != null) plainAct.push(nm + '（實際 ' + X.fmt(iv) + unit + '）');
            var pp0 = ((x.cur || x.org) || {}).parts || [], warn0 = pp0.length ? '' : ' <span class="small" style="color:#c00000;font-weight:400">⚠沒設單條內容物，無法回算</span>';
            actLines.push('<div style="white-space:normal">' + esc(nm) + inH + warn0 + '</div>');
            if (cb === ob) return '<div style="white-space:normal">' + esc(nm) + '（預估 ' + X.fmt(cb) + unit + '）</div>';
            pivDiff = true;
            return '<div style="white-space:normal"><span style="' + RED + '">' + esc(nm) + '（預估 現 ' + X.fmt(cb) + unit + '，原 ' + X.fmt(ob) + unit + '）</span></div>';
          });
          if (lines.length) {
            var et = totN[st0] || 0, eo = totO[st0] || 0;
            autoNote = lines.join('');
            if (et > 0 || eo > 0) {
              autoNote += '<div>' + (et === eo ? '<span style="font-weight:700">禮盒預估總盒數 ' + X.fmt(et) + ' 盒</span>' : '<span style="' + RED + '">禮盒預估總盒數 現 ' + X.fmt(et) + ' 盒，原 ' + X.fmt(eo) + ' 盒</span>') + '</div>';
              totalPlain = '禮盒預估總盒數 ' + X.fmt(et) + ' 盒';
            }
            autoAct = actLines.join('') + '<div><span style="font-weight:700">實際合計 <span data-isum="' + esc(st0) + '">' + X.fmt(actSum) + '</span> 盒</span></div>';
            totalPlainAct = '實際合計 ' + X.fmt(actSum) + ' 盒';
          }
        }
        xrows.push({ day: dayText(arrivalOf(r.start)), range: md(r.start) + '-' + md(r.end), est: cols.map(function (cp) { return r.v[cp.id] || 0; }),
          act: cols.map(function (cp) { var k2 = key + '|' + r.start + '|' + cp.id; return k2 in actualMap ? actualMap[k2] : null; }),
          start: r.start, note: [noteOf(key, r.start)].concat(plainArr, totalPlain ? [totalPlain] : []).filter(Boolean).join('\n'),
          noteA: [noteOf('ra' + key, r.start)].concat(plainAct, totalPlainAct && plainAct.length ? [totalPlainAct] : []).filter(Boolean).join('\n') });
        var rowHtml = '<tr><td style="padding:6px 10px;border:1px solid #cfd8c8;font-weight:700;text-align:center;white-space:nowrap;background:#e2efd9"><label style="display:inline-flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" data-merge="' + key + '|' + esc(r.start) + '"' + (st.mergeSel[key + '|' + r.start] ? ' checked' : '') + ' aria-label="勾選要合併出貨" title="勾選：合併出貨">' + esc(dayText(arrivalOf(r.start))) + '</label></td>' + tds +
          cell(sub, osub, yel, 'style="' + yel + 'padding:6px 10px;border:1px solid #cfd8c8;text-align:right;white-space:nowrap"') +
          '<td style="padding:4px 6px;border:1px solid #cfd8c8">' + (autoNote ? '<div style="white-space:normal;font-weight:700;margin:0 0 4px;line-height:1.5">' + autoNote + '</div>' : '') + '<input type="text" data-dnote="' + key + '" data-week="' + esc(r.start) + '" value="' + esc(noteOf(key, r.start)) + '" maxlength="100" placeholder="預估量備註" aria-label="預估量備註" style="width:100%;min-width:0;box-sizing:border-box;border:0;background:transparent;font:inherit"></td>' +
          atds + '<td data-asub="1" style="' + yel + 'padding:6px 10px;border:1px solid #cfd8c8;text-align:right;white-space:nowrap">' + X.fmt(subA) + '</td>' +
          '<td style="padding:6px 10px;border:1px solid #cfd8c8;text-align:center;white-space:nowrap">' + esc(md(r.start) + '-' + md(r.end)) + '</td>' +
          '<td style="padding:4px 6px;border:1px solid #cfd8c8;background:#f4f9fd">' + (autoAct ? '<div style="white-space:normal;font-weight:700;margin:0 0 4px;line-height:1.5">' + autoAct + '</div>' : '') + '<input type="text" data-dnote="ra' + key + '" data-week="' + esc(r.start) + '" value="' + esc(noteOf('ra' + key, r.start)) + '" maxlength="100" placeholder="實際量備註（例：已交貨）" aria-label="實際量備註" style="width:100%;min-width:0;box-sizing:border-box;border:0;background:transparent;font:inherit"></td></tr>';
        return mergeSwap(st0, rowHtml);
      }).join('');
      var yb = 'style="' + yel + 'padding:6px 10px;border:1px solid #cfd8c8;text-align:right;white-space:nowrap"';
      var foot = '<tr><td style="' + yel + 'padding:6px 10px;border:1px solid #cfd8c8;text-align:center;white-space:nowrap">口味小計</td>' +
        cols.map(function (cp) { return cell(colTot[cp.id] || 0, ocolTot[cp.id] || 0, yel, yb); }).join('') +
        cell(grand, ogrand, yel, yb) + '<td style="border:1px solid #cfd8c8"></td>' +
        cols.map(function (cp) { return '<td data-afoot="' + esc(cp.id) + '" ' + yb + '>' + X.fmt(colA[cp.id] || 0) + '</td>'; }).join('') + '<td data-agrand="1" ' + yb + '>' + X.fmt(grandA) + '</td><td colspan="2" style="border:1px solid #cfd8c8"></td></tr>';
      // 合併出貨列（直接放在表格最下面）：勾選上面的到貨日，這一列就即時顯示加總；選好合併後的預計到貨日，按「建立合併叫貨」
      var mtd = 'style="background:#fff3cf;padding:6px 10px;border:1px solid #cfd8c8;text-align:right;white-space:nowrap;font-weight:700"';
      var mergeRow = '<tr data-mrow="' + key + '"><td style="background:#fff3cf;padding:6px 10px;border:1px solid #cfd8c8;text-align:center;white-space:nowrap;font-weight:700">合併出貨<div class="small" style="font-weight:400" data-mcount>勾選上面的到貨日</div></td>' +
        cols.map(function (cp, j) { return '<td data-mest="' + j + '" ' + mtd + '>—</td>'; }).join('') + '<td data-msub ' + mtd + '>—</td><td style="background:#fff3cf;border:1px solid #cfd8c8"></td>' +
        cols.map(function (cp, j) { return '<td data-mact="' + j + '" ' + mtd + '>—</td>'; }).join('') + '<td data-masub ' + mtd + '>—</td>' +
        '<td colspan="2" style="background:#fff3cf;padding:4px 8px;border:1px solid #cfd8c8"><button type="button" class="btn primary" data-act="merge-make" data-v="' + key + '" disabled style="min-height:30px;padding:2px 10px">合併成一列</button> <span class="small">（只合併顯示，不影響叫貨）</span></td></tr>';
      var view = []; // 匯出用：照畫面的順序，合併的列併成一列
      rows.forEach(function (st0) { var g = groupOf[st0]; if (g) { if (g[0] === st0 && mergedExp[st0]) view.push(mergedExp[st0]); } else { var xr = xrows.find(function (r) { return r.start === st0; }); if (xr) view.push(xr); } });
      var partsByItem = {};
      [P, O].forEach(function (PP) { Object.keys(PP.rows).forEach(function (s0) { ((PP.rows[s0] && PP.rows[s0].items) || []).forEach(function (it) { var k0 = kp + (it.single ? 's:' : 'g:') + it.name; if (!partsByItem[k0] && it.parts) partsByItem[k0] = it.parts; }); }); });
      xpExp[key] = { partsByItem: partsByItem, mergedWeeks: Object.keys(mergedExp), view: view, title: title, cols: cols.map(function (cp) { return cp.name || label(cp); }), ids: cols.map(function (cp) { return cp.id; }), rows: xrows };
      return '<p style="margin:14px 0 6px"><b>' + title + '</b> <button type="button" class="btn gray" data-act="xp-export" data-v="' + key + '" style="min-height:28px;padding:1px 10px;font-size:13px;margin-left:8px">匯出 Excel</button>' + (key === 'egg' ? ' <button type="button" class="btn gray" data-act="xp-decomp" title="把實際量備註裡已經填的禮盒、單支實際量，全部依內容物回算到各口味的實際下定量" style="min-height:28px;padding:1px 10px;font-size:13px;margin-left:8px">依實際量備註回算全部</button>' : '') + '</p><div class="tablewrap" style="overflow-x:auto"><table class="xp-pivot" style="border-collapse:collapse;min-width:100%;font-size:inherit;table-layout:fixed">' + xpColgroup(cols.length) + '<thead><tr><th ' + thS + ' rowspan="2">到貨日</th><th ' + thS + ' colspan="' + (cols.length + 1) + '">預估量</th><th ' + thS + ' rowspan="2">預估量備註</th><th ' + thS + ' colspan="' + (cols.length + 1) + '">實際下定量</th><th ' + thS + ' rowspan="2">販售區間</th><th ' + thS + ' rowspan="2">實際量備註</th></tr>' +
        '<tr>' + cols.map(function (cp) { return '<th ' + thS + '>' + esc(cp.name || label(cp)) + '</th>'; }).join('') + '<th ' + thS + '>每周小計</th>' +
        cols.map(function (cp) { return '<th ' + thS + '>' + esc(cp.name || label(cp)) + '</th>'; }).join('') + '<th ' + thS + '>小計</th></tr></thead><tbody>' + body + foot + mergeRow + '</tbody></table></div>';
    };
    var basisChips = '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 4px"><span class="small" style="min-width:64px;font-weight:700">顯示數量</span>' +
      chip('basis', 'target', '目標叫貨（費雪 ' + fee + '%、蛋捲 ' + egg + '%）', st.basis === 'target') + chip('basis', 'u100', '100%', st.basis === 'u100') + '<label style="display:inline-flex;gap:4px;align-items:center;padding:2px 8px;border-radius:8px;border:1px solid ' + (st.basis === 'custom' ? 'var(--cd-green,#0F3F25)' : 'var(--line-strong,#cfd8c8)') + ';background:' + (st.basis === 'custom' ? 'var(--cd-green,#0F3F25);color:#fff' : 'transparent') + '"><span style="font-size:15px">自訂</span><input id="xpPct" type="number" min="1" max="300" step="1" inputmode="numeric" value="' + esc(st.pct) + '" aria-label="自訂顯示數量百分比" title="輸入百分比，按 Enter 或離開格子就套用" style="width:60px;text-align:right;padding:2px 4px;border:1px solid #cfd8c8;border-radius:6px;font:inherit;color:#222"><span style="font-size:15px">%</span></label>' + '<label style="display:inline-flex;gap:6px;align-items:center;margin-left:12px"><span class="small" style="font-weight:700">Excel 匯出內容</span><select id="xpExpWhat" aria-label="Excel 匯出內容" style="padding:4px 6px;border:1px solid var(--line-strong);border-radius:8px;font:inherit"><option value="both"' + (st.xpWhat === 'both' ? ' selected' : '') + '>預估量＋實際量</option><option value="est"' + (st.xpWhat === 'est' ? ' selected' : '') + '>只要預估量</option><option value="act"' + (st.xpWhat === 'act' ? ' selected' : '') + '>只要實際量</option></select></label>' +
      '<button type="button" class="btn gray" data-act="xp-export" data-v="all" style="min-height:30px;padding:3px 11px;font-size:15px;margin-left:8px">匯出 Excel（費雪＋蛋捲＋叫貨紀錄）</button></div>';
    basisChips += mergeBarHtml();
    xpExp = {};
    var pivots = pivotHtml('fee', '費雪（單位：條）') + pivotHtml('egg', '蛋捲（單位：條）');
    // 每個品項、每一週、每個單位（東橋、A11、京站、官網、通路、公關贈、執行長）的預估量，含禮盒換算成單條：收在下面，裡面有自己的篩選
    var drows = [], detailDiff = false;
    c.rows.forEach(function (r) {
      var code = String(r.p.code || r.p.id), fr = fo0 && fo0.rows && fo0.rows[code];
      if (!fr) return;
      var ps = c.cv.parts(r.p) || [];
      for (var n = 0; n < 8; n++) {
        var start = fr.dates && fr.dates[n];
        if (!start) continue;
        if (c.weekFiltering && c.sel.indexOf(start) < 0) continue;
        var g = { start: start, end: (fr.ends && fr.ends[n]) || '' };
        sdepts.forEach(function (k) {
          var cur = deptEst(code, n, k, false), org = deptEst(code, n, k, true);
          if (!(cur > 0) && !(org > 0)) return;
          if (cur !== org) detailDiff = true;
          drows.push({ r: r, g: g, dept: k, est: cur, orig: org, changed: cur !== org, arr: arrivalOf(start), units: cur * r.per, ounits: org * r.per,
            conv: (r.single || r.noComp) ? [] : ps.map(function (pt) { return { p: pt.single, n: cur * pt.qty }; }) });
        });
      }
    });
    // 直送門市：京站、A11 由代工廠直接出貨到門市（不進我們的倉庫）。取業績預估裡這兩個單位的預估量（100%、不打折），照上面的預估期間／到貨日／品項篩選
    var dmap = {}, dkeys = [];
    drows.forEach(function (w) {
      if (w.dept !== 'jingzhan' && w.dept !== 'a11') return;
      var k = w.arr + '|' + w.r.id, o = dmap[k];
      if (!o) { o = dmap[k] = { arr: w.arr, g: w.g, r: w.r, parts: (w.r.single || w.r.noComp) ? [] : (c.cv.parts(w.r.p) || []), jz: [0, 0], a11: [0, 0] }; dkeys.push(k); }
      var t = w.dept === 'jingzhan' ? o.jz : o.a11;
      t[0] += w.est; t[1] += w.orig;
    });
    var dlist = dkeys.map(function (k) { return dmap[k]; }).filter(function (o) { return o.r.egg; }).sort(function (a, b) { // 直送台北（京站、A11）只看蛋捲，費雪不列
      return String(a.arr).localeCompare(String(b.arr)) || ((a.r.single ? 1 : 0) - (b.r.single ? 1 : 0)) || String(a.r.p.code || '').localeCompare(String(b.r.p.code || ''), 'zh-TW', { numeric: true });
    });
    // 蛋捲交貨表若有把幾個到貨日「合併成一列」（只合併顯示），這裡也照同樣的合併：併成一組、同品項數量加總、到貨日用合併後那一天
    var wkGroup = {};
    (st.merged.egg || []).forEach(function (g0) {
      var g = (g0 || []).slice().sort();
      if (g.length < 2 || !g.some(function (x) { return dlist.some(function (o) { return o.g.start === x; }); })) return; // 這組裡至少有一個到貨日有京站、A11 的量才併
      g.forEach(function (x) { wkGroup[x] = g; }); // 沒有京站、A11 量的到貨日（例如 12/16）也列進「合併：」，才看得出是哪幾天併在一起
    });
    var endOf = function (x) { var w = all.weekList.find(function (y) { return y.start === x; }); return w ? w.end : ''; };
    var dgroups = [], dgi = {}, dflat = [];
    dlist.forEach(function (o) {
      var mg = wkGroup[o.g.start], gk = mg ? 'm|' + mg[0] : 'w|' + o.g.start, gr = dgi[gk];
      if (!gr) { gr = dgi[gk] = { merged: !!mg, g0: mg ? mg[0] : o.g.start, starts: mg ? mg.slice() : [o.g.start], ends: {}, map: {}, items: [] }; dgroups.push(gr); }
      gr.ends[o.g.start] = o.g.end;
      var it = gr.map[o.r.id];
      if (!it) { it = gr.map[o.r.id] = { r: o.r, parts: o.parts, jz: [0, 0], a11: [0, 0] }; gr.items.push(it); }
      it.jz[0] += o.jz[0]; it.jz[1] += o.jz[1]; it.a11[0] += o.a11[0]; it.a11[1] += o.a11[1];
    });
    dgroups.forEach(function (gr) {
      var eff = gr.merged ? (noteOf('mdegg', gr.g0) || arrivalOf(gr.g0)) : arrivalOf(gr.g0);
      gr.date = eff;
      gr.title = dayText(eff) + (gr.merged ? '（合併：' + gr.starts.map(function (x) { return dayText(arrivalOf(x)); }).join('＋') + '）' : '');
      gr.range = gr.starts.map(function (x) { var e = gr.ends[x] || endOf(x); return md(x) + (e ? '～' + md(e) : ''); }).join('＋');
      gr.items.sort(function (a, b) { return ((a.r.single ? 1 : 0) - (b.r.single ? 1 : 0)) || String(a.r.p.code || '').localeCompare(String(b.r.p.code || ''), 'zh-TW', { numeric: true }); });
      gr.items.forEach(function (it) { dflat.push(it); });
    });
    dgroups.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    directExp = dflat; directGroups = dgroups;
    var directHtml = (function () {
      var note = '<p class="small" style="margin:8px 0 0">京站、A11 由代工廠<b>直接寄到門市</b>，這裡列出要直送的量：取「業績預估」裡<b>京站、A11</b> 兩個單位的預估量（100%，不打折），<b>只列蛋捲</b>（費雪不經代工廠直送，不列），到貨日與販售區間的算法同上面的交貨表，並照上面的篩選（預估期間、到貨日、品項）。單位：禮盒＝盒、單條＝條。<b style="color:#c00000">紅字</b>＝鎖定日期後業績異動改過的量（下面小字是原本的量）。這張只是列出數量，<b>不會從上面「採購交貨」的預估量扣掉</b>。版面和「匯出 Excel」一樣。<b>上面蛋捲交貨表有「合併成一列」的到貨日，這裡也併成一組</b>（數量加總，到貨日用合併後那一天，括號裡寫併了哪幾天）。</p>';
      var btn = dlist.length ? '<button type="button" class="btn gray" data-act="direct-export" style="min-height:34px">匯出 Excel（給代工廠）</button>' : '';
      if (!dlist.length) return X.ui.card('直送門市（代工廠直接出貨到京站、A11）', X.ui.empty('符合篩選的預估區間，京站、A11 沒有蛋捲的預估量。') + note, btn);
      var dcell = function (v) { return v[0] === v[1] ? (v[0] ? X.fmt(v[0]) : '') : '<b style="color:#c00000">' + X.fmt(v[0]) + '</b><div class="small" style="color:#c00000;white-space:nowrap">原 ' + X.fmt(v[1]) + '</div>'; };
      var body = '', boxT = [], oneT = [];
      dgroups.forEach(function (gr) {
        body += '<tr class="grp"><td colspan="7">' + esc(gr.title) + '　販售區間 ' + esc(gr.range) + '</td></tr>';
        ['box', 'one'].forEach(function (kind) {
          var list = gr.items.filter(function (o) { return (kind === 'one') === !!o.r.single; });
          if (!list.length) return;
          var jz = 0, aa = 0;
          list.forEach(function (o) {
            var tot = o.jz[0] + o.a11[0];
            jz += o.jz[0]; aa += o.a11[0];
            body += '<tr><td>' + esc(o.r.p.code || '') + '</td><td>' + esc(o.r.p.name || '') + '</td><td class="c">' + (o.r.single ? '條' : '盒') + '</td>' +
              '<td class="n">' + dcell(o.jz) + '</td><td class="n">' + dcell(o.a11) + '</td><td class="n t"><b>' + X.fmt(tot) + '</b></td>' +
              '<td class="cv">' + ((o.r.single || !o.parts.length) ? '' : o.parts.map(function (pt) { return esc(pt.single.name || label(pt.single)) + ' <b>' + X.fmt(tot * pt.qty) + '</b> 條'; }).join('<br>')) + '</td></tr>';
          });
          body += '<tr class="sub"><td colspan="3">小計（' + (kind === 'one' ? '條' : '盒') + '）</td><td class="n">' + X.fmt(jz) + '</td><td class="n">' + X.fmt(aa) + '</td><td class="n">' + X.fmt(jz + aa) + '</td><td></td></tr>';
          (kind === 'one' ? oneT : boxT).push({ jz: jz, a: aa });
        });
      });
      var sum = function (arr) { return arr.reduce(function (t, x) { return { jz: t.jz + x.jz, a: t.a + x.a }; }, { jz: 0, a: 0 }); };
      [['總計（盒）', boxT], ['總計（單條，單賣）', oneT]].forEach(function (x) {
        if (!x[1].length) return;
        var t = sum(x[1]);
        body += '<tr class="all"><td colspan="3">' + x[0] + '</td><td class="n">' + X.fmt(t.jz) + '</td><td class="n">' + X.fmt(t.a) + '</td><td class="n">' + X.fmt(t.jz + t.a) + '</td><td></td></tr>';
      });
      var t1 = '<div class="tablewrap" style="overflow-x:auto"><table class="dsheet"><thead><tr><th>品號</th><th>品名</th><th>單位</th><th class="jz">京站</th><th class="a11">A11</th><th class="tt">合計</th><th>換算單條（京站＋A11）</th></tr></thead><tbody>' + body + '</tbody></table></div>';
      // 單條換算合計：禮盒依內容物換成條數＋單賣單條，全部到貨日加總
      var sg = {};
      dlist.forEach(function (o) {
        var add = function (p, j, a2) { var k = String(p.id), e = sg[k] || (sg[k] = { p: p, jz: 0, a: 0 }); e.jz += j; e.a += a2; };
        if (o.r.single) add(o.r.p, o.jz[0], o.a11[0]); else o.parts.forEach(function (pt) { add(pt.single, o.jz[0] * pt.qty, o.a11[0] * pt.qty); });
      });
      var sl = Object.keys(sg).map(function (k) { return sg[k]; }).sort(function (a, b) { return ((X.isEggGift(a.p) ? 1 : 0) - (X.isEggGift(b.p) ? 1 : 0)) || String(a.p.code || '').localeCompare(String(b.p.code || ''), 'zh-TW', { numeric: true }); });
      var t2 = '<p style="margin:16px 0 6px"><b>單條換算合計</b> <span class="small">（京站＋A11，全部到貨日；禮盒依內容物換成條數，加上單賣單條）</span></p><div class="tablewrap" style="overflow-x:auto"><table class="dsheet" style="max-width:520px"><thead><tr><th>單條</th><th>品號</th><th class="jz">京站</th><th class="a11">A11</th><th class="tt">合計</th></tr></thead><tbody>' +
        sl.map(function (e) { var j = Math.round(e.jz * 100) / 100, a2 = Math.round(e.a * 100) / 100; return '<tr><td class="' + (X.isEggGift(e.p) ? 'egg' : 'fee') + '">' + esc(e.p.name || '') + '</td><td>' + esc(e.p.code || '') + '</td><td class="n">' + (j ? X.fmt(j) : '') + '</td><td class="n">' + (a2 ? X.fmt(a2) : '') + '</td><td class="n t"><b>' + X.fmt(j + a2) + '</b></td></tr>'; }).join('') + '</tbody></table></div>';
      return X.ui.card('直送門市（代工廠直接出貨到京站、A11：蛋捲）', t1 + t2 + note, btn);
    })();
    drows = drows.filter(function (w) { return (!st.dWeek || w.g.start === st.dWeek) && (!st.dItem || String(w.r.id) === String(st.dItem)) && (!st.dDept || w.dept === st.dDept); });
    drows.sort(function (a, b) { return String(a.arr).localeCompare(String(b.arr)) || ((a.r.single ? 1 : 0) - (b.r.single ? 1 : 0)) || String(a.r.p.code || '').localeCompare(String(b.r.p.code || ''), 'zh-TW', { numeric: true }) || (sdepts.indexOf(a.dept) - sdepts.indexOf(b.dept)); });
    var dcols = [
      { label: '到貨日期', render: function (w) { return '<b>' + esc(dayText(w.arr)) + '</b>'; } },
      { label: '預估區間', render: function (w) { return esc(md(w.g.start) + (w.g.end ? '～' + md(w.g.end) : '')); } },
      { label: '品項', render: function (w) { return '<span style="display:inline-block;min-width:150px;white-space:normal"><b>' + esc(label(w.r.p)) + '</b> <span class="small">' + (w.r.single ? '單條' : (w.r.egg ? '蛋捲' : '費雪')) + '</span></span>'; } },
      { label: '單位', render: function (w) { return '<b>' + esc(deptName(w.dept)) + '</b>'; } },
      { label: '預估量', num: true, render: function (w) { var u = w.r.single ? ' 條' : ' 盒'; return w.changed ? '<b style="color:#c00000">' + X.fmt(w.est) + u + '</b><div class="small" style="color:#c00000;white-space:nowrap">原本 ' + X.fmt(w.orig) + ' → 預計改 ' + X.fmt(w.est) + '</div>' : X.fmt(w.est) + u; } },
      { label: '換算條數（預估 × 每盒條數）', num: true, render: function (w) { if (w.r.noComp) return '<span class="small">沒設單條內容物</span>'; return w.changed ? '<b style="color:#c00000">' + X.fmt(w.units) + ' 條</b><div class="small" style="color:#c00000;white-space:nowrap">原本 ' + X.fmt(w.ounits) + ' 條</div>' : X.fmt(w.units) + ' 條'; } },
      { label: '轉換單條', render: function (w) { return convText({ single: w.r.single, noComp: w.r.noComp, conv: w.conv }); } }
    ];
    var dsel = 'style="padding:6px;border:1px solid var(--line-strong);border-radius:8px;font:inherit;max-width:300px"', dlbl = 'class="small" style="font-weight:700"';
    var dfilter = '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:10px 0">' +
      '<label style="display:inline-flex;gap:6px;align-items:center"><span ' + dlbl + '>預估期間</span><select id="xpdWeek" ' + dsel + '><option value="">全部期間</option>' +
      all.weekList.map(function (g) { return '<option value="' + esc(g.start) + '"' + (g.start === st.dWeek ? ' selected' : '') + '>' + esc(md(g.start) + '～' + md(g.end)) + '</option>'; }).join('') + '</select></label>' +
      '<label style="display:inline-flex;gap:6px;align-items:center"><span ' + dlbl + '>到貨日</span><select id="xpdArr" ' + dsel + '><option value="">全部到貨日</option>' +
      all.weekList.map(function (g) { return '<option value="' + esc(g.start) + '"' + (g.start === st.dWeek ? ' selected' : '') + '>' + esc(md(arrivalOf(g.start)) + '（三）') + '</option>'; }).join('') + '</select></label>' +
      '<label style="display:inline-flex;gap:6px;align-items:center"><span ' + dlbl + '>品項</span><select id="xpdItem" ' + dsel + '><option value="">全部品項</option>' +
      all.rows.map(function (r) { return '<option value="' + esc(r.id) + '"' + (String(r.id) === String(st.dItem) ? ' selected' : '') + '>' + esc((r.single ? '單條｜' : '禮盒｜') + label(r.p)) + '</option>'; }).join('') + '</select></label>' +
      '<label style="display:inline-flex;gap:6px;align-items:center"><span ' + dlbl + '>單位</span><select id="xpdDept" ' + dsel + '><option value="">全部單位</option>' +
      sdepts.map(function (k) { return '<option value="' + esc(k) + '"' + (k === st.dDept ? ' selected' : '') + '>' + esc(deptName(k)) + '</option>'; }).join('') + '</select></label>' +
      (st.dWeek || st.dItem || st.dDept ? '<button type="button" class="btn gray" data-act="detail-clear" style="min-height:34px">清除篩選</button>' : '') + '</div>';
    var detail = '<details data-xp-detail="1"' + (st.dOpen ? ' open' : '') + ' style="margin:16px 0 0"><summary style="cursor:pointer;font-weight:700;padding:4px 0">看每個品項、每一週、每個單位的預估量（含禮盒轉換成單條）</summary>' + dfilter +
      X.ui.table(dcols, drows, { empty: '沒有符合的預估量。' }) +
      '<p class="small" style="margin:8px 0 0">每一列是「這個品項、這一週、這個單位」的預估量（業績預估頁填的數字），可以用上面的選單篩選（這裡的篩選只影響這張明細）。<b>不同品項、不同單位不加總。</b>目標叫貨（費雪 ' + fee + '%、蛋捲 ' + egg + '%）要整個品項這一週合起來才進位，不能按單位拆，所以看上面的交貨表。</p></details>';
    var redLegend = (pivDiff || detailDiff) ? X.ui.banner('warn', '<b style="color:#c00000">紅字</b>＝這裡連動的「業績預估」量有改過（鎖定日期之後的業績異動）。<b>大的紅字是現在（預計要交）的量，下面小字「原」是改之前的量。</b>') : '';
    poSug = {}; // 用「全部、不篩選」的交貨表算：有填實際下定量就用實際的，沒填用預估量（目前選的數量基準）
    try {
      var allPiv = buildPiv(false, all).piv;
      ['fee', 'egg'].forEach(function (g0) {
        var P0 = allPiv[g0];
        Object.keys(P0.rows).forEach(function (start0) {
          var arr0 = arrivalOf(start0);
          Object.keys(P0.rows[start0].v).forEach(function (sid0) {
            var k0 = g0 + '|' + start0 + '|' + sid0, has0 = k0 in actualMap, e0 = P0.rows[start0].v[sid0];
            poSug[arr0 + '|' + sid0] = { qty: has0 ? actualMap[k0] : e0, est: e0, actual: has0 };
          });
        });
      });
    } catch (e0) { console.warn('叫貨帶入量計算失敗', e0); }
    html += X.ui.card('採購交貨（叫貨、到貨日、口味，單位：條）', poCard() + filterHtml + filterBanner + redLegend + basisChips +
      (pivots || X.ui.empty(filtered || st.item ? '符合篩選的預估區間沒有預估量。' : '「業績預估」頁還沒有填預估量。')) +
      '<p class="small" style="margin:10px 0 0">每一列是一個到貨日（＝預估區間起往前推一週的星期三，例如 1/4～1/11 → 12/30），「販售區間」是這批貨對應的預估區間。每個口味的預估量＝禮盒依單條內容物換算成條，加上單賣的單條；右邊「實際下定量」是採購實際下訂的條數，直接填（格子裡的淺灰字是預估量，方便照著填；留空＝還沒填），每周小計、最下面的小計會自動加總）；最下面「口味小計」是整個檔期這個口味的合計，「每周小計」是那一週所有口味加起來。<b>顯示數量</b>預設 <b>100%</b>（照預估量），採購可以改選「目標叫貨」，或在「自訂」格子輸入想要的 %（例如 90，進位到整盒）。備註分兩欄：<b>預估量備註</b>（接在預估量後面；自動列出每個禮盒、單支的預估量和總盒數）和<b>實際量備註</b>（在販售區間後面；每個禮盒、單支可以填實際盒數／條數，自動加總，<b>並依每盒內容物回算成各口味的「實際下定量」</b>；也可以另外打字，例如已交貨），填完離開格子就會儲存，大家看到的一樣。上面的篩選（預估期間、到貨日、品項）會一起篩這張表。<b>蛋捲那張的預估量備註會自動填入這一批的禮盒盒數和單支條數</b>（費雪沒有）。<span style="color:var(--muted)">（程式版本 v195）</span>匯出 Excel 前可以用「Excel 匯出內容」選<b>只要預估量、只要實際量，或兩個都要</b>（每張表的「匯出 Excel」也照這個選擇）。</p>' + detail);
    html += directHtml;


    // 業績異動（業績預估頁鎖定日期之後的預估量異動；db.forecastChanges，只讀）：採購看這張就知道預估改了多少、要多叫或少叫幾條
    var prodByCode = {};
    X.products().forEach(function (p) { var k = p ? norm(p.code) : ''; if (k && !prodByCode[k]) prodByCode[k] = p; });
    var fcs = X.get('forecastChanges').filter(function (e) { return e && e.kind === 'change' && (!e.seasonId || e.seasonId === seasonId()); }).sort(function (a, b) { return X.num(b.at) - X.num(a.at); });
    var fcProd = function (e) { return prodByCode[norm(e.code)] || null; };
    var fcUnit = function (e) { var p = fcProd(e); return p && isSingle(p) ? '條' : '盒'; };
    var fcols = [
      { label: '時間', render: function (e) { return esc(tm(e.at)); } },
      { label: '品項', render: function (e) { var p = fcProd(e); return esc(p ? label(p) : ((e.code ? e.code + ' ' : '') + (e.name || ''))); } },
      { label: '預估區間', render: function (e) { return esc('第 ' + e.week + ' 週 ' + (e.range || '')); } },
      { label: '到貨日期', render: function (e) { var fo = X.db() && X.db().salesForecastV5, r = fo && fo.rows && fo.rows[e.code], st = e.start || (r && r.dates && r.dates[X.num(e.week) - 1]), a = arrivalOf(st); return a ? esc(md(a)) + ' <span class="small">（三）</span>' : '<span class="small">—</span>'; } },
      { label: '部門', render: function (e) { return esc(typeof SF_LABELS !== 'undefined' && SF_LABELS[e.loc] ? SF_LABELS[e.loc] : (e.loc || '')); } },
      { label: '異動前（盒數）', num: true, render: function (e) { return X.fmt(e.fromQty) + ' <span class="small">' + fcUnit(e) + '</span>'; } },
      { label: '異動後（盒數）', num: true, render: function (e) { return '<b>' + X.fmt(e.toQty) + '</b> <span class="small">' + fcUnit(e) + '</span>'; } },
      { label: '差異', num: true, render: function (e) { var d = X.num(e.toQty) - X.num(e.fromQty); return '<b style="color:var(--' + (d < 0 ? 'bad' : 'warn') + ')">' + signed(d) + '</b> <span class="small">' + fcUnit(e) + '</span>'; } },
      { label: '轉單條數量（異動前 → 異動後，差異）', render: function (e) {
        var p = fcProd(e);
        if (!p) return '<span class="small">找不到這個品項</span>';
        if (isSingle(p)) return '<span class="small">單條本身，數量就是左邊的條數</span>';
        var ps = c.cv.parts(p);
        if (!ps) return X.ui.tag('沒設單條內容物', 'warn');
        return ps.map(function (pt) { var a = X.num(e.fromQty) * pt.qty, b = X.num(e.toQty) * pt.qty; return esc(pt.single.name) + ' ' + X.fmt(a, 1) + ' → <b>' + X.fmt(b, 1) + '</b> 條（<b>' + signed(b - a) + '</b>）'; }).join('<br>');
      } },
      { label: '原因', render: function (e) { return '<span class="small">' + esc(e.reason || '') + '</span>'; } },
      { label: '修改人', render: function (e) { return esc(e.by || ''); } }
    ];
    html += X.ui.card('業績異動（預估量改了多少，轉成要叫的單條數）', X.ui.table(fcols, fcs.slice(0, 100), { empty: '還沒有業績異動。業績預估頁到了鎖定日期之後，每次修改預估量都會列在這裡。' }) +
      '<p class="small" style="margin:10px 0 0">資料來自「業績預估」頁的業績異動（鎖定日期之後改預估量）。<b>盒數</b>是禮盒的預估盒數（單條單賣的品項是條）；<b>轉單條數量</b>＝盒數 × 每盒單條數（100%，沒乘進貨比例）。實際要交多少看上面採購交貨表（費雪 ' + fee + '%、蛋捲 ' + egg + '%）。轉單條用的是目前「禮盒資料」的單條內容物。' + (fcs.length > 100 ? '只列最新 100 筆。' : '') + '</p>');

    // 叫貨量異動歷程
    var names = {}, logPids = [];
    logsAll.forEach(function (e) { var k = String(e.productId); if (!names[k]) { names[k] = true; logPids.push(k); } });
    if (st.logPid && !names[st.logPid]) st.logPid = '';
    var logs = st.logPid ? logsAll.filter(function (e) { return String(e.productId) === st.logPid; }) : logsAll;
    var addQ = 0, cutQ = 0;
    logs.forEach(function (e) { if (e.kind === 'create') return; var d = X.num(e.toQty) - X.num(e.fromQty); if (d > 0) addQ += d; else cutQ += -d; });
    var lcols = [
      { label: '時間', render: function (e) { return esc(tm(e.at)); } },
      { label: '品項', render: function (e) { return esc(label(c.cv.byId[String(e.productId)])); } },
      { label: '到貨日期', render: function (e) { var r = all.rows.find(function (x) { return String(x.id) === String(e.productId); }); return r && r.ranges && r.ranges.length ? r.ranges.map(function (g) { return esc(md(arrivalOf(g.start))); }).join('<br>') : '<span class="small">—</span>'; } },
      { label: '類型', render: function (e) { return kindTag(e.kind); } },
      { label: '修改前（條）', num: true, render: function (e) { return X.fmt(e.fromQty); } },
      { label: '修改後（條）', num: true, render: function (e) { return '<b>' + X.fmt(e.toQty) + '</b>'; } },
      { label: '差異', num: true, render: function (e) { var d = X.num(e.toQty) - X.num(e.fromQty); return '<b style="color:var(--' + (d < 0 ? 'bad' : 'warn') + ')">' + signed(d) + '</b>'; } },
      { label: '原因／備註', render: function (e) { return '<span class="small">' + esc(e.reason || '') + '</span>'; } },
      { label: '修改人', render: function (e) { return esc(e.by || ''); } }
    ];
    var logSel = '<label class="small" style="display:inline-flex;gap:6px;align-items:center">只看 <select id="xpLogItem" style="min-height:32px"><option value="">全部品項</option>' +
      logPids.map(function (k) { return '<option value="' + esc(k) + '"' + (k === st.logPid ? ' selected' : '') + '>' + esc(label(c.cv.byId[k])) + '</option>'; }).join('') + '</select></label>';
    html += X.ui.card('叫貨量異動歷程', X.ui.table(lcols, logs.slice(0, 100), { empty: '沒有異動紀錄。' }) +
      '<p class="small" style="margin:10px 0 0">' + (logs.length ? '共 ' + logs.length + ' 筆' + (logs.length > 100 ? '（只列最新 100 筆）' : '') + '；加量合計 <b>' + X.fmt(addQ) + '</b> 條、減量合計 <b>' + X.fmt(cutQ) + '</b> 條（不含整批叫貨的起始量）。' : '') + '歷程只增不改，修改人與時間用當下登入的帳號。</p>', logPids.length ? logSel : '');

    // 廠商資料表
    var byId = c.cv.byId;
    var sup = suppliers().slice().sort(function (a, b) { return (a.active === false) - (b.active === false) || String(a.name || '').localeCompare(String(b.name || ''), 'zh-TW'); });
    var vcols = [
      { label: '廠商', render: function (s) { return '<b>' + esc(s.name) + '</b>' + (s.active === false ? ' ' + X.ui.tag('停用', 'muted') : ''); } },
      { label: '聯絡人', render: function (s) { return esc(s.contact || ''); } },
      { label: '電話', render: function (s) { return esc(s.phone || ''); } },
      { label: '預設交期', num: true, render: function (s) { return s.leadDays > 0 ? s.leadDays + ' 天' : '—'; } },
      { label: '供應品項', render: function (s) { var l = (s.productIds || s.singleIds || []).map(function (id) { return label(byId[String(id)]); }); return l.length ? '<span class="small">' + esc(l.join('、')) + '</span>' : '<span class="small">未指定</span>'; } },
      { label: '備註', render: function (s) { return '<span class="small">' + esc(s.note || '') + '</span>'; } },
      { label: '', render: function (s) { return '<div class="x-row-actions">' + rowBtn('sedit', s.id, '編輯') + rowBtn('sdel', s.id, '刪除', 'red') + '</div>'; } }
    ];
    html += X.ui.card('廠商資料表', X.ui.table(vcols, sup, { empty: '還沒有廠商資料。按「新增廠商」建立。' }) +
      '<p class="small" style="margin:10px 0 0">「供應品項」勾了，代表這個廠商供應這些禮盒、單條；停用的廠商不會再被帶入，舊紀錄還是看得到名稱。</p>',
      '<button type="button" class="btn primary" data-act="snew" style="min-height:34px">新增廠商</button>');

    el.innerHTML = html;
    try { updateMergeRows(el); } catch (e2) { console.warn(e2); }
    var dtl = el.querySelector('details[data-xp-detail]');
    if (dtl) dtl.addEventListener('toggle', function () { st.dOpen = dtl.open; });
    el.oninput = function (e) {
      if (e.target && e.target.id === 'xpPoQty') e.target.dataset.auto = '';
      else if (e.target && e.target.dataset && (e.target.dataset.iact || e.target.dataset.miact)) el.onchange(e); // 品項實際量：打字當下就回算到口味
    };
    el.onchange = function (e) {
      var id = e.target && e.target.id;
      if (id === 'xpPoItem' || id === 'xpPoEta') { poSync(el, id); return; }
      if (id === 'xpPct') { var pv = Math.round(Number(e.target.value)); if (!(pv >= 1)) { X.toast('請輸入 1～300 的百分比'); e.target.value = st.pct; return; } st.pct = Math.min(300, pv); st.basis = 'custom'; render(el); return; }
      if (id === 'xpExpWhat') { st.xpWhat = e.target.value === 'est' || e.target.value === 'act' ? e.target.value : 'both'; return; }
      if (id === 'xpLogItem') { st.logPid = e.target.value; render(el); }
      else if (id === 'xpItem') { st.item = e.target.value; render(el); }
      else if (id === 'xpdWeek' || id === 'xpdArr') { st.dWeek = e.target.value; render(el); }
      else if (id === 'xpdItem') { st.dItem = e.target.value; render(el); }
      else if (id === 'xpdDept') { st.dDept = e.target.value; render(el); }
      else if (id === 'xpWeek' || id === 'xpArr') { st.week = e.target.value; render(el); }
      else if (e.target && e.target.dataset && e.target.dataset.merge) {
        st.mergeSel[e.target.dataset.merge] = !!e.target.checked;
        updateMergeRows(el);
      }
      else if (e.target && e.target.dataset && e.target.dataset.mdate) { e.target.dataset.user = '1'; }
      else if (e.target && e.target.dataset && (e.target.dataset.mact || e.target.dataset.miact)) {
        var dm = e.target.dataset, isItem = !!dm.miact, gname = isItem ? 'mitem' : 'mact', rawM = String(e.target.value || '').trim(), arrM = X.ensure('deliveryActuals'), sidM = seasonId();
        var recM = arrM.find(function (x) { return x && x.group === gname && x.week === dm.week && String(x.singleId) === String(dm.fid) && (x.seasonId || '') === sidM; });
        if (rawM === '') { if (recM) arrM.splice(arrM.indexOf(recM), 1); }
        else {
          if (!recM) { recM = { id: X.uid('da'), seasonId: sidM, group: gname, week: dm.week, singleId: String(dm.fid) }; arrM.push(recM); }
          recM.qty = Math.max(0, Number(rawM) || 0); recM.by = X.userName(); recM.at = Date.now(); if (!isItem) delete recM.auto;
        }
        if (!isItem) { e.target.parentElement.style.background = ''; e.target.parentElement.title = ''; }
        var trM = e.target.closest('tr'), effv = function (i) { return String(i.value).trim() !== '' ? (Number(i.value) || 0) : (Number(i.getAttribute('placeholder')) || 0); };
        var mk = String(dm.fid).split('|')[0];
        var drM = isItem ? decomposeActuals(mk, 'mitem', 'mact', dm.week, mk + '|') : false;
        if (drM === 'noparts' && e.type === 'change') X.toast(NOPARTS_MSG);
        if (drM === true) {
          var arrM2 = X.get('deliveryActuals'), sidM2 = seasonId();
          trM.querySelectorAll('input[data-mact]').forEach(function (i) { var r2 = arrM2.find(function (x) { return x && x.group === 'mact' && x.week === dm.week && String(x.singleId) === String(i.dataset.fid) && (x.seasonId || '') === sidM2; }); i.value = r2 ? r2.qty : ''; i.parentElement.style.background = r2 && r2.auto ? '#fff3cf' : ''; i.parentElement.title = r2 && r2.auto ? AUTO_TIP : ''; });
          if (e.type === 'change') X.toast('已把品項實際量回算到各口味的實際下定量（淡黃底）');
        }
        X.save({ silent: true });
        var sM = 0; trM.querySelectorAll('input[data-mact]').forEach(function (i) { sM += effv(i); });
        var sa = trM.querySelector('[data-masub]'); if (sa) sa.textContent = X.fmt(sM);
        var gM = 0; trM.querySelectorAll('input[data-miact]').forEach(function (i) { if (/^F?g:/.test(String(i.dataset.item))) gM += effv(i); });
        var gs = trM.querySelector('[data-misum]'); if (gs) gs.textContent = X.fmt(gM);
      }
      else if (e.target && e.target.dataset && e.target.dataset.iact) {
        var di = e.target.dataset, rawI = String(e.target.value || '').trim(), arrI = X.ensure('deliveryActuals'), sidI = seasonId();
        var recI = arrI.find(function (x) { return x && x.group === 'item' && x.week === di.week && String(x.singleId) === String(di.item) && (x.seasonId || '') === sidI; });
        if (rawI === '') { if (recI) arrI.splice(arrI.indexOf(recI), 1); }
        else {
          if (!recI) { recI = { id: X.uid('da'), seasonId: sidI, group: 'item', week: di.week, singleId: String(di.item) }; arrI.push(recI); }
          recI.qty = Math.max(0, Number(rawI) || 0); recI.by = X.userName(); recI.at = Date.now();
        }
        var xk = di.xk === 'fee' ? 'fee' : 'egg';
        var drI = decomposeActuals(xk, 'item', xk, di.week, '');
        if (drI === 'noparts' && e.type === 'change') X.toast(NOPARTS_MSG);
        if (drI === true) {
          var arrI2 = X.get('deliveryActuals'), trI = e.target.closest('tr'), tblI = e.target.closest('table');
          trI.querySelectorAll('input[data-dact="' + xk + '"]').forEach(function (i) { var r2 = arrI2.find(function (x) { return x && x.group === xk && x.week === di.week && String(x.singleId) === String(i.dataset.single) && (x.seasonId || '') === sidI; }); i.value = r2 ? r2.qty : ''; i.parentElement.style.background = r2 && r2.auto ? '#fff3cf' : ''; i.parentElement.title = r2 && r2.auto ? AUTO_TIP : ''; });
          X.save({ silent: true });
          try { if (syncActualOrders()) { var lw2 = el.querySelector('#xpPoList'); if (lw2) lw2.innerHTML = poListHtml(); } } catch (e3) { console.warn(e3); }
          var colT2 = {}, gA2 = 0;
          tblI.querySelectorAll('tbody tr').forEach(function (tr) {
            var sub2 = 0;
            tr.querySelectorAll('input[data-dact]').forEach(function (i) { var v = Number(i.value) || 0; sub2 += v; colT2[i.dataset.single] = (colT2[i.dataset.single] || 0) + v; });
            gA2 += sub2;
            var sc2 = tr.querySelector('[data-asub]'); if (sc2) sc2.textContent = X.fmt(sub2);
          });
          tblI.querySelectorAll('[data-afoot]').forEach(function (c0) { c0.textContent = X.fmt(colT2[c0.dataset.afoot] || 0); });
          var gc2 = tblI.querySelector('[data-agrand]'); if (gc2) gc2.textContent = X.fmt(gA2);
          if (e.type === 'change') X.toast('已把品項實際量回算到各口味的實際下定量（淡黃底）');
        }
        X.save({ silent: true });
        var sumI = 0; el.querySelectorAll('input[data-iact][data-week="' + di.week + '"]').forEach(function (i) { if (/^F?g:/.test(String(i.dataset.item))) sumI += Number(i.value) || 0; });
        var spI = el.querySelector('[data-isum="' + di.week + '"]'); if (spI) spI.textContent = X.fmt(sumI);
      }
      else if (e.target && e.target.dataset && e.target.dataset.poeta) {
        var pe = X.get('purchaseOrders').find(function (x) { return x && x.id === e.target.dataset.poeta; });
        if (pe && /^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) { pe.eta = e.target.value; pe.by = X.userName(); pe.at = Date.now(); X.save({ silent: true }); render(el); }
      }
      else if (e.target && e.target.dataset && e.target.dataset.dact) {
        var d = e.target.dataset, raw = String(e.target.value || '').trim(), arrA = X.ensure('deliveryActuals'), sidA = seasonId();
        var recA = arrA.find(function (x) { return x && x.group === d.dact && x.week === d.week && String(x.singleId) === String(d.single) && (x.seasonId || '') === sidA; });
        if (raw === '') { if (recA) arrA.splice(arrA.indexOf(recA), 1); }
        else {
          var nv = Math.max(0, Number(raw) || 0);
          if (!recA) { recA = { id: X.uid('da'), seasonId: sidA, group: d.dact, week: d.week, singleId: String(d.single) }; arrA.push(recA); }
          recA.qty = nv; recA.by = X.userName(); recA.at = Date.now(); delete recA.auto;
        }
        e.target.parentElement.style.background = ''; e.target.parentElement.title = '';
        X.save({ silent: true });
        try { if (syncActualOrders()) { var lw = el.querySelector('#xpPoList'); if (lw) lw.innerHTML = poListHtml(); } } catch (e1) { console.warn(e1); }
        var tbl = e.target.closest('table'), colT = {}, gA = 0;
        tbl.querySelectorAll('tbody tr').forEach(function (tr) {
          var sub = 0;
          tr.querySelectorAll('input[data-dact]').forEach(function (i) { var v = Number(i.value) || 0; sub += v; colT[i.dataset.single] = (colT[i.dataset.single] || 0) + v; });
          gA += sub;
          var sc = tr.querySelector('[data-asub]'); if (sc) sc.textContent = X.fmt(sub);
        });
        tbl.querySelectorAll('[data-afoot]').forEach(function (c0) { c0.textContent = X.fmt(colT[c0.dataset.afoot] || 0); });
        var gc = tbl.querySelector('[data-agrand]'); if (gc) gc.textContent = X.fmt(gA);
      }
      else if (e.target && e.target.dataset && e.target.dataset.dnote) {
        var group = e.target.dataset.dnote, wk = e.target.dataset.week, v = String(e.target.value || '').trim().slice(0, 100), arr = X.ensure('deliveryNotes'), sid = seasonId();
        var rec = arr.find(function (x) { return x && x.group === group && x.week === wk && (x.seasonId || '') === sid; });
        if (!rec) { if (!v) return; rec = { id: X.uid('dn'), seasonId: sid, group: group, week: wk }; arr.push(rec); }
        rec.note = v; rec.by = X.userName(); rec.at = Date.now();
        X.save({ silent: true });
      }
    };
    el.onclick = function (e) { onClick(e, el, c); };
  }

  // ---------- 叫貨量：整批叫貨與修改 ----------
  // 把這個品項的叫貨量改成 newQty（條），回傳寫進歷程的那筆；有舊的多筆紀錄時，增加加在整批那筆（沒有就加在最新一筆），減少先從整批那筆扣、再扣最新的
  function applyQty(pid, newQty, reason) {
    var actId = seasonId(), cv = convOf(), p = cv.byId[String(pid)], list = X.ensure('purchaseOrders');
    var recs = list.filter(function (o) { return o && recProduct(o) === String(pid) && (!o.seasonId || o.seasonId === actId) && X.num(o.qty) > 0; });
    recs.forEach(function (o) { o.qty = unitsOf(o, p, cv); o.unit = '條'; }); // 舊的盒紀錄先換成條，才能相加相減
    var cur = recs.reduce(function (t, o) { return t + X.num(o.qty); }, 0), delta = newQty - cur;
    if (delta === 0) return null;
    var main = recs.find(function (o) { return o.batch; }) || recs.slice().sort(function (a, b) { return X.num(b.at) - X.num(a.at); })[0];
    var now = Date.now(), by = X.userName();
    if (delta > 0) {
      if (!main) {
        var s = supplierOfId(pid);
        main = { id: X.uid('po'), seasonId: actId, date: X.today(), eta: '', productId: String(pid), qty: 0, unit: '條', supplierId: s ? s.id : '', supplier: s ? s.name : '', status: 'ordered', batch: true, initQty: newQty, note: '' };
        list.push(main);
      }
      main.qty = X.num(main.qty) + delta;
    } else {
      var need = -delta;
      recs.slice().sort(function (a, b) { return a === main ? -1 : (b === main ? 1 : X.num(b.at) - X.num(a.at)); }).forEach(function (o) {
        if (need <= 0) return;
        var take = Math.min(X.num(o.qty), need);
        o.qty = X.num(o.qty) - take; need -= take;
        if (o.qty <= 0) { var i = list.indexOf(o); if (i >= 0) list.splice(i, 1); }
      });
    }
    if (main) { main.by = by; main.at = now; }
    var entry = { id: X.uid('oc'), seasonId: actId, productId: String(pid), at: now, by: by, kind: cur === 0 ? 'create' : (delta > 0 ? 'add' : 'cut'), fromQty: cur, toQty: newQty, reason: String(reason || '') };
    X.ensure('orderChanges').push(entry);
    return entry;
  }
  function supplierOfId(pid) {
    return suppliers().find(function (s) { return s.active !== false && ((s.productIds || []).indexOf(String(pid)) >= 0 || (s.singleIds || []).indexOf(String(pid)) >= 0); }) || null;
  }

  function adjustDialog(r) {
    var cur = r.ordered, pid = r.id, un = unitOf(r), recs = seasonRecs(pid), bat = recs.find(function (o) { return o.batch; });
    var past = changesOf(pid).slice(0, 5);
    var mask = X.ui.dialog((cur > 0 ? '修改叫貨量：' : '設定叫貨量：') + label(r.p), [
      { name: 'qty', label: '新的叫貨量（' + un + '）', type: 'number', value: cur > 0 ? cur : (r.aim > 0 ? r.aim : ''), min: 0, step: 'any', required: true },
      { name: 'reason', label: '異動原因（建議寫，例如：客人加訂、預估調整）', type: 'textarea', value: '', full: true }
    ], function (f) {
      var nq = f.qty;
      if (nq == null || !(nq >= 0)) { X.toast('請填新的叫貨量（不能是負數）'); return false; }
      if (nq === cur) { X.toast('叫貨量沒有變'); return false; }
      if (nq === 0 && !confirm('確定把「' + label(r.p) + '」的叫貨量改成 0 嗎？')) return false;
      var e = applyQty(pid, nq, f.reason);
      if (!e) { X.toast('叫貨量沒有變'); return false; }
      X.save();
      X.toast(e.kind === 'create' ? '已設定叫貨量' : (e.kind === 'add' ? '已加量 ' + X.fmt(nq - cur) : '已減量 ' + X.fmt(cur - nq)));
    }, '儲存修改');
    var info = '<div class="x-banner x-info" style="margin:0 0 10px">目前叫貨量 <b>' + (cur > 0 ? X.fmt(cur) + ' ' + un : '還沒叫') + '</b>　目標叫貨 <b>' + X.fmt(r.aim) + ' ' + un + '</b>' + (bat && bat.initQty > 0 ? '　整批叫貨的起始量 <b>' + X.fmt(bat.initQty) + '</b>' : '') +
      '<div id="xpPreview" class="small" style="margin-top:4px"></div></div>' +
      (past.length ? '<div class="small" style="margin:0 0 8px"><b>這個品項最近的異動</b><br>' + past.map(function (e) { var d = X.num(e.toQty) - X.num(e.fromQty); return esc(tm(e.at)) + '　' + esc(KIND_TEXT[e.kind] ? KIND_TEXT[e.kind][0] : '') + '　' + X.fmt(e.fromQty) + ' → ' + X.fmt(e.toQty) + '（' + signed(d) + '）' + (e.reason ? '　' + esc(e.reason) : '') + '　' + esc(e.by || ''); }).join('<br>') + '</div>' : '');
    mask.querySelector('.x-form').insertAdjacentHTML('beforebegin', info);
    var upd = function () {
      var v = mask.querySelector('[data-field=qty]').value, box = mask.querySelector('#xpPreview');
      if (v === '' || isNaN(Number(v))) { box.textContent = ''; return; }
      var d = Number(v) - cur;
      box.innerHTML = d === 0 ? '和目前一樣，沒有變動' : '這次修改：<b>' + (d > 0 ? '加量 +' : '減量 −') + X.fmt(Math.abs(d)) + ' ' + un + '</b>（' + X.fmt(cur) + ' → ' + X.fmt(Number(v)) + '）；和目標差 ' + signed(Number(v) - r.aim);
    };
    mask.addEventListener('input', upd); upd();
  }

  function batchDialog() {
    var all = compute({ all: true }), todo = all.rows.filter(function (r) { return r.aim > 0 && !(r.ordered > 0); });
    if (!todo.length) { X.toast('每個有預估的品項都已經有叫貨量了'); return; }
    var total = todo.reduce(function (t, r) { return t + r.aim; }, 0);
    var mask = X.ui.dialog('整批叫貨', [
      { name: 'date', label: '叫貨日期', type: 'date', value: X.today(), required: true },
      { name: 'note', label: '備註（選填）', type: 'textarea', value: '', full: true }
    ], function (f) {
      var actId = seasonId(), list = X.ensure('purchaseOrders'), logs = X.ensure('orderChanges'), now = Date.now(), by = X.userName(), n = 0;
      todo.forEach(function (r) {
        if (seasonRecs(r.id).length) return; // 這段時間別人已經叫了就不重複
        var s = r.supplier, first = r.ranges && r.ranges.length ? r.ranges[0].start : '';
        list.push({ id: X.uid('po'), seasonId: actId, date: f.date, eta: first ? arrivalOf(first) : '', productId: String(r.id), qty: r.aim, unit: '條', supplierId: s ? s.id : '', supplier: s ? s.name : '', status: 'ordered', batch: true, initQty: r.aim, note: f.note || '', by: by, at: now });
        logs.push({ id: X.uid('oc'), seasonId: actId, productId: String(r.id), at: now, by: by, kind: 'create', fromQty: 0, toQty: r.aim, reason: f.note || '整批叫貨' });
        n++;
      });
      X.save(); X.toast('已建立整批叫貨：' + n + ' 個品項');
    }, '建立整批叫貨');
    var tcols = [
      { label: '品項', render: function (r) { return esc(label(r.p)); } },
      { label: '叫貨量（條）', num: true, render: function (r) { return '<b>' + X.fmt(r.aim) + '</b>' + (r.noComp ? ' <span class="small">盒</span>' : ''); } },
      { label: '廠商', render: function (r) { return r.supplier ? esc(r.supplier.name) : '<span class="small">未指定</span>'; } }
    ];
    mask.querySelector('.x-form').insertAdjacentHTML('beforebegin', '<div class="x-banner x-info" style="margin:0 0 10px">會把下面 <b>' + todo.length + '</b> 個品項，依目標叫貨量（費雪 ' + feePct() + '%、蛋捲 ' + eggPct() + '%' + '）建立成叫貨量，合計 <b>' + X.fmt(total) + '</b> 條。已經有叫貨量的品項不會動。建立後可以逐項「修改叫貨量」。</div>' +
      '<div style="max-height:240px;overflow:auto;margin:0 0 10px">' + X.ui.table(tcols, todo, {}) + '</div>');
  }

  // ---------- 廠商資料 ----------
  function sortedProducts() {
    return X.products().filter(Boolean).slice().sort(function (a, b) { return (isSingle(a) - isSingle(b)) || String(a.code || '').localeCompare(String(b.code || ''), 'zh-TW', { numeric: true }); });
  }
  function supplierDialog(rec) {
    var isNew = !rec, mine = ((rec && (rec.productIds || rec.singleIds)) || []).map(String);
    var prods = sortedProducts().filter(function (p) { return p.isListedCurrent === true || mine.indexOf(String(p.id)) >= 0; });
    var fields = [
      { name: 'name', label: '廠商名稱', type: 'text', value: rec ? rec.name : '', required: true },
      { name: 'contact', label: '聯絡人', type: 'text', value: rec ? rec.contact : '' },
      { name: 'phone', label: '電話', type: 'text', value: rec ? rec.phone : '' },
      { name: 'leadDays', label: '預設交期（天）', type: 'number', value: rec && rec.leadDays > 0 ? rec.leadDays : '', min: 0, step: 1, placeholder: '叫貨到到貨幾天，選填' }
    ].concat(prods.map(function (p) { return { name: 'prod_' + p.id, label: '供應：' + (isSingle(p) ? '單條 ' : '禮盒 ') + label(p), type: 'checkbox', value: mine.indexOf(String(p.id)) >= 0 }; }))
      .concat([{ name: 'note', label: '備註', type: 'textarea', value: rec ? rec.note : '', full: true },
        { name: 'active', label: '啟用中（取消勾選＝停用，不再被帶入叫貨）', type: 'checkbox', value: rec ? rec.active !== false : true, full: true }]);
    X.ui.dialog(isNew ? '新增廠商' : '編輯廠商', fields, function (f) {
      var name = String(f.name || '').trim();
      if (!name) { X.toast('請填廠商名稱'); return false; }
      if (f.leadDays != null && f.leadDays < 0) { X.toast('預設交期不能是負數'); return false; }
      var list = X.ensure('suppliers');
      if (list.some(function (x) { return x && x.id !== (rec && rec.id) && String(x.name || '').trim() === name; })) { X.toast('已經有同名的廠商了'); return false; }
      var s = rec ? list.find(function (x) { return x && x.id === rec.id; }) : null;
      if (rec && !s) { X.toast('找不到這個廠商，可能已被刪除'); return false; }
      if (!s) { s = { id: X.uid('sup') }; list.push(s); }
      s.name = name; s.contact = f.contact; s.phone = f.phone; s.leadDays = f.leadDays > 0 ? f.leadDays : 0; s.note = f.note; s.active = !!f.active;
      var chosen = prods.filter(function (p) { return f['prod_' + p.id]; }).map(function (p) { return String(p.id); });
      // 沒列在對話框裡的（例如已經不是本期上架）原本勾的要保留
      var keep = mine.filter(function (id) { return !prods.some(function (p) { return String(p.id) === id; }); });
      s.productIds = chosen.concat(keep); delete s.singleIds;
      s.by = X.userName(); s.at = Date.now();
      X.ensure('purchaseOrders').forEach(function (o) { if (o && o.supplierId === s.id) o.supplier = s.name; });
      X.save();
      X.toast(isNew ? '已新增廠商' : '已更新廠商');
    });
  }

  // 複製叫貨單：依廠商分開，列出每個品項目前的叫貨量
  function copyList(c) {
    var groups = {}, order = [];
    c.rows.filter(function (r) { return r.ordered > 0; }).forEach(function (r) {
      var g = r.supplier ? r.supplier.name : '未指定廠商';
      if (!groups[g]) { groups[g] = []; order.push(g); }
      groups[g].push(label(r.p) + '　' + X.fmt(r.ordered) + ' ' + unitOf(r) + (!r.single && !r.noComp && r.per > 0 ? '（約 ' + X.fmt(r.ordered / r.per, 1) + ' 盒）' : ''));
    });
    if (!order.length) { X.toast('目前還沒有叫貨量，先按「整批叫貨」'); return; }
    var text = '【叫貨單 ' + X.today() + '】\n' + order.map(function (g) { return '■ ' + g + '\n' + groups[g].join('\n'); }).join('\n\n');
    var ok = function () { X.toast('已複製叫貨單'); };
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(ok, function () { window.prompt('複製下面的文字', text); }); return; } } catch (e) {}
    window.prompt('複製下面的文字', text);
  }

  function onClick(e, el, c) {
    var go = e.target.closest ? e.target.closest('[data-go]') : null;
    if (go) { X.goPage(go.dataset.go); return; }
    var b = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!b) return;
    var a = b.dataset.act, id = b.dataset.id;
    if (a === 'filter-clear') { st.week = ''; st.item = ''; render(el); }
    else if (a === 'basis') { st.basis = b.dataset.v; render(el); }
    else if (a === 'detail-clear') { st.dWeek = ''; st.dItem = ''; st.dDept = ''; render(el); }
    else if (a === 'batch') batchDialog();
    else if (a === 'adj') { var row = c.rows.find(function (r) { return String(r.id) === id; }); if (row) adjustDialog(row); }
    else if (a === 'xp-decomp') {
      var dx = xpExp.egg;
      if (!dx) return;
      if (!confirm('把「實際量備註」裡已經填的禮盒、單支實際量，全部依內容物回算到各口味的「實際下定量」？\n（有填品項實際量的那幾列，口味的實際下定量會被蓋掉，包含手動填的；沒填品項的列不動。）')) return;
      var nOk = 0, nNo = 0;
      dx.rows.forEach(function (r) { var res = decomposeActuals('egg', 'item', 'egg', r.start, ''); if (res === true) nOk++; else if (res === 'noparts') nNo++; });
      (dx.mergedWeeks || []).forEach(function (w) { if (decomposeActuals('egg', 'mitem', 'mact', w, 'egg|') === true) nOk++; });
      X.save({ silent: true });
      try { syncActualOrders(); } catch (e5) { console.warn(e5); }
      render(el);
      X.toast(nOk ? '已回算 ' + nOk + ' 列的口味實際下定量（淡黃底）' + (nNo ? '；另有 ' + nNo + ' 列的品項沒設單條內容物，沒辦法回算' : '') : (nNo ? NOPARTS_MSG : '沒有已填的品項實際量可以回算'));
    }
    else if (a === 'direct-export') directExport();
    else if (a === 'xp-export') { render(el); xpExport(b.dataset.v); } // 先重畫一次，匯出才會是剛填完的最新內容（填實際量、備註時畫面只局部更新，不重畫整頁）
    else if (a === 'merge-make') mergeMake(el, b.dataset.v);
    else if (a === 'merge-split') {
      var ms = b.dataset.v.split('|'), sidS = seasonId(), da = X.ensure('deliveryActuals'), dn = X.ensure('deliveryNotes');
      var hit = function (x) { return x && (x.seasonId || '') === sidS && x.week === ms[1] && ((x.group === 'mact' || x.group === 'mitem') && String(x.singleId).indexOf(ms[0] + '|') === 0 || x.group === 'm' + ms[0] || x.group === 'md' + ms[0] || x.group === 'mra' + ms[0]); };
      var has = da.some(hit) || dn.some(function (x) { return hit(x) && String(x.note || '').trim(); });
      if (has && !confirm('分開後，在合併列填的實際量與合併備註會清掉（各列原本填的不受影響）。要分開嗎？')) return;
      for (var i1 = da.length - 1; i1 >= 0; i1--) if (hit(da[i1])) da.splice(i1, 1);
      for (var i2 = dn.length - 1; i2 >= 0; i2--) if (hit(dn[i2])) dn.splice(i2, 1);
      st.merged[ms[0]] = (st.merged[ms[0]] || []).filter(function (g) { return g.indexOf(ms[1]) < 0; }); saveMerged(); X.save({ silent: true }); render(el);
    }
    else if (a === 'merge-clear') { st.mergeSel = {}; render(el); }
    else if (a === 'po-unmerge') {
      var pm = X.get('purchaseOrders').find(function (x) { return x && x.id === id; });
      if (!pm) return;
      var gn = pm.mergeNote; // 同一次合併的全部一起取消
      X.get('purchaseOrders').forEach(function (x) { if (x && x.mergeEta && x.mergeNote === gn) { delete x.mergeEta; delete x.mergeNote; x.by = X.userName(); x.at = Date.now(); } });
      X.save(); X.toast('已取消這次合併（回到交貨表的到貨日）'); render(el);
    }
    else if (a === 'po-pick') {
      var eI = el.querySelector('#xpPoEta'), qI = el.querySelector('#xpPoQty');
      if (eI) eI.value = b.dataset.eta;
      if (qI) { qI.value = b.dataset.qty; qI.dataset.auto = '1'; }
      poSync(el, 'xpPoEta');
    }
    else if (a === 'po-add') {
      var iv = String((el.querySelector('#xpPoItem') || {}).value || ''), qv = Number((el.querySelector('#xpPoQty') || {}).value), ev = String((el.querySelector('#xpPoEta') || {}).value || ''), nv = String((el.querySelector('#xpPoNote') || {}).value || '').trim();
      if (!iv) { X.toast('請選品項'); return; }
      if (!(qv > 0)) { X.toast('請填叫貨量（大於 0）'); return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ev)) { X.toast('請選預計到貨日'); return; }
      var isM = iv.charAt(0) === 'm', tid = iv.slice(2), rec = { id: X.uid('po'), seasonId: seasonId(), po: true, date: X.today(), eta: ev, qty: Math.round(qv), unit: isM ? '個' : '條', note: nv, status: 'ordered', by: X.userName(), at: Date.now() };
      if (isM) rec.materialId = tid; else rec.productId = tid;
      if (!isM && X.get('purchaseOrders').some(function (x) { return x && x.autoKey && x.status !== 'received' && x.eta === ev && recProduct(x) === tid; }) && !confirm('這個品項、這一天已經有交貨表「實際下定量」自動轉來的叫貨了。\n\n還要再新增一筆嗎？（首頁預計進貨會把兩筆加起來）')) return;
      X.ensure('purchaseOrders').push(rec); X.save(); X.toast('已記錄叫貨'); render(el);
    }
    else if (a === 'po-recv' || a === 'po-undo') {
      var po = X.get('purchaseOrders').find(function (x) { return x && x.id === id; });
      if (!po) return;
      po.status = a === 'po-recv' ? 'received' : 'ordered'; po.receivedDate = a === 'po-recv' ? X.today() : ''; po.by = X.userName(); po.at = Date.now();
      X.save(); render(el);
    }
    else if (a === 'po-del') {
      var pl = X.ensure('purchaseOrders'), pj = pl.findIndex(function (x) { return x && x.id === id; });
      if (pj < 0) return;
      var pn = poLabel(pl[pj]).name, ak = pl[pj].autoKey;
      if (!confirm('確定刪除這筆叫貨嗎？\n' + pn + '　' + pl[pj].qty + ' ' + (pl[pj].unit || '') + (ak ? '\n\n這筆是交貨表的「實際下定量」自動轉來的，刪除時會一併清掉交貨表那一格的實際下定量（不然會再轉一次）。' : ''))) return;
      pl.splice(pj, 1);
      if (ak) { var ap = ak.split('|'), da = X.ensure('deliveryActuals'), di = da.findIndex(function (x) { return x && x.group === ap[0] && x.week === ap[1] && String(x.singleId) === ap[2] && (x.seasonId || '') === seasonId(); }); if (di >= 0) da.splice(di, 1); }
      X.save(); X.toast('已刪除'); render(el);
    }
    else if (a === 'copy') copyList(c);
    else if (a === 'snew') supplierDialog(null);
    else if (a === 'sedit') { var s = supplierById(id); if (s) supplierDialog(s); }
    else if (a === 'sdel') {
      var sl = X.ensure('suppliers'), j = sl.findIndex(function (x) { return x && x.id === id; });
      if (j < 0) return;
      var used = X.get('purchaseOrders').filter(function (x) { return x && x.supplierId === id; }).length;
      if (!confirm('確定刪除廠商「' + sl[j].name + '」嗎？' + (used ? '\n有 ' + used + ' 筆叫貨紀錄用過它，紀錄會保留廠商名稱。' : ''))) return;
      sl.splice(j, 1); X.save(); X.toast('已刪除廠商');
    }
  }

  X.registerPage({
    id: 'xPurchase', group: 'plan', order: 20, stage: 'ready',
    title: '採購叫貨', sub: '依到貨日、口味列出預估量與實際下定量（條）；目標：費雪 70%、蛋捲 100%',
    icon: '<path d="M3 4h2l2.4 11h10.2L20 7H6.2"/><circle cx="9" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/>',
    render: render,
    _fn: { compute: compute }
  });
  // ---------- 首頁「預計進貨」：取「叫貨」裡還沒到貨的紀錄 ----------
  // 每個單條、每個包材：所有還沒到貨的預計到貨日與當天的叫貨量（同一天的加總，依日期排）；已過期還沒到的也列（標逾期）。
  // 蛋捲禮盒（gift）：取交貨表「實際量備註」每個禮盒填的實際盒數，到貨日＝那一列的到貨日；只列今天（含）以後的。
  // 回傳 { product: { 單條 id: info }, material: { 包材 id: info }, gift: { 禮盒 id: info } }
  // info＝{ date, qty, more（之後還有幾個到貨日）, overdue, list: [{ date, qty, overdue }]（全部到貨日）, total }
  window.cmsPurchaseEta = function () {
    var out = { product: {}, material: {}, gift: {} };
    try {
      var today = X.today(), g = { product: {}, material: {}, gift: {} };
      X.get('purchaseOrders').forEach(function (o) {
        if (!o || o.status === 'received' || !o.eta || !(X.num(o.qty) > 0)) return;
        var t = poTarget(o), box = g[t.kind === 'm' ? 'material' : 'product'];
        if (!t.id) return;
        var d = box[t.id] || (box[t.id] = {});
        d[o.eta] = (d[o.eta] || 0) + X.num(o.qty);
      });
      // 蛋捲禮盒：實際量備註（db.deliveryActuals，group＝'item'，singleId＝'g:禮盒名'，week＝預估區間起）
      var sid = seasonId(), giftByName = {};
      X.products().forEach(function (p) { if (p && !isSingle(p) && p.name && !giftByName[p.name]) giftByName[p.name] = p; });
      X.get('deliveryActuals').forEach(function (a) {
        if (!a || a.group !== 'item' || (a.seasonId || '') !== sid || String(a.singleId).indexOf('g:') !== 0 || !(X.num(a.qty) > 0)) return;
        var p = giftByName[String(a.singleId).slice(2)], day = arrivalOf(a.week);
        if (!p || !day || day < today) return;
        var d = g.gift[p.id] || (g.gift[p.id] = {});
        d[day] = (d[day] || 0) + X.num(a.qty);
      });
      ['product', 'material', 'gift'].forEach(function (k) {
        Object.keys(g[k]).forEach(function (id) {
          var ds = Object.keys(g[k][id]).sort();
          out[k][id] = { date: ds[0], qty: g[k][id][ds[0]], more: ds.length - 1, overdue: ds[0] < today,
            list: ds.map(function (dd) { return { date: dd, qty: g[k][id][dd], overdue: dd < today }; }),
            total: ds.reduce(function (t, dd) { return t + g[k][id][dd]; }, 0) };
        });
      });
    } catch (e) { console.warn('預計進貨計算失敗', e); }
    return out;
  };
})(window.CMSX);
