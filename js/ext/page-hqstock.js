/*
 * 現貨與預購單同步（xHqStock，系統設定）
 * ---------------------------------------------------------------
 * 首頁禮盒、單條的數字來自入口網站（cheeseduke.flowings.app）：
 *   現貨   ＝ 物管駕駛艙「總表」(logistics-console) 的「剩餘庫存 → 現貨」
 *   預購單 ＝ 生產駕駛艙「排單」(bake-console) 的 4 週累計訂單量 － 總表的「今天實際揀貨」（最少 0）
 * 那個網站要用 Google 登入，這裡的 App 不能直接去讀，所以用「書籤」一鍵帶過來：
 *   1. 在入口網站登入（總表或排單頁都可以）
 *   2. 按一下書籤「同步現貨與預購單」→ 書籤在入口網站讀取（只讀，不會改任何東西），
 *      把各品號的數字放進網址的 # 後面（不會送到任何伺服器），再開啟這個 App
 *   3. App 開啟後（登入後）自動把數字存進 db.hqStock，並同步給所有同事
 * 資料：db.hqStock = { date, updatedAt, updatedBy, source, items: { 品號: 現貨 },
 *                      picks: { 品號: 今天實際揀貨 }, orders: { 品號: 4 週累計訂單量 }, ordersAt }
 * 品號對應：禮盒、單條的「品號」要和入口網站的品號一樣；對不到的品號，首頁現貨顯示「—」。
 *
 * 實際銷售（2026-11-04 起）：入口網站「生產駕駛艙 → 訂單」頁的資料（API /api/internal/preorders/processed 的 lines，
 *   每筆有 orderNo、deliveryDate（預訂交貨日）、productCode、productName、quantity）。另一顆書籤讀取後放在網址的 #orders=，
 *   App 登入後存進 db.portalOrders（陣列 { id, no, d（預訂交貨日）, c（品號）, n（品名）, q（數量） }）。
 *   入口網站這份只有「還沒完成」的訂單，出貨過的會從名單消失，所以每次同步時：名單上的更新；名單上沒有、預訂交貨日 ≤ 今天的保留（視為已出貨）；
 *   名單上沒有、預訂交貨日還沒到的刪除（視為取消或改單）。日期一律用預訂交貨日。
 *   X.salesOrders()＝過去訂單匯入（orderHistory）＋這份（同單號已經在過去訂單裡的不重複算），業績儀表板的「實際」用它。
 * 算式在 js/stock-calc.js（giftStock、stockByCode、preorderByCode）。
 */
(function (X, root) {
  'use strict';
  if (!X) return;

  var PENDING_KEY = 'cms_hqstock_pending';
  var PORTAL = 'https://cheeseduke.flowings.app/logistics-console';
  var esc = X.esc;

  // ---------- 網址帶來的資料 ----------
  // 越早收起來越好：先存進 sessionStorage 並把網址的 # 清掉（登入畫面或重新載入都不會弄丟）
  var ORDERS_KEY = 'cms_portal_orders_pending';
  (function stash() {
    var h = String(location.hash || '');
    var m = /^#hqstock=([A-Za-z0-9_-]+)$/.exec(h), m2 = /^#orders=([A-Za-z0-9_-]+)$/.exec(h);
    if (!m && !m2) return;
    try { sessionStorage.setItem(m ? PENDING_KEY : ORDERS_KEY, (m || m2)[1]); } catch (e) {}
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  })();

  function decode(b64) {
    var s = b64.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return JSON.parse(decodeURIComponent(escape(atob(s))));
  }
  // 把 { 品號: 數字 } 整理乾淨：品號格式要對、數字要是 0 到 10 億的有限數字
  function cleanMap(m) {
    var out = {}, n = 0;
    if (!m || typeof m !== 'object') return { map: out, count: 0 };
    Object.keys(m).slice(0, 3000).forEach(function (k) {
      var v = Number(m[k]);
      if (/^[\w.|\-]{1,60}$/.test(k) && Number.isFinite(v) && v >= 0 && v < 1e9) { out[k] = Math.round(v * 100) / 100; n++; }
    });
    return { map: out, count: n };
  }
  function clean(p) {
    if (!p || typeof p !== 'object' || !p.i || typeof p.i !== 'object') throw new Error('資料格式不對');
    var st = cleanMap(p.i);
    if (!st.count) throw new Error('沒有讀到任何現貨數字');
    var pk = cleanMap(p.p), od = cleanMap(p.o);
    var d = /^\d{4}-\d{2}-\d{2}$/.test(String(p.d || '')) ? p.d : '';
    var warn = typeof p.w === 'string' ? p.w.slice(0, 200) : '';
    return { date: d, items: st.map, count: st.count, picks: pk.map, orders: od.map, orderCount: od.count, warn: warn };
  }

  // 登入並載入完成後由 app-shell 呼叫：有待處理的資料就存進系統
  function applyStockPending() {
    var raw = null;
    try { raw = sessionStorage.getItem(PENDING_KEY); } catch (e) {}
    if (!raw) return;
    try { sessionStorage.removeItem(PENDING_KEY); } catch (e) {}
    if (!X.isAdmin() && !(root.CMSAccess && CMSAccess.canOpen('xHqStock'))) {
      X.toast('你沒有「現貨同步」的權限，這次的資料沒有存。');
      return;
    }
    try {
      var c = clean(decode(raw));
      var o = X.ensure('hqStock'), now = Date.now();
      o.date = c.date; o.items = c.items; o.updatedAt = now; o.updatedBy = X.userName();
      o.source = '入口網站：總表（剩餘庫存 現貨、今天實際揀貨）＋排單（4 週累計訂單量）';
      if (c.orderCount) { o.picks = c.picks; o.orders = c.orders; o.ordersAt = now; } // 排單資料這次沒讀到就保留上次的
      if (!X.save()) throw new Error('儲存失敗');
      X.toast('已更新：現貨 ' + c.count + ' 個品號' + (c.orderCount ? '、預購單 ' + c.orderCount + ' 個品號' : '') + (c.date ? '（總表日期 ' + c.date + '）' : '') + (c.warn ? '。注意：' + c.warn : ''));
      if (typeof root.render === 'function') { try { root.render(); } catch (e) {} }
      var cur = document.querySelector('#nav .navbtn[data-page="xHqStock"]');
      if (cur) cur.click();
    } catch (e) {
      X.toast('入口網站資料讀取失敗：' + e.message);
    }
  }

  // ---------- 實際銷售：入口網站「訂單」----------
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  function cleanOrders(p) {
    if (!p || !Array.isArray(p.l)) throw new Error('資料格式不對');
    var out = [], seen = {}, bad = 0;
    p.l.slice(0, 30000).forEach(function (a) {
      if (!Array.isArray(a)) { bad++; return; }
      var no = String(a[0] == null ? '' : a[0]).trim(), d = String(a[1] || ''), c = String(a[2] == null ? '' : a[2]).trim(), q = Number(a[3]);
      if (!no || no.length > 60 || !DATE_RE.test(d) || !/^[\w.|\-]{1,60}$/.test(c) || !(q > 0) || q >= 1e6) { bad++; return; }
      var k = no + '|' + c, n = (seen[k] = (seen[k] || 0) + 1);
      out.push({ id: k + '|' + n, no: no, d: d, c: c, n: String(a[4] == null ? '' : a[4]).slice(0, 40), q: Math.round(q * 100) / 100 });
    });
    if (!out.length) throw new Error('沒有讀到任何訂單');
    return { lines: out, bad: bad };
  }
  // 新名單更新舊資料：名單上有的用新的；名單上沒有、預訂交貨日 ≤ 今天的保留（視為已出貨）；沒有、預訂交貨日還沒到的刪除（取消或改單）
  function mergeOrders(prev, fresh, today) {
    var have = {};
    fresh.forEach(function (x) { have[x.id] = true; });
    var kept = (prev || []).filter(function (x) { return x && !have[x.id] && x.d <= today; });
    return fresh.concat(kept);
  }
  function applyOrdersPending() {
    var raw = null;
    try { raw = sessionStorage.getItem(ORDERS_KEY); } catch (e) {}
    if (!raw) return;
    try { sessionStorage.removeItem(ORDERS_KEY); } catch (e) {}
    if (!X.isAdmin() && !(root.CMSAccess && CMSAccess.canOpen('xHqStock'))) {
      X.toast('你沒有「入口網站同步」的權限，這次的訂單沒有存。');
      return;
    }
    try {
      var c = cleanOrders(decode(raw)), list = X.ensure('portalOrders'), before = list.length, today = X.today();
      var merged = mergeOrders(list, c.lines, today);
      list.length = 0;
      merged.forEach(function (x) { list.push(x); });
      var o = X.ensure('hqStock'), now = Date.now();
      o.salesAt = now; o.salesBy = X.userName(); o.salesCount = c.lines.length;
      if (!X.save()) throw new Error('儲存失敗');
      var kept = merged.length - c.lines.length;
      X.toast('已更新實際銷售：入口網站 ' + c.lines.length + ' 筆訂單明細' + (kept > 0 ? '，另保留已出貨的 ' + kept + ' 筆' : '') + (c.bad ? '（' + c.bad + ' 筆格式不對略過）' : '') + '，共 ' + merged.length + ' 筆');
      if (typeof root.render === 'function') { try { root.render(); } catch (e) {} }
      var cur = document.querySelector('#nav .navbtn[data-page="xHqStock"]');
      if (cur) cur.click();
    } catch (e) {
      X.toast('入口網站訂單讀取失敗：' + e.message);
    }
  }
  function applyPending() { applyStockPending(); applyOrdersPending(); }

  // 業績儀表板用的實際銷售＝過去訂單匯入＋入口網站訂單（同單號已經在過去訂單裡的不重複算），日期用預訂交貨日
  function salesOrders() {
    var hist = X.orders(), pl = X.get('portalOrders');
    if (!pl.length) return hist;
    var inHist = {};
    hist.forEach(function (r) { if (r) { if (r.sourceOrderNo) inHist[String(r.sourceOrderNo)] = true; if (r.orderNo) inHist[String(r.orderNo)] = true; } });
    var rows = hist.slice();
    pl.forEach(function (x) {
      if (!x) return;
      var src = String(x.no).replace(/-\d{8}$/, '');
      if (inHist[src] || inHist[x.no]) return;
      rows.push({ id: 'P' + x.id, date: x.d, orderNo: x.no, sourceOrderNo: src, productCode: x.c, name: x.n, customer: '', channel: '', qty: x.q, orderDepartment: '', department: '' });
    });
    return rows;
  }
  X.salesOrders = salesOrders;

  // ---------- 書籤 ----------
  function bookmarklet() {
    var app = location.origin + location.pathname;
    // 現貨、今天實際揀貨：logistics-console 的 hq-ledger（日期優先用頁面上選的日期，找不到就用今天）
    // 4 週累計訂單量：bake-console 的 cockpit（products[].demand.actualTotal）；這支讀不到時只同步現貨，並在 App 提醒
    // 失敗時把網址、狀態與回應內容顯示出來，方便找原因
    var code = "(async()=>{" +
      "if(location.hostname.indexOf('flowings.app')<0){if(confirm('這顆書籤要在「入口網站」的頁面按，你現在在別的網站。\\n\\n要現在打開入口網站嗎？打開後請登入，再按一次這顆書籤。'))window.open('https://cheeseduke.flowings.app/logistics-console','_blank');return}" +
      "var u='';try{var p=function(n){return String(n).padStart(2,'0')},d=new Date(),ds=d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()),pk=document.querySelector('input[type=date]');" +
      "if(pk&&/^\\d{4}-\\d{2}-\\d{2}$/.test(pk.value))ds=pk.value;" +
      "u=location.origin+'/api/internal/logistics-console/hq-ledger?date='+ds;" +
      "var r=await fetch(u,{credentials:'include',headers:{Accept:'application/json'}});" +
      "if(!r.ok){var tx='';try{tx=(await r.text()).slice(0,200)}catch(e){}throw new Error('HTTP '+r.status+'\\n網址：'+u+'\\n回應：'+tx)}" +
      "var j=await r.json(),it={},pc={};(j.rows||[]).forEach(function(x){var s=x.row&&x.row.closing&&x.row.closing.stock;if(x.code&&typeof s==='number')it[x.code]=s;var a=x.row&&x.row.actualPick;if(x.code&&typeof a==='number')pc[x.code]=a});" +
      "if(!Object.keys(it).length)throw new Error('總表沒有資料（'+ds+'）');" +
      "var od={},w='';try{var u2=location.origin+'/api/internal/bake-console/cockpit',r2=await fetch(u2,{credentials:'include',headers:{Accept:'application/json'}});" +
      "if(!r2.ok)throw new Error('排單頁 HTTP '+r2.status);var j2=await r2.json();((j2.cockpit&&j2.cockpit.products)||[]).forEach(function(x){var t=x.demand&&x.demand.actualTotal;if(x.code&&typeof t==='number')od[x.code]=t});" +
      "if(!Object.keys(od).length)throw new Error('排單頁沒有訂單資料')}catch(e2){w='預購單沒有更新（'+e2.message+'）'}" +
      "var b=btoa(unescape(encodeURIComponent(JSON.stringify({d:j.date||ds,i:it,p:pc,o:od,w:w})))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');" +
      "location.href='" + app + "#hqstock='+b}catch(e){alert('讀取入口網站失敗：'+e.message+'\\n\\n請確認已經登入入口網站，並且在總表或排單頁面按這個書籤')}})()";
    return 'javascript:' + encodeURIComponent(code);
  }

  // 實際銷售書籤：只讀入口網站「訂單」頁用的 API，把每筆明細 [單號, 預訂交貨日, 品號, 數量, 品名] 放進網址的 #orders=
  function ordersBookmarklet() {
    var app = location.origin + location.pathname;
    var code = "(async()=>{" +
      "if(location.hostname.indexOf('flowings.app')<0){if(confirm('這顆書籤要在「入口網站」的頁面按，你現在在別的網站。\\n\\n要現在打開入口網站嗎？打開後請登入，再按一次這顆書籤。'))window.open('https://cheeseduke.flowings.app/bake-console/dashboard','_blank');return}" +
      "try{var u=location.origin+'/api/internal/preorders/processed';" +
      "var r=await fetch(u,{credentials:'include',headers:{Accept:'application/json'}});" +
      "if(!r.ok){var tx='';try{tx=(await r.text()).slice(0,200)}catch(e){}throw new Error('HTTP '+r.status+'\\n網址：'+u+'\\n回應：'+tx)}" +
      "var j=await r.json(),L=(j.lines||[]).map(function(x){return [x.orderNo,x.deliveryDate,x.productCode,x.quantity,String(x.productName||'').slice(0,20)]}).filter(function(a){return a[0]&&a[1]&&a[2]&&a[3]>0});" +
      "if(!L.length)throw new Error('訂單頁沒有資料');" +
      "var b=btoa(unescape(encodeURIComponent(JSON.stringify({l:L})))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');" +
      "location.href='" + app + "#orders='+b}catch(e){alert('讀取入口網站訂單失敗：'+e.message+'\\n\\n請確認已經登入入口網站，並且在「生產駕駛艙」頁面按這個書籤')}})()";
    return 'javascript:' + encodeURIComponent(code);
  }

  // ---------- 畫面 ----------
  function has(map, code) { return map && Object.prototype.hasOwnProperty.call(map, code); }
  function stockOf(code) { var o = X.get('hqStock'); return has(o && o.items, code) ? o.items[code] : null; }

  // ---------- 自動同步（入口網站 API，由雲端後端排程；管理員可以按「立即同步」）----------
  // 雲端後端每 30 分鐘讀 /api/export/daily-summary，把總表的期末現貨、實際揀貨寫進 hqStock（排單 4 週累計訂單量、訂單不在這支 API，仍用書籤）
  function apiMsg(j) {
    if (!j) return '';
    if (j.ok) return '成功：現貨 ' + j.count + ' 個品號（' + j.date + (j.status === 'open' ? '，該日還沒鎖帳' : '') + '）' + (j.warn ? '；' + j.warn : '');
    return '失敗：' + (j.message || j.error || '不明原因');
  }
  function paintApi(box, j, err) {
    var last = j && j.last, ok = last && last.ok;
    var kp = err ? X.ui.banner('bad', '讀取自動同步狀態失敗：' + esc(err)) : X.ui.kpis([
      { label: '金鑰', value: j.hasKey ? '已設定' : '還沒設定', tone: j.hasKey ? 'ok' : 'warn' },
      { label: '自動排程', value: j.hasTrigger ? '每 30 分鐘' : '還沒建立', tone: j.hasTrigger ? 'ok' : 'warn' },
      { label: '上次同步', value: last ? X.fmtTime(last.at) : '還沒有', tone: last ? (ok ? 'ok' : 'bad') : 'muted', sub: last ? apiMsg(last) : '' }
    ]);
    var setup = (!err && (!j.hasKey || !j.hasTrigger)) ? X.ui.banner('warn', '還沒完成設定：到雲端後端的 Apps Script 專案 → 專案設定 → <b>指令碼屬性</b>，新增 <b>PORTAL_API_KEY</b>（入口網站的 API 金鑰，只放這裡，不要貼到聊天或文件），然後在編輯器執行一次 <b>setupHqSync</b>（會建立每 30 分鐘的排程並立刻同步一次）。') : '';
    box.innerHTML = X.ui.card('自動同步（入口網站 API）', kp + setup +
      '<p class="small" style="margin:8px 0 0">自動帶入：<b>現貨</b>（總表期末現貨）、<b>今天實際揀貨</b>。<b>排單的 4 週累計訂單量</b>與<b>實際銷售訂單</b>不在這支 API，仍然用下面的書籤同步；自動同步會保留書籤帶進來的那些資料。總表當天還沒鎖帳時數字是即時的，會隨時間變。</p>',
      err ? '' : '<button type="button" class="btn primary" data-act="xhq-sync" style="min-height:34px">立即同步現貨</button>');
  }
  function loadApi(el, runNow) {
    var box = el.querySelector('#xhqApi');
    if (!box || !X.isAdmin() || !root.CMSAuth || !CMSAuth.api) return;
    box.innerHTML = X.ui.card('自動同步（入口網站 API）', '<p class="small">' + (runNow ? '同步中…' : '讀取狀態中…') + '</p>');
    CMSAuth.api(runNow ? 'hqSync' : 'hqSyncStatus', {}).then(function (j) {
      paintApi(box, j, '');
      if (runNow) {
        X.toast(j.ran ? (j.ran.ok ? '已同步：' + apiMsg(j.ran) : '同步失敗：' + (j.ran.message || j.ran.error)) : '已更新狀態');
        if (j.ran && j.ran.ok && root.CMSCloud && CMSCloud.syncNow) CMSCloud.syncNow().then(function () { render(el); }).catch(function () { render(el); });
      }
    }).catch(function (e) { paintApi(box, null, e && e.message || String(e)); });
  }

  function render(el) {
    var o = X.get('hqStock'), got = o && o.items && Object.keys(o.items).length, hasOrders = o && o.orders && Object.keys(o.orders).length;
    var prods = (X.products ? X.products() : []).filter(function (p) { return p && p.code; });
    var gifts = prods.filter(function (p) { return String(p.category || '').trim() !== '單條'; });
    var singles = prods.filter(function (p) { return String(p.category || '').trim() === '單條'; });
    function tab(list) {
      return X.ui.table([
        { label: '品號', render: function (p) { return esc(p.code); } },
        { label: '品名', render: function (p) { return esc(p.name || ''); } },
        { label: '現貨（總表）', render: function (p) { var v = stockOf(p.code); return v == null ? '<span class="small">總表沒有這個品號</span>' : '<b>' + esc(v) + '</b>'; } },
        { label: '4 週累計訂單量（排單）', render: function (p) { return has(o && o.orders, p.code) ? esc(o.orders[p.code]) : '<span class="small">—</span>'; } },
        { label: '今天實際揀貨（總表）', render: function (p) { return has(o && o.picks, p.code) ? esc(o.picks[p.code]) : '<span class="small">—</span>'; } },
        { label: '預購單', render: function (p) { var v = root.CMSStock && CMSStock.preorderByCode(p.code); return v == null ? '<span class="small">—</span>' : '<b>' + esc(v) + '</b>'; } }
      ], list, { empty: '沒有資料' });
    }
    var pl = X.get('portalOrders'), dts = pl.map(function (x) { return x.d; }).sort(), ords = {};
    pl.forEach(function (x) { ords[x.no] = true; });
    var salesHtml = X.ui.card('同步實際銷售（入口網站「訂單」）',
      X.ui.kpis([
        { label: '上次同步', value: o && o.salesAt ? X.fmtTime(o.salesAt) : '還沒同步過', tone: o && o.salesAt ? 'ok' : 'warn', sub: o && o.salesBy || '' },
        { label: '訂單', value: Object.keys(ords).length + ' 張', tone: 'info', sub: pl.length + ' 筆明細' },
        { label: '預訂交貨日範圍', value: dts.length ? dts[0].slice(5) + '～' + dts[dts.length - 1].slice(5) : '—', tone: 'muted', sub: dts.length ? dts[0].slice(0, 4) + '～' + dts[dts.length - 1].slice(0, 4) : '' }
      ]) +
      '<ol style="margin:12px 0 0;padding-left:20px;line-height:2">' +
      '<li>把這顆按鈕<b>拖曳到瀏覽器的書籤列</b>（和下面現貨的書籤是不同的一顆）：<br><a class="btn primary" id="xhqBm2" style="display:inline-block;margin:6px 0;text-decoration:none;cursor:grab">同步實際銷售訂單</a></li>' +
      '<li>打開<a href="https://cheeseduke.flowings.app/bake-console/dashboard" target="_blank" rel="noopener">入口網站的生產駕駛艙</a>並登入，切到「訂單」頁。</li>' +
      '<li>在<b>入口網站的頁面上</b>按書籤列的「同步實際銷售訂單」（<b>不要在這個 App 裡按</b>，在 App 按會出現 HTTP 404）→ 會自動回到這個 App，存好並同步給大家。</li></ol>' +
      '<p class="small" style="margin:8px 0 0">日期用<b>預訂交貨日</b>算在哪一週。入口網站這份只有還沒完成的訂單，出貨過的會從名單消失，所以：名單上有的更新；名單上沒有、預訂交貨日已經到了或過了的保留（視為已出貨）；名單上沒有、預訂交貨日還沒到的刪除（視為取消或改單）。同單號已經在「過去訂單」匯入的不會重複算。業績儀表板的「實際」用這份加上過去訂單。</p>');
    var html = '<div id="xhqApi"></div>' + salesHtml + X.ui.banner('info', '首頁的<b>現貨</b>＝入口網站「總表」的「剩餘庫存 → 現貨」；<b>預購單</b>＝「排單」的 4 週累計訂單量 － 總表「今天實際揀貨」（最少 0）。入口網站要 Google 登入，所以用下面的書籤一鍵帶過來，不用抄數字。');
    html += X.ui.kpis([
      { label: '上次更新', value: got ? X.fmtTime(o.updatedAt) : '還沒同步過', tone: got ? 'ok' : 'warn', sub: got ? (o.updatedBy || '') : '' },
      { label: '總表日期', value: got && o.date ? o.date : '—', tone: 'info' },
      { label: '現貨品號數', value: got ? Object.keys(o.items).length + ' 個' : '0', tone: 'muted' },
      { label: '預購單資料', value: hasOrders ? Object.keys(o.orders).length + ' 個品號' : '還沒有', tone: hasOrders ? 'ok' : 'warn', sub: hasOrders ? '' : '沒有時首頁預購單暫用原本的檔期需求' }
    ]);
    html += X.ui.card('書籤同步（備援；排單的 4 週累計訂單量要用這個）',
      '<ol style="margin:0;padding-left:20px;line-height:2">' +
      '<li>第一次：把這顆按鈕<b>拖曳到瀏覽器的書籤列</b>（電腦版 Chrome／Edge 按 Ctrl+Shift+B 可以顯示書籤列）；如果書籤列已經有舊的「同步現貨到包材系統」，請先刪掉：<br>' +
      '<a class="btn primary" id="xhqBm" style="display:inline-block;margin:6px 0;text-decoration:none;cursor:grab">同步現貨與預購單</a></li>' +
      '<li>打開<a href="' + PORTAL + '" target="_blank" rel="noopener">入口網站的總表</a>並登入（用 Google 登入），等表格出現（排單頁也可以）。</li>' +
      '<li>按書籤列的「同步現貨與預購單」→ 會回到這個 App，自動存好並同步給大家，畫面右下角會顯示「已更新」。</li></ol>' +
      '<p class="small" style="margin:8px 0 0">書籤只在入口網站讀資料（只讀，不會改動入口網站的任何資料），數字放在網址 # 後面，不會傳給任何伺服器。數字是「按書籤當下」的，要最新就再按一次。手機沒有書籤列時，請用電腦操作。</p>');
    html += X.ui.card('禮盒（' + gifts.length + ' 項）', tab(gifts));
    html += X.ui.card('單條（' + singles.length + ' 項）', tab(singles));
    el.innerHTML = html;
    loadApi(el, false);
    el.onclick = function (e) { var b = e.target && e.target.closest && e.target.closest('[data-act="xhq-sync"]'); if (b) loadApi(el, true); };
    [['#xhqBm', bookmarklet], ['#xhqBm2', ordersBookmarklet]].forEach(function (x) {
      var b = el.querySelector(x[0]);
      if (!b) return;
      b.setAttribute('href', x[1]());
      b.addEventListener('click', function (e) { e.preventDefault(); X.toast('請把這顆按鈕「拖曳」到書籤列，不是在這裡按。'); });
    });
  }

  // ---------- 首頁：現貨更新時間＋「立即讀取現貨」按鈕（單條、禮盒兩個分頁上方）----------
  var homeBusy = false;
  function homeBarHtml() {
    var o = X.get('hqStock') || {}, at = o.updatedAt, api = !!o.apiAt;
    var ago = '';
    if (at) { var m = Math.max(0, Math.round((Date.now() - Number(at)) / 60000)); ago = m < 1 ? '剛剛' : m < 60 ? m + ' 分鐘前' : m < 1440 ? Math.floor(m / 60) + ' 小時前' : Math.floor(m / 1440) + ' 天前'; }
    var stale = at && Date.now() - Number(at) > 3 * 3600000;
    return '<span class="small" style="color:' + (!at || stale ? 'var(--warn,#b45309)' : 'inherit') + '">現貨（入口網站總表）：' +
      (at ? esc(ago) + '更新（' + esc(X.fmtTime(Number(at))) + '，' + (api ? 'API' : '書籤') + '）' : '還沒同步過') + '</span>' +
      (X.isAdmin() ? ' <button type="button" class="btn primary" data-act="home-hq-sync" style="min-height:32px;padding:4px 12px"' + (homeBusy ? ' disabled' : '') + '>' + (homeBusy ? '讀取中…' : '立即讀取現貨') + '</button>' : '');
  }
  function paintHomeBar() {
    ['single', 'gift'].forEach(function (k) {
      var panel = document.querySelector('.home-table-panel[data-home-panel="' + k + '"]');
      if (!panel) return;
      var bar = panel.querySelector('.home-hq-bar');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'home-hq-bar';
        bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0 8px';
        var wrap = panel.querySelector('.tablewrap');
        if (!wrap) return;
        wrap.parentNode.insertBefore(bar, wrap);
      }
      bar.innerHTML = homeBarHtml();
    });
  }
  function homeSync() {
    if (homeBusy || !X.isAdmin() || !root.CMSAuth || !CMSAuth.api) return;
    homeBusy = true; paintHomeBar();
    function done() { homeBusy = false; if (typeof root.renderDashboard === 'function') { try { root.renderDashboard(); } catch (e) {} } paintHomeBar(); }
    CMSAuth.api('hqSync', {}).then(function (j) {
      var r = j && j.ran;
      X.toast(r ? (r.ok ? '已讀取現貨：' + apiMsg(r) : '讀取失敗：' + (r.message || r.error || '不明原因')) : '沒有執行同步（可能金鑰或排程還沒設定）');
      if (r && r.ok && root.CMSCloud && CMSCloud.syncNow) CMSCloud.syncNow().then(done, done); else done();
    }).catch(function (e) { X.toast('讀取失敗：' + (e && e.message || e)); done(); });
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-act="home-hq-sync"]')) homeSync(); });
  window.addEventListener('load', function () {
    if (typeof root.renderDashboard === 'function' && !root.renderDashboard.__cmsxHqBar) {
      var original = root.renderDashboard;
      var wrapped = function () {
        var r = original.apply(this, arguments);
        try { paintHomeBar(); } catch (e) {}
        return r;
      };
      wrapped.__cmsxHqBar = true;
      // 與 home-dash.js 的包裝疊在一起：保留它設的旗標
      Object.keys(original).forEach(function (k) { wrapped[k] = original[k]; });
      root.renderDashboard = wrapped;
    }
  });

  X.registerPage({
    id: 'xHqStock', group: 'system', order: 4, stage: 'ready',
    title: '入口網站同步', sub: '從入口網站帶入現貨、預購單、實際銷售（訂單）',
    icon: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/>',
    render: function (el) { render(el); }
  });

  root.CMSHqStock = { applyPending: applyPending, stockOf: stockOf, salesOrders: salesOrders, _clean: clean, _decode: decode, _cleanOrders: cleanOrders, _mergeOrders: mergeOrders };
})(window.CMSX, window);
