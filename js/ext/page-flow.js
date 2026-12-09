/*
 * 作業水管圖（xFlow，規劃與庫存）
 * ---------------------------------------------------------------
 * 把 App 裡所有工作（業績預估 → 採購 → 折盒 → 裝盒 → 記錄）畫成一張「水管圖」：
 *   每個方塊是一個工作（點一下看這一步現況、上游下游、要不要前往那一頁），每條水管是兩步之間的資料連動：
 *     綠色流動＝已經自動連動；橘色虛線＝半自動（要按鈕或書籤）；灰色點線＝還沒連（可以連接、往下一步）。
 *   方塊裡的數字都是目前的真實資料（只讀，不會改任何資料）。圖下面列出「可以連接／往下一步」的清單，以及依目前資料判斷的「現在的下一步」。
 * 連動關係是寫死在這個檔案裡的（NODES、PIPES）：新增連動功能後，把對應水管的 kind 改成 'auto' 即可。
 */
(function (X) {
  'use strict';
  if (!X) return;
  var esc = X.esc, num = X.num, fmt = X.fmt;
  var W = 210, H = 86, COLX = [20, 270, 520, 770], ROWY = [64, 184, 304, 424];
  var COLS = [{ t: '① 預估與需求', c: '#0F3F25' }, { t: '② 採購與庫存', c: '#8a6a1a' }, { t: '③ 折盒', c: '#1b6a8a' }, { t: '④ 裝盒與記錄', c: '#7a3f8a' }];

  // ---------- 方塊（col 0～3、row 0～3） ----------
  var NODES = [
    { id: 'F1', col: 0, row: 0, title: '業績預估', page: 'xSalesForecast', desc: '每個禮盒每週、各單位（東橋、A11、京站…）的預估盒數。整套流程的起點。' },
    { id: 'F2', col: 0, row: 1, title: '直送門市（京站、A11）', page: 'xPurchase', desc: '蛋捲由代工廠協助折盒、裝盒，直接送到台北門市的量（京站＋A11 的預估），在「採購叫貨」頁最下面。' },
    { id: 'F3', col: 0, row: 2, title: '首頁：銷售預估／包裝需求', page: 'dashboard', desc: '首頁禮盒表：銷售預估（蛋捲已扣直送）、現貨、預購單、包裝需求（負數＝還要再裝這麼多盒）。' },
    { id: 'F4', col: 0, row: 3, title: '現貨與預購單同步', page: 'xHqStock', desc: '入口網站總表：現貨與今天實際揀貨由 API 每 30 分鐘自動同步；排單的 4 週累計訂單量（預購單）和訂單要按書籤。' },
    { id: 'P1', col: 1, row: 0, title: '採購交貨', page: 'xPurchase', desc: '依到貨日、口味列預估量；採購填「實際下定量」（蛋捲可由實際量備註的禮盒數回算）。' },
    { id: 'P2', col: 1, row: 1, title: '叫貨／預計進貨', page: 'xPurchase', desc: '實際下定量自動轉成叫貨；叫貨的預計到貨日顯示在首頁「預計進貨」（可展開全部到貨日）。' },
    { id: 'P3', col: 1, row: 2, title: '進貨（進貨與使用）', page: 'xQuickStock', desc: '倉管登記廠商送來的未折盒（進貨）。' },
    { id: 'P4', col: 1, row: 3, title: '包材庫存：未折盒／已折盒', page: 'dashboard', desc: '首頁包材庫存：初始庫存＋快速輸入（進貨、折盒、使用）；共用袖套盒的未折盒共用同一份。' },
    { id: 'D1', col: 2, row: 0, title: '還需折盒／缺料', page: 'dashboard', desc: '首頁包材：還需折盒＝待裝盒－已折盒；比未折盒多的部分標「缺」，要叫貨。' },
    { id: 'D2', col: 2, row: 1, title: '折盒裝盒行事曆', page: 'xPackCal', desc: '依預估與已折盒庫存，排每天要來幾個人、折多少、裝多少（可改人數、時數、數量）。' },
    { id: 'D3', col: 2, row: 2, title: '折盒登記（人員、起訖時間）', page: 'xQuickFold', desc: '「折盒」頁登記實際折盒；有填人員、起訖時間才會算進效率。' },
    { id: 'D4', col: 2, row: 3, title: '折盒效率學習', page: 'xPackCal', desc: '用折盒頁的計時紀錄，換算每種盒子實際折一個幾秒，自動調整行事曆的排程。' },
    { id: 'K1', col: 3, row: 0, title: '禮盒換算：每天要裝', page: 'xGiftConv', desc: '每天填要裝的盒數（可「從總表帶入」），換算需要的單條與包材。' },
    { id: 'K2', col: 3, row: 1, title: '使用：盒子、袖套', page: 'xQuickStock', desc: '禮盒換算的盒子、袖套自動記成當天「使用」，扣已折盒。' },
    { id: 'K3', col: 3, row: 2, title: '每天實際（折盒、裝盒）', page: 'xPackCal', desc: '行事曆下面「每天實際」填實際折了幾個、裝了幾盒。' },
    { id: 'K4', col: 3, row: 3, title: '進度與計件', page: 'xPackCal', desc: '目前進度（折盒％、裝盒％）與實際計件金額。' }
  ];
  var NID = {};
  NODES.forEach(function (n) { NID[n.id] = n; n.x = COLX[n.col]; n.y = ROWY[n.row]; });

  // ---------- 水管：kind＝auto 已自動連動｜semi 半自動（要按鈕或書籤）｜todo 還沒連、可以連接 ----------
  var PIPES = [
    { a: 'F1', b: 'F2', kind: 'auto', label: '京站＋A11 預估', tip: '業績預估裡京站、A11 兩個單位的預估量，自動列在「直送門市」（只列蛋捲）。' },
    { a: 'F1', b: 'F3', kind: 'auto', label: '預估量（已扣直送）', tip: '業績預估→首頁銷售預估；蛋捲已自動扣掉京站、A11 直送量（手動調整後預估不扣）。' },
    { a: 'F1', b: 'P1', kind: 'auto', label: '預估→交貨表', tip: '業績預估依到貨日、口味自動排進採購交貨表。' },
    { a: 'F4', b: 'F3', kind: 'auto', label: '現貨（API）', tip: '總表現貨由 API 每 30 分鐘自動寫進首頁；預購單（排單 4 週累計訂單量）仍要按書籤同步。' },
    { a: 'P1', b: 'P2', kind: 'auto', label: '實際下定量→叫貨', tip: '採購填的實際下定量自動轉成叫貨，首頁預計進貨會顯示。' },
    { a: 'F3', b: 'D1', kind: 'auto', label: '待裝盒', tip: '首頁包裝需求（負數）× 配方＝包材待裝盒，再扣已折盒得到還需折盒。' },
    { a: 'P4', b: 'D1', kind: 'auto', label: '已折盒／未折盒', tip: '包材庫存的已折盒、未折盒用來算還需折盒與缺口。' },
    { a: 'D1', b: 'D2', kind: 'auto', label: '要折多少', tip: '行事曆用預估與已折盒庫存排程（蛋捲扣直送、可設只排哪天以後到貨）。' },
    { a: 'D3', b: 'P4', kind: 'auto', label: '折盒→已折盒', tip: '折盒頁登記折盒，未折盒減少、已折盒增加（共用袖套盒統一扣總包材）。' },
    { a: 'D3', b: 'D4', kind: 'auto', label: '計時紀錄', tip: '有填人員、起訖時間的折盒場次，會被學習成實際折盒效率。' },
    { a: 'D4', b: 'D2', kind: 'auto', label: '學到的秒數', tip: '學習後的每個盒子折一個幾秒，自動套用到行事曆（手動填的秒數優先）。' },
    { a: 'K1', b: 'K2', kind: 'auto', label: '盒子、袖套→使用', tip: '禮盒換算的盒子、袖套自動記成當天使用（內襯、隔板不同步，由折盒的連動規則處理）。' },
    { a: 'K2', b: 'P4', kind: 'auto', label: '使用→扣已折盒', tip: '使用扣已折盒庫存。' },
    { a: 'K3', b: 'K4', kind: 'auto', label: '實際→進度、計件', tip: '每天實際折盒、裝盒量累計成進度，並算實際計件金額。' },
    { a: 'F4', b: 'K1', kind: 'semi', label: '從總表帶入（按鈕）', tip: '禮盒換算按「從總表帶入」，用總表總需求（單條）、總需求－期初現貨（禮盒）填數量；要自己按。' },
    { a: 'F2', b: 'P1', kind: 'todo', label: '直送量要不要扣', tip: '可以連接：直送門市（京站、A11）的蛋捲是代工廠直送，不經我們採購／叫貨；目前「採購交貨」的預估量還含這一份（只有首頁與行事曆已扣）。可改成採購交貨也扣掉。' },
    { a: 'P2', b: 'P3', kind: 'todo', label: '到貨→進貨', tip: '可以連接：叫貨按「已到貨」時，自動在「進貨與使用」登記進貨（預計進貨 → 未折盒庫存），目前要倉管再填一次。' },
    { a: 'D2', b: 'D3', kind: 'todo', label: '今天要折多少', tip: '可以連接：折盒頁登記時顯示行事曆今天排的折盒量（每種盒子），照著填、對照進度。' },
    { a: 'D3', b: 'K3', kind: 'todo', label: '折盒登記→每天實際', tip: '可以連接：折盒頁登記的折盒量，自動帶進行事曆「每天實際折盒量」，不用在兩個地方各填一次。' },
    { a: 'D2', b: 'K1', kind: 'todo', label: '行事曆每天要裝→禮盒換算', tip: '可以連接：把行事曆當天要裝的各禮盒盒數，直接帶進「禮盒換算」，不用再按總表或手填。' },
    { a: 'K1', b: 'K3', kind: 'todo', label: '禮盒換算→每天實際裝盒', tip: '可以連接：禮盒換算填的當天裝盒數，帶進「每天實際裝盒量」。' }
  ];

  var sel = null; // { t: 'node'|'pipe', id }

  // ---------- 目前的真實資料（只讀） ----------
  function isSingle(p) { return String((p && p.category) || '').trim() === '單條'; }
  function ago(ms) {
    var m = Math.round((Date.now() - num(ms)) / 60000);
    if (!(m >= 0)) return '';
    return m < 60 ? m + ' 分鐘前' : (m < 1440 ? Math.floor(m / 60) + ' 小時前' : Math.floor(m / 1440) + ' 天前');
  }
  function metrics() {
    var o = { today: X.today() }, S = window.CMSStock, db = X.db() || {}, sid = (function () { var a = X.activeSeason(); return a ? String(a.id || '') : ''; })();
    try { o.fcRows = Object.keys((db.salesForecastV5 && db.salesForecastV5.rows) || {}).length; } catch (e) {}
    try {
      var direct = 0, need = 0, listed = 0;
      X.products().forEach(function (p) {
        if (!p || isSingle(p) || p.isListedCurrent !== true) return;
        listed++;
        if (S) { direct += num(S.giftDirectShare && S.giftDirectShare(p.id)); if (S.giftPackNeed(p.id) < 0) need++; }
      });
      o.direct = Math.round(direct); o.gNeed = need; o.listed = listed;
    } catch (e) {}
    try {
      var foldNeed = 0, shortN = 0, mats = 0;
      X.materials().forEach(function (m) {
        if (!m || !X.materialActive(m) || !S) return;
        var nf = S.materialToFold ? S.materialToFold(m.id) : 0, st = S.material(m.id);
        if (nf > 0) { mats++; foldNeed += nf; if (!st.hideUnfolded && nf > st.unfolded + 1e-9) shortN++; }
      });
      o.foldNeed = Math.round(foldNeed); o.shortN = shortN; o.foldMats = mats;
    } catch (e) {}
    try {
      o.act = (db.deliveryActuals || []).filter(function (a) { return a && (a.seasonId || '') === sid && (a.group === 'fee' || a.group === 'egg') && num(a.qty) > 0; }).length;
      o.po = (db.purchaseOrders || []).filter(function (x) { return x && x.po && x.status !== 'received'; }).length;
      o.eta = typeof window.cmsPurchaseEta === 'function' ? Object.keys((window.cmsPurchaseEta() || {}).product || {}).length : 0;
    } catch (e) {}
    try { var hq = db.hqStock; o.hqAt = hq && hq.updatedAt; o.hqApi = !!(hq && hq.apiAt); o.hqN = hq && hq.items ? Object.keys(hq.items).length : 0; o.hqOrders = !!(hq && hq.orders && Object.keys(hq.orders).length); } catch (e) {}
    try {
      var mv = (db.movements || []).filter(function (r) { return r && r.voided !== true && String(r.date || '').slice(0, 10) === o.today; });
      o.inToday = mv.filter(function (r) { return r.type === 'in'; }).length;
      var fo = mv.filter(function (r) { return r.type === 'fold'; });
      o.foldToday = fo.reduce(function (t, r) { return t + num(r.qty); }, 0); o.foldTimed = fo.filter(function (r) { return num(r.workMin) > 0; }).length;
      o.useToday = mv.filter(function (r) { return r.type === 'use'; }).length; o.useLinked = mv.filter(function (r) { return r.gcDate === o.today; }).length;
    } catch (e) {}
    try { var gc = db.giftConv && db.giftConv[o.today]; o.gcToday = gc ? Object.keys(gc).reduce(function (t, k) { return t + num(gc[k]); }, 0) : 0; } catch (e) {}
    try { var pc = X.pages && X.pages.xPackCal; o.cal = pc && pc._fn && pc._fn.summary ? pc._fn.summary() : null; } catch (e) { o.cal = null; }
    return o;
  }
  // 每個方塊顯示的數字與狀態：tone＝ok（有資料、正常）｜warn（要注意）｜none（沒資料）
  function nodeInfo(id, m) {
    var c = m.cal && m.cal.ok ? m.cal : null;
    switch (id) {
      case 'F1': return m.fcRows ? { t: m.fcRows + ' 個品項有預估', tone: 'ok' } : { t: '還沒填預估', tone: 'warn' };
      case 'F2': return { t: '直送蛋捲 ' + fmt(m.direct || 0) + ' 盒', tone: m.direct ? 'ok' : 'none' };
      case 'F3': return { t: m.gNeed ? m.gNeed + ' 個禮盒還要再裝' : '包裝需求都夠', tone: m.gNeed ? 'warn' : 'ok' };
      case 'F4': return m.hqAt ? { t: '現貨 ' + ago(m.hqAt) + '更新（' + (m.hqApi ? 'API' : '書籤') + '）', tone: Date.now() - num(m.hqAt) > 3 * 3600000 ? 'warn' : 'ok' } : { t: '還沒同步過', tone: 'warn' };
      case 'P1': return { t: m.act ? m.act + ' 筆實際下定量' : '還沒填實際下定量', tone: m.act ? 'ok' : 'none' };
      case 'P2': return { t: m.po + ' 筆叫貨未到・' + m.eta + ' 品項有預計進貨', tone: m.po ? 'ok' : 'none' };
      case 'P3': return { t: '今天進貨 ' + (m.inToday || 0) + ' 筆', tone: m.inToday ? 'ok' : 'none' };
      case 'P4': return { t: m.shortN ? m.shortN + ' 個盒子缺料' : '庫存夠折', tone: m.shortN ? 'warn' : 'ok' };
      case 'D1': return { t: '還需折盒 ' + fmt(m.foldNeed || 0) + ' 個（' + (m.foldMats || 0) + ' 種）', tone: m.foldNeed ? 'ok' : 'none' };
      case 'D2': return c ? { t: '排 ' + c.days + ' 天・今天折 ' + fmt(c.todayFold) + '／裝 ' + fmt(c.todayPack) + (c.warnDays ? '・' + c.warnDays + ' 天人力不夠' : ''), tone: c.warnDays ? 'warn' : 'ok' } : { t: '還沒有排程', tone: 'none' };
      case 'D3': return { t: '今天登記折盒 ' + fmt(m.foldToday || 0) + ' 個（' + (m.foldTimed || 0) + ' 場有計時）', tone: m.foldToday ? 'ok' : 'none' };
      case 'D4': return c ? { t: '已學習 ' + (c.learned || 0) + ' 種盒子的效率', tone: c.learned ? 'ok' : 'none' } : { t: '—', tone: 'none' };
      case 'K1': return { t: '今天填 ' + fmt(m.gcToday || 0) + ' 盒', tone: m.gcToday ? 'ok' : 'none' };
      case 'K2': return { t: '今天自動連動 ' + (m.useLinked || 0) + ' 筆（共 ' + (m.useToday || 0) + ' 筆）', tone: m.useLinked ? 'ok' : 'none' };
      case 'K3': return c ? { t: '折 ' + fmt(c.foldDone) + '／裝 ' + fmt(c.packDone) + '（已填實際）', tone: c.foldDone || c.packDone ? 'ok' : 'none' } : { t: '—', tone: 'none' };
      case 'K4': return c ? { t: '折盒 ' + c.foldPct + '%・裝盒 ' + c.packPct + '%', tone: c.foldPct || c.packPct ? 'ok' : 'none' } : { t: '—', tone: 'none' };
    }
    return { t: '', tone: 'none' };
  }

  // ---------- 畫水管 ----------
  var KC = { auto: '#2e7d32', semi: '#d98a00', todo: '#9aa0a6' };
  var KL = { auto: '已自動連動', semi: '半自動（要按按鈕／書籤）', todo: '還沒連接（可以連接）' };
  function anchors(a, b) {
    if (a.col < b.col) return { x1: a.x + W, y1: a.y + H / 2, x2: b.x, y2: b.y + H / 2, h: true };
    if (a.col === b.col) return a.y < b.y ? { x1: a.x + W / 2, y1: a.y + H, x2: b.x + W / 2, y2: b.y, h: false } : { x1: a.x + W / 2, y1: a.y, x2: b.x + W / 2, y2: b.y + H, h: false };
    return { x1: a.x, y1: a.y + H / 2, x2: b.x + W, y2: b.y + H / 2, h: true };
  }
  function pathOf(p) {
    var a = NID[p.a], b = NID[p.b], q = anchors(a, b), dx = Math.max(60, Math.abs(q.x2 - q.x1) * 0.5);
    if (q.h) return { d: 'M' + q.x1 + ' ' + q.y1 + ' C' + (q.x1 + (a.col < b.col ? dx : -dx)) + ' ' + q.y1 + ' ' + (q.x2 - (a.col < b.col ? dx : -dx)) + ' ' + q.y2 + ' ' + q.x2 + ' ' + q.y2, q: q };
    return { d: 'M' + q.x1 + ' ' + q.y1 + ' L' + q.x2 + ' ' + q.y2, q: q };
  }
  function svgHtml(m) {
    var o = '<svg class="fl-svg" viewBox="0 0 1000 540" role="img" aria-label="作業水管圖" xmlns="http://www.w3.org/2000/svg"><defs>';
    ['auto', 'semi', 'todo'].forEach(function (k) { o += '<marker id="fla-' + k + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 1 L9 5 L0 9z" fill="' + KC[k] + '"/></marker>'; });
    o += '</defs>';
    COLS.forEach(function (c, i) { o += '<text x="' + (COLX[i] + W / 2) + '" y="34" text-anchor="middle" class="fl-colh" fill="' + c.c + '">' + esc(c.t) + '</text><line x1="' + COLX[i] + '" y1="44" x2="' + (COLX[i] + W) + '" y2="44" stroke="' + c.c + '" stroke-width="3" stroke-linecap="round"/>'; });
    // 水管（先畫在下面）
    PIPES.forEach(function (p, i) {
      var g = pathOf(p), on = sel && ((sel.t === 'pipe' && sel.id === i) || (sel.t === 'node' && (sel.id === p.a || sel.id === p.b))), dim = sel && !on;
      o += '<g class="fl-pipe fl-' + p.kind + (on ? ' fl-on' : '') + (dim ? ' fl-dim' : '') + '" data-pipe="' + i + '">' +
        '<path d="' + g.d + '" class="fl-hit"/>' +
        '<path d="' + g.d + '" class="fl-body" stroke="' + KC[p.kind] + '"/>' +
        '<path d="' + g.d + '" class="fl-flow" stroke="' + (p.kind === 'todo' ? '#c9ccd0' : '#fff') + '" marker-end="url(#fla-' + p.kind + ')"/>' +
        '<title>' + esc(NID[p.a].title + ' → ' + NID[p.b].title + '：' + p.label + '（' + KL[p.kind] + '）') + '</title></g>';
    });
    // 水管中間的標記（還沒連的畫一個「＋」）
    PIPES.forEach(function (p, i) {
      if (p.kind !== 'todo') return;
      var g = pathOf(p), q = g.q, mx = (q.x1 + q.x2) / 2, my = (q.y1 + q.y2) / 2;
      o += '<g class="fl-plus" data-pipe="' + i + '"><circle cx="' + mx + '" cy="' + my + '" r="11"/><text x="' + mx + '" y="' + (my + 5) + '" text-anchor="middle">＋</text></g>';
    });
    // 方塊
    NODES.forEach(function (n) {
      var inf = nodeInfo(n.id, m), on = sel && sel.t === 'node' && sel.id === n.id, col = COLS[n.col].c;
      o += '<g class="fl-node' + (on ? ' fl-on' : '') + '" data-node="' + n.id + '" tabindex="0" role="button" aria-label="' + esc(n.title) + '">' +
        '<rect x="' + n.x + '" y="' + n.y + '" width="' + W + '" height="' + H + '" rx="12" stroke="' + col + '"/>' +
        '<rect x="' + n.x + '" y="' + n.y + '" width="8" height="' + H + '" rx="4" fill="' + col + '"/>' +
        '<circle cx="' + (n.x + W - 14) + '" cy="' + (n.y + 16) + '" r="6" class="fl-dot fl-dot-' + inf.tone + '"/>' +
        '<text x="' + (n.x + 20) + '" y="' + (n.y + 30) + '" class="fl-nt">' + esc(shortT(n.title, 14)) + '</text>' +
        wrapSvg(inf.t, n.x + 20, n.y + 52, 24, 'fl-nm fl-nm-' + inf.tone) + '</g>';
    });
    return o + '</svg>';
  }
  function shortT(t, n) { return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function wrapSvg(t, x, y, n, cls) {
    var lines = [], s = String(t || '');
    while (s.length && lines.length < 2) { lines.push(s.slice(0, n)); s = s.slice(n); }
    return lines.map(function (l, i) { return '<text x="' + x + '" y="' + (y + i * 16) + '" class="' + cls + '">' + esc(l) + (i === 1 && s.length ? '…' : '') + '</text>'; }).join('');
  }

  // ---------- 說明面板 ----------
  function go(page) {
    var b = document.querySelector('#nav .navbtn[data-page="' + page + '"]');
    if (b) b.click(); else X.toast('找不到這一頁（可能沒有權限）');
  }
  function pipeLine(p, i, from) {
    var other = from === p.a ? NID[p.b] : NID[p.a];
    return '<li><span class="fl-k fl-k-' + p.kind + '">' + (p.kind === 'auto' ? '已連動' : (p.kind === 'semi' ? '半自動' : '可連接')) + '</span> ' + (from === p.a ? '→ 下一步：' : '← 上游：') + '<b>' + esc(other.title) + '</b>（' + esc(p.label) + '）' +
      ' <button type="button" class="btn gray fl-mini" data-pipe-pick="' + i + '">說明</button> <button type="button" class="btn gray fl-mini" data-go="' + other.page + '">前往</button></li>';
  }
  function detailHtml(m) {
    if (!sel) return '<p class="small" style="margin:0">點一個方塊看這一步的現況、上游和下游；點一條水管看連動說明。</p>';
    if (sel.t === 'node') {
      var n = NID[sel.id], inf = nodeInfo(n.id, m);
      var outs = PIPES.map(function (p, i) { return p.a === n.id ? pipeLine(p, i, n.id) : ''; }).join(''), ins = PIPES.map(function (p, i) { return p.b === n.id ? pipeLine(p, i, n.id) : ''; }).join('');
      return '<div class="fl-dh"><b>' + esc(n.title) + '</b> <button type="button" class="btn primary fl-mini" data-go="' + n.page + '">前往這一頁</button></div>' +
        '<p class="small" style="margin:4px 0">' + esc(n.desc) + '</p><p style="margin:4px 0"><b>現況：</b><span class="fl-nm-' + inf.tone + '">' + esc(inf.t || '—') + '</span></p>' +
        (ins ? '<div class="fl-dl"><b>上游（資料從哪來）</b><ul>' + ins + '</ul></div>' : '') + (outs ? '<div class="fl-dl"><b>下游（往下一步）</b><ul>' + outs + '</ul></div>' : '<p class="small">這是流程的最後一步。</p>');
    }
    var p = PIPES[sel.id], a = NID[p.a], b = NID[p.b];
    return '<div class="fl-dh"><span class="fl-k fl-k-' + p.kind + '">' + KL[p.kind] + '</span> <b>' + esc(a.title) + ' → ' + esc(b.title) + '</b></div><p style="margin:6px 0"><b>' + esc(p.label) + '</b></p><p class="small" style="margin:0 0 6px">' + esc(p.tip) + '</p>' +
      '<button type="button" class="btn gray fl-mini" data-go="' + a.page + '">前往 ' + esc(shortT(a.title, 10)) + '</button> <button type="button" class="btn gray fl-mini" data-go="' + b.page + '">前往 ' + esc(shortT(b.title, 10)) + '</button>';
  }
  function todoList() {
    var items = PIPES.map(function (p, i) { return p.kind === 'todo' ? { p: p, i: i } : null; }).filter(Boolean);
    return items.map(function (x) {
      var a = NID[x.p.a], b = NID[x.p.b];
      return '<li><b>' + esc(a.title) + ' → ' + esc(b.title) + '</b>：' + esc(x.p.label) + '<div class="small">' + esc(x.p.tip) + '</div><button type="button" class="btn gray fl-mini" data-pipe-pick="' + x.i + '">在圖上看</button> <button type="button" class="btn gray fl-mini" data-go="' + a.page + '">前往 ' + esc(shortT(a.title, 12)) + '</button></li>';
    }).join('');
  }
  // 依目前資料判斷「現在的下一步」
  function nextSteps(m) {
    var out = [], c = m.cal && m.cal.ok ? m.cal : null;
    if (!m.fcRows) out.push({ t: '還沒有業績預估：先到「業績預估」填這次檔期的預估，後面的採購、折盒、裝盒都從這裡算。', page: 'xSalesForecast', b: '業績預估' });
    if (!m.hqAt || Date.now() - num(m.hqAt) > 3 * 3600000) out.push({ t: '現貨' + (m.hqAt ? '已經 ' + ago(m.hqAt) + '才更新' : '還沒同步過') + '：到「入口網站同步」按「立即同步現貨」（金鑰與排程要先設定）。', page: 'xHqStock', b: '入口網站同步' });
    if (m.shortN) out.push({ t: '有 ' + m.shortN + ' 個盒子的「還需折盒」比未折盒多（缺料）：要叫貨或確認進貨。', page: 'xPurchase', b: '採購叫貨' });
    if (c && c.warnDays) out.push({ t: '折盒裝盒行事曆有 ' + c.warnDays + ' 天人力不夠：到行事曆加人、加時數，或調整每天的折盒、裝盒數量。', page: 'xPackCal', b: '折盒裝盒行事曆' });
    if (c && c.todayFold > 0 && !m.foldToday) out.push({ t: '行事曆今天排了折盒 ' + fmt(c.todayFold) + ' 個，還沒有折盒登記：折完到「折盒」頁登記（記得填人員與起訖時間，才學得到效率）。', page: 'xQuickFold', b: '折盒' });
    if (c && c.todayPack > 0 && !m.gcToday) out.push({ t: '行事曆今天排了裝盒 ' + fmt(c.todayPack) + ' 盒，禮盒換算今天還沒填：到「禮盒換算」填（可以按「從總表帶入」），盒子、袖套的使用會自動記。', page: 'xGiftConv', b: '禮盒換算' });
    if (c && (c.foldDone || c.packDone) === 0 && (c.foldTarget || c.packTarget)) out.push({ t: '行事曆還沒有任何「每天實際」：折完、裝完後到行事曆「每天實際」填，進度與計件才會算。', page: 'xPackCal', b: '折盒裝盒行事曆' });
    return out;
  }

  function render(el) {
    var m = metrics();
    var legend = '<div class="fl-legend"><span><i class="fl-lg fl-lg-auto"></i>已自動連動</span><span><i class="fl-lg fl-lg-semi"></i>半自動（要按按鈕／書籤）</span><span><i class="fl-lg fl-lg-todo"></i>還沒連接（可以連接）</span>' +
      '<span><i class="fl-dot fl-dot-ok"></i>有資料</span><span><i class="fl-dot fl-dot-warn"></i>要注意</span><span><i class="fl-dot fl-dot-none"></i>沒資料</span></div>';
    var steps = nextSteps(m);
    el.innerHTML = '<p class="small" style="margin:0 0 10px">把所有工作排成一張水管圖：<b>每個方塊是一個工作</b>（數字是目前真實資料），<b>每條水管是資料怎麼流到下一步</b>。點方塊看上游、下游和「往下一步」，點水管看連動說明；灰色點線的水管＝<b>還沒連接、可以連接</b>。</p>' +
      X.ui.card('作業水管圖', legend + '<div class="fl-wrap">' + svgHtml(m) + '</div>') +
      '<div class="fl-grid">' + X.ui.card('你點的是…', '<div id="flDetail">' + detailHtml(m) + '</div>') +
      X.ui.card('現在的下一步（依目前資料判斷）', steps.length ? '<ul class="fl-list">' + steps.map(function (s) { return '<li>' + esc(s.t) + ' <button type="button" class="btn primary fl-mini" data-go="' + s.page + '">前往 ' + esc(s.b) + '</button></li>'; }).join('') + '</ul>' : '<p class="small" style="margin:0">目前沒有卡關的項目，流程都在順順流。</p>') + '</div>' +
      X.ui.card('可以連接／往下一步（還沒連的水管）', '<ul class="fl-list">' + todoList() + '</ul><p class="small" style="margin:8px 0 0">這些是目前還要人工做、但資料其實可以自動流過去的地方（灰色點線）。想連哪一條，告訴我，連好之後這張圖會變成綠色。</p>');
    bind(el, m);
  }
  function bind(el, m) {
    if (el._flBound) { el._flM = m; return; }
    el._flBound = true; el._flM = m;
    el.addEventListener('click', function (e) {
      var g = e.target.closest('[data-go]');
      if (g) { go(g.dataset.go); return; }
      var pp = e.target.closest('[data-pipe-pick]');
      if (pp) { sel = { t: 'pipe', id: +pp.dataset.pipePick }; render(el); return; }
      var n = e.target.closest('[data-node]');
      if (n) { sel = sel && sel.t === 'node' && sel.id === n.dataset.node ? null : { t: 'node', id: n.dataset.node }; render(el); return; }
      var pi = e.target.closest('[data-pipe]');
      if (pi) { sel = { t: 'pipe', id: +pi.dataset.pipe }; render(el); }
    });
    el.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-node]')) { e.preventDefault(); e.target.closest('[data-node]').dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  }

  X.registerPage({
    id: 'xFlow', group: 'plan', order: 1, stage: 'ready',
    title: '作業水管圖', sub: '所有工作怎麼串起來：哪些已連動、哪些可以連接、下一步是什麼',
    icon: '<path d="M3 7h6a3 3 0 0 1 3 3v4a3 3 0 0 0 3 3h6"/><circle cx="4" cy="7" r="1.5"/><circle cx="20" cy="17" r="1.5"/>',
    render: function (el) { render(el); },
    _fn: { NODES: NODES, PIPES: PIPES }
  });
})(window.CMSX);
