/*
 * 庫存與禮盒數量的算法（2026-10-14 起）
 * ---------------------------------------------------------------
 * 包材庫存＝「初始庫存＋快速輸入」（首頁的每日折盒統計已取消；2026-10-15 起「裝盒回報」頁也取消，不再算進庫存）：
 *   未折盒＝初始庫存（未折盒）＋快速輸入（進貨）－快速輸入（進貨NG）－快速輸入（折盒）－快速輸入（折盒NG）
 *   已折盒＝初始庫存（已折盒）＋快速輸入（折盒）－快速輸入（使用）－快速輸入（使用NG）
 *   總庫存＝未折盒＋已折盒
 * 已撤銷的快速輸入不算。以前的裝盒回報紀錄（packRecords）保留在資料裡，但不再扣庫存。
 * 停用前的舊「每日折盒統計」累計也併進起點（正式資料停用時都是 0，只是保險，避免切換時庫存跳動）。
 * 首頁「包材庫存」、盤點的帳面數、開檔檢查的低水位都用這裡的數字
 * （原系統 materialLiveInventory 與新功能 CMSX.materialStock 都改呼叫 CMSStock.material）。
 *
 * 禮盒（首頁「禮盒品項」）：
 *   包裝需求＝現貨＋待進貨－預購單（預扣單）－銷售預估
 *   現貨：入口網站「總表」的剩餘庫存現貨，用品號對應（「現貨同步」頁一鍵帶入）；還沒同步或總表沒有這個品號時當 0、畫面顯示「—」
 *   待進貨：先當 0
 *   預購單：入口網站「排單」的 4 週累計訂單量 － 總表「今天實際揀貨」（最少 0，品號對應，「現貨同步」頁一鍵帶入）；還沒同步過時暫用舊的「檔期需求」盒數
 *   銷售預估：「業績預估」頁這個禮盒所有日期、所有部門的預估盒數合計；如果在首頁禮盒表底下的「銷售預估調整」填了調整後預估（db.giftAdjust），沒選時間區間時改用調整後的數字
 *   時間區間（首頁禮盒表頭「預購單」「銷售預估」下面各自選，2026-11-12 起，只影響首頁禮盒表，不影響包材「待裝盒」）：選了區間（起、迄可只填一邊）時——
 *     預購單＝入口網站訂單（portalOrders）裡預訂交貨日落在區間內的數量（品號對應，含已出貨的；還沒同步過訂單時顯示「—」）
 *     銷售預估＝業績預估裡「週區間和選的區間有重疊」的那幾週（整週都算）所有部門的預估盒數；沒填日期的週不算
 *     包裝需求＝現貨＋待進貨－這個區間的預購單－這個區間的銷售預估
 * 包材「已裝盒」＝本期上架各禮盒現貨 × 配方用量的合計（沒有任何禮盒有現貨資料時顯示「—」）
 * 單條「已裝盒」＝各禮盒現貨 × 配方裡這個單條的用量（單條內容物）的合計（沒有任何含這個單條的禮盒有現貨資料時顯示「—」）
 * 包材「待裝盒」＝本期上架各禮盒還要再裝的盒數（包裝需求為負數時的絕對值）× 配方用量的合計（2026-10-15 起，取代原本的檔期需求 × 配方）
 */
(function (root) {
  'use strict';

  function getDb() { try { return db; } catch (e) { return null; } } // 原系統的全域資料，載入完成後才有
  function num(v) { var n = Number(v); return Number.isFinite(n) ? n : 0; }
  function round2(v) { return Math.round(num(v) * 100) / 100; }
  function same(a, b) { return String(a) === String(b); }
  function arr(d, k) { return d && Array.isArray(d[k]) ? d[k] : []; }

  // 包材的初始庫存（同一包材有多筆時取第一筆；和原系統相同）
  function initialOf(d, mid) {
    return arr(d, 'initialStock').find(function (x) { return x && same(x.itemId, mid) && (!x.itemType || x.itemType === 'material'); }) || {};
  }

  // 舊「每日折盒統計」（2026-10-14 停用、不再新增）的累計，併進起點，避免切換算法時庫存跳動；
  // 算法同舊版 foldingTotalsForMaterial。還沒更新的舊版裝置晚寫進來的折盒資料也會算到。
  function legacyFolding(d, mid) {
    var t = { unfolded: 0, folded: 0 };
    arr(d, 'foldingArchive').concat(arr(d, 'foldingRecords')).forEach(function (r) {
      if (!r || !same(r.materialId || r.itemId || '', mid)) return;
      t.unfolded = round2(t.unfolded + num(r.incoming) - num(r.folded) - num(r.ng));
      t.folded = round2(t.folded + num(r.folded) - num(r.usage) - num(r.otherNg));
    });
    return t;
  }

  // 共用未折盒（db.materialPools）：同一個實體包材分成幾筆（例如共用袖套盒（費雪）、共用袖套盒（蛋捲），品號都是 OPK029），
  // 這幾筆共用同一份「未折盒」：各筆的初始未折盒＋進貨－折盒－折盒NG 全部加在一起，折任何一筆、進貨到任何一筆，每一筆顯示的未折盒都一樣。已折盒、使用各算各的。
  // 還沒建立過（materialPoolsSeeded 沒設、也沒有任何一組）時，名稱對得上的「共用袖套盒（費雪）」「共用袖套盒（蛋捲）」先當一組（page-floor.js 的 seedPools 會正式寫進資料）。
  function defaultPools(d) {
    var mats = arr(d, 'materials').filter(function (m) { return m && m.status !== 'archived'; });
    var find = function (key) { var hit = mats.filter(function (m) { var n = String(m.name || ''); return n.indexOf('共用袖套盒') >= 0 && n.indexOf(key) >= 0 && !/內襯|隔板|廢雪/.test(n); }); return hit.length === 1 ? hit[0] : null; };
    var a = find('費雪'), b = find('蛋捲');
    // 另外建了一個叫「共用袖套盒」的總包材（名稱就是這五個字）：也放進同一組，折費雪、蛋捲的已折盒增加時，統一扣它的未折盒
    var gen = mats.filter(function (m) { return String(m.name || '').replace(/\s/g, '') === '共用袖套盒'; });
    gen = gen.length === 1 ? gen[0] : null;
    return a && b ? [{ materialIds: [a.id, b.id].concat(gen ? [gen.id] : []), active: true }] : [];
  }
  function poolIds(d, mid) {
    var pools = arr(d, 'materialPools');
    if (!pools.length && !d.materialPoolsSeeded) pools = defaultPools(d);
    for (var i = 0; i < pools.length; i++) {
      var p = pools[i];
      if (p && p.active !== false && Array.isArray(p.materialIds) && p.materialIds.length > 1 && p.materialIds.some(function (x) { return same(x, mid); })) return p.materialIds;
    }
    return null;
  }
  // 這一組裡的「總包材」（名稱就是「共用袖套盒」）：有的話，未折盒只在它身上顯示與計算，其他筆（費雪、蛋捲）只有已折盒
  function sourceOf(d, ids) {
    var mats = arr(d, 'materials');
    for (var i = 0; i < ids.length; i++) {
      var m = mats.find(function (x) { return x && same(x.id, ids[i]); });
      if (m && String(m.name || '').replace(/\s/g, '') === '共用袖套盒') return ids[i];
    }
    return null;
  }
  // 包材目前庫存：{ total, unfolded, folded, parts }（parts 是各來源的合計，給說明與檢查用）
  // 有共用未折盒的包材：沒有總包材時，各筆 unfolded 都是整組合計；有總包材（共用袖套盒）時，只有總包材有未折盒（整組合計），
  // 其他筆 unfolded＝0、hideUnfolded＝true（畫面顯示「—」），總庫存＝自己的已折盒；折這些筆的已折盒增加，就扣總包材的未折盒
  function material(mid) {
    var r = materialRaw(mid), d = getDb(), ids = d ? poolIds(d, mid) : null;
    if (ids) {
      var u = 0, src = sourceOf(d, ids);
      ids.forEach(function (id) { u += materialRaw(id).unfolded; });
      r.ownUnfolded = r.unfolded; r.pooled = ids.slice(); r.source = src;
      if (src && !same(src, mid)) { r.unfolded = 0; r.hideUnfolded = true; }
      else r.unfolded = round2(u);
      r.total = round2(r.unfolded + r.folded);
    }
    return r;
  }
  function materialRaw(mid) {
    var d = getDb();
    var parts = { initUnfolded: 0, initFolded: 0, legacyUnfolded: 0, legacyFolded: 0, in: 0, inNg: 0, fold: 0, foldNg: 0, use: 0, useNg: 0 };
    if (!d) return { total: 0, unfolded: 0, folded: 0, parts: parts };
    var init = initialOf(d, mid);
    parts.initUnfolded = num(init.unfolded);
    parts.initFolded = num(init.folded);
    var lf = legacyFolding(d, mid);
    parts.legacyUnfolded = lf.unfolded;
    parts.legacyFolded = lf.folded;
    arr(d, 'movements').forEach(function (m) {
      if (!m || m.voided || !same(m.materialId, mid)) return;
      var q = Math.max(0, num(m.qty));
      if (m.type in parts) parts[m.type] = round2(parts[m.type] + q);
    });
    var unfolded = round2(parts.initUnfolded + parts.legacyUnfolded + parts.in - parts.inNg - parts.fold - parts.foldNg);
    var folded = round2(parts.initFolded + parts.legacyFolded + parts.fold - parts.use - parts.useNg);
    return { total: round2(unfolded + folded), unfolded: unfolded, folded: folded, parts: parts };
  }

  // ---------- 禮盒 ----------
  function productById(d, pid) { return arr(d, 'products').find(function (p) { return p && same(p.id, pid); }) || null; }

  // 現貨：入口網站「總表」的剩餘庫存現貨（用品號對應，見 ext/page-hqstock.js 的「現貨同步」）；
  // 還沒同步過、或總表沒有這個品號時回傳 null（畫面顯示「—」、公式當 0）
  function stockByCode(code) {
    var d = getDb(), o = d && d.hqStock, c = String(code == null ? '' : code).trim();
    if (!c || !o || !o.items || typeof o.items !== 'object' || !Object.prototype.hasOwnProperty.call(o.items, c)) return null;
    var v = Number(o.items[c]);
    return Number.isFinite(v) ? v : null;
  }
  function giftStock(pid) { var p = productById(getDb(), pid); return p ? stockByCode(p.code) : null; }
  // 待進貨：先當 0
  function giftIncoming(pid) { return 0; }
  // 預購單（預扣單）＝入口網站「排單」的 4 週累計訂單量 － 總表「今天實際揀貨」，最少 0（用品號對應，見 ext/page-hqstock.js）；
  // 還沒同步過預購單資料時回傳 null；同步過但這個品號沒有訂單就是 0
  function preorderByCode(code) {
    var d = getDb(), o = d && d.hqStock, c = String(code == null ? '' : code).trim();
    if (!c || !o || !o.orders || typeof o.orders !== 'object' || !Object.keys(o.orders).length) return null;
    var has = function (m) { return m && typeof m === 'object' && Object.prototype.hasOwnProperty.call(m, c); };
    var orders = has(o.orders) ? num(o.orders[c]) : 0, pick = has(o.picks) ? num(o.picks[c]) : 0;
    return round2(Math.max(0, orders - pick));
  }
  // 禮盒預購單：同步過入口網站資料就用上面的算法；還沒同步過時暫時用「檔期需求」的盒數合計（檔期需求頁已移除，只剩舊資料）
  // range＝{ from, to }（YYYY-MM-DD，可只填一邊）：只算入口網站訂單預訂交貨日在區間內的量；還沒同步過訂單回傳 null
  function inRange(date, range) { var t = String(date || '').slice(0, 10); return !!t && (!range.from || t >= range.from) && (!range.to || t <= range.to); }
  function hasRange(range) { return !!(range && (range.from || range.to)); }
  function giftPreorder(pid, range) {
    var d = getDb(), p = productById(d, pid);
    if (hasRange(range)) {
      var po = arr(d, 'portalOrders'), c = p ? String(p.code == null ? '' : p.code).trim() : '';
      if (!po.length || !c) return po.length ? 0 : null;
      return round2(po.filter(function (o) { return o && String(o.c == null ? '' : o.c).trim() === c && inRange(o.d, range); }).reduce(function (t, o) { return t + num(o.q); }, 0));
    }
    var fromPortal = p ? preorderByCode(p.code) : null;
    if (fromPortal != null) return fromPortal;
    return round2(arr(d, 'campaigns').filter(function (c) { return c && same(c.productId, pid); })
      .reduce(function (s, c) { return s + num(c.qty); }, 0));
  }
  // 銷售預估：「業績預估」頁這個禮盒所有日期、所有部門的預估盒數合計
  // 找資料的方式和業績預估頁相同：品號，沒有品號用禮盒 id
  // 「銷售預估調整」（首頁禮盒表底下，db.giftAdjust）：這個檔期這個禮盒有填調整後預估時，沒選時間區間的銷售預估改用調整後的數字（業績預估頁本身不動）
  function giftAdjustOf(pid) {
    var d = getDb(), sid = '';
    try { var a = window.CMSX && CMSX.activeSeason && CMSX.activeSeason(); sid = a ? String(a.id || '') : ''; } catch (e) {}
    var f = arr(d, 'giftAdjust').filter(function (x) { return x && same(x.productId, pid) && String(x.seasonId || '') === sid && x.qty != null && x.qty !== '' && Number.isFinite(Number(x.qty)); });
    return f.length ? f[f.length - 1] : null;
  }
  // 銷售預估：選了時間區間＝業績預估在區間內的合計；沒選區間＝① 手動填的「調整後預估」→ ② 自動計算（進單量＋預估量＋去年同一區間，db.giftForecastMode 不是 'plan'）→ ③ 業績預估原數字
  function giftAutoOn() { var d = getDb(); return !(d && d.giftForecastMode === 'plan'); }
  // 蛋捲禮盒由代工廠協助折盒、裝盒、直接送到台北門市（京站、A11）的量，不用我們折、裝：銷售預估（首頁包裝需求、待裝盒、還需折盒）要扣掉。
  // 只扣蛋捲禮盒（名稱有「蛋捲」）；手動填的「調整後預估」不扣（那是你自己定的數字）；設定同「折盒裝盒行事曆」的「蛋捲扣掉直送門市」（packCal.params.direct，預設開）
  var DIRECT_DEPTS = ['jingzhan', 'a11'];
  function directOn() { var d = getDb(), pc = d && d.packCal; return !(pc && pc.params && pc.params.direct === false); }
  function isEggGiftProd(p) { return !!p && /蛋捲/.test(String(p.name || '')) && String(p.category || '').trim() !== '單條'; }
  // 業績預估裡這個禮盒、在區間內，符合 deptOk 的單位的預估盒數合計
  function sumForecast(pid, range, deptOk) {
    var d = getDb(), p = productById(d, pid), ranged = hasRange(range);
    var rows = d && d.salesForecastV5 && d.salesForecastV5.rows;
    if (!rows || !p) return 0;
    var key = String(p.code || p.id || ''), code = String(p.code || '').trim();
    var row = (key && rows[key]) || (code && rows[code]) || null;
    if (!row || !row.lines) return 0;
    var total = 0;
    Object.keys(row.lines).forEach(function (i) {
      if (ranged) { // 這一週的區間（起～迄，迄含當天）和選的區間有重疊才算；沒填日期的週不算
        var s0 = row.dates && row.dates[i] ? String(row.dates[i]).slice(0, 10) : '';
        if (!s0) return;
        var e0 = row.ends && row.ends[i] ? String(row.ends[i]).slice(0, 10) : s0;
        if (e0 < s0) e0 = s0;
        if ((range.to && s0 > range.to) || (range.from && e0 < range.from)) return;
      }
      var line = row.lines[i] || {};
      Object.keys(line).forEach(function (dept) { if (!deptOk || deptOk(dept)) total += num(line[dept] && line[dept].est); });
    });
    return round2(total);
  }
  // 直送門市（京站、A11）的預估量（只有蛋捲禮盒、設定打開時才有；其他回傳 0）
  function giftDirectShare(pid, range) {
    var p = productById(getDb(), pid);
    if (!p || !directOn() || !isEggGiftProd(p)) return 0;
    return sumForecast(pid, range, function (dept) { return DIRECT_DEPTS.indexOf(dept) >= 0; });
  }
  function giftForecast(pid, range) {
    var v = null;
    if (!hasRange(range)) {
      var adj = giftAdjustOf(pid); if (adj) return round2(Math.max(0, num(adj.qty))); // 手動調整後預估：照你填的，不再扣直送
      if (giftAutoOn()) {
        try { var a = window.CMSX && CMSX.giftAutoForecast ? CMSX.giftAutoForecast(pid, giftForecastBase(pid)) : null; if (a != null) v = round2(a); } catch (e) {}
      }
    }
    if (v == null) v = giftForecastBase(pid, range);
    return round2(Math.max(0, v - giftDirectShare(pid, range)));
  }
  // 業績預估原數字（含直送門市，沒扣）
  function giftForecastBase(pid, range) { return sumForecast(pid, range, null); }
  // 包裝需求＝現貨＋待進貨－預購單－銷售預估（負數＝還不夠，要再裝這麼多盒）
  // ranges＝{ pre, fc }（預購單、銷售預估各自的區間 { from, to }，可省略）
  function giftPackNeed(pid, ranges) {
    var r = ranges || {};
    return round2(num(giftStock(pid)) + giftIncoming(pid) - num(giftPreorder(pid, r.pre)) - giftForecast(pid, r.fc));
  }
  // 只算本期上架的禮盒（isListedCurrent）：舊禮盒、下架的禮盒不計入已裝盒、待裝盒（2026-11-30 起）
  function listedGift(d, pid) {
    var p = productById(d, pid);
    return !!p && p.isListedCurrent === true && String(p.category || '').trim() !== '單條';
  }
  // 包材已裝盒＝本期上架各禮盒現貨 × 配方用量；沒有任何上架禮盒有現貨資料時回傳 null
  function materialPacked(mid) {
    var d = getDb(), any = false, total = 0;
    arr(d, 'recipes').forEach(function (r) {
      if (!r || !same(r.materialId, mid) || !listedGift(d, r.productId)) return;
      var s = giftStock(r.productId);
      if (s == null) return;
      any = true;
      total += num(s) * num(r.qty);
    });
    return any ? round2(total) : null;
  }
  // 單條已裝盒＝各禮盒現貨 × 配方裡這個單條的用量（單條內容物）；沒有任何含這個單條的禮盒有現貨資料時回傳 null
  function singlePacked(sid) {
    var d = getDb(), any = false, total = 0;
    arr(d, 'components').forEach(function (c) {
      if (!c || !same(c.componentProductId, sid)) return;
      var s = giftStock(c.productId);
      if (s == null) return;
      any = true;
      total += num(s) * num(c.qty);
    });
    return any ? round2(total) : null;
  }
  // 包材待裝盒＝各禮盒「還要再裝的盒數」× 配方裡這個包材的用量，全部加總
  // 還要再裝的盒數＝包裝需求是負數時的絕對值（包裝需求 0 以上＝不用再裝）；只算本期上架的禮盒（2026-11-30 起，以前是所有非單條禮盒都算）
  // （已裝好的盒數要等禮盒「現貨」串接後才會從包裝需求扣掉）
  // 有共用未折盒的包材（共用袖套盒（費雪）＋（蛋捲））：待裝盒是整組的合計，統一從共用的庫存扣（折盒、配方各自的需求加在一起）
  function materialToPack(mid) {
    var d = getDb(), ids = d ? poolIds(d, mid) : null;
    if (!ids) return materialToPackRaw(mid);
    var src = sourceOf(d, ids);
    if (src && !same(src, mid)) return materialToPackRaw(mid);
    var t = 0;
    ids.forEach(function (id) { t += materialToPackRaw(id); });
    return round2(t);
  }
  function materialToPackRaw(mid) {
    var d = getDb(), per = Object.create(null), total = 0;
    arr(d, 'recipes').forEach(function (r) {
      if (!r || !same(r.materialId, mid) || !listedGift(d, r.productId)) return;
      var k = String(r.productId);
      per[k] = round2((per[k] || 0) + num(r.qty));
    });
    Object.keys(per).forEach(function (pid) {
      var p = productById(d, pid);
      if (!p || String(p.category || '').trim() === '單條') return;
      var toPack = Math.max(0, -giftPackNeed(pid));
      if (toPack) total = round2(total + toPack * per[pid]);
    });
    return total;
  }

  // 還需折盒＝待裝盒－已折盒（最少 0）：本期上架的禮盒還要裝這麼多，扣掉已經折好的，剩下的要從未折盒折出來。
  // 共用袖套盒總包材（共用那一組裡名稱是「共用袖套盒」的）＝費雪、蛋捲各自還需折盒的合計（這些會從它的未折盒扣掉）
  // 有排進「折盒裝盒行事曆」的盒子：還需折盒＝行事曆的「尚須折盒」（全檔期要用 － 原本已折 － 實際已折），首頁和行事曆同一個數字；
  // 沒排進行事曆的（行事曆讀不到、或這個包材不在任何排程的禮盒裡）才用下面的舊算法（待裝盒－已折盒）。
  function calFoldLeft(mid) {
    try {
      var pc = root.CMSX && root.CMSX.pages && root.CMSX.pages.xPackCal, m = pc && pc._fn && pc._fn.foldLeft ? pc._fn.foldLeft() : null;
      if (m && Object.prototype.hasOwnProperty.call(m, String(mid))) return m[String(mid)];
    } catch (e) {}
    return null;
  }
  function materialToFoldRaw(mid) {
    var c = calFoldLeft(mid);
    if (c != null) return round2(c);
    return Math.max(0, round2(materialToPackRaw(mid) - materialRaw(mid).folded));
  }
  function materialToFold(mid) {
    var d = getDb(), ids = d ? poolIds(d, mid) : null;
    if (!ids) return materialToFoldRaw(mid);
    var src = sourceOf(d, ids);
    if (src && same(src, mid)) {
      var t = 0;
      ids.forEach(function (id) { t += materialToFoldRaw(id); });
      return round2(t);
    }
    return materialToFoldRaw(mid);
  }

  root.CMSStock = {
    material: material, materialToFold: materialToFold,
    stockByCode: stockByCode, preorderByCode: preorderByCode, giftStock: giftStock, giftIncoming: giftIncoming, giftPreorder: giftPreorder, giftForecast: giftForecast, giftForecastBase: giftForecastBase, giftDirectShare: giftDirectShare, giftAutoOn: giftAutoOn, giftAdjustOf: giftAdjustOf,
    giftPackNeed: giftPackNeed, materialPacked: materialPacked, singlePacked: singlePacked, materialToPack: materialToPack
  };
})(window);
