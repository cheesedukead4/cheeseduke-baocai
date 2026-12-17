/*
 * 折盒裝盒行事曆（xPackCal，規劃與庫存）
 * ---------------------------------------------------------------
 * 依「業績預估」與包材「已折盒」庫存，排出每天要來幾個人、折哪些盒子、裝哪些禮盒、各多少（算法同 2026-12-07 給計件人員的 Excel 行事曆）。
 * 資料來源（只讀）：
 *   業績預估 db.salesForecastV5：每個禮盒每一週（區間起）各單位的預估盒數；到貨日＝區間起往前推一週的星期三（同採購叫貨）。
 *     蛋捲禮盒扣掉直送門市（京站、A11，代工廠直接送門市，不經過我們裝盒）；費雪全部都要裝。可以在設定改比例（預設 100%）。
 *   裝盒日：到貨日～當週五的工作天（週六日、假日不出勤），這一批平均分到這幾天。已經過去的批次不算；
 *     「扣掉禮盒現貨」打開時，總表現貨（已經裝好的禮盒）先抵最早的批次。
 *   要折的盒子：這些禮盒的配方（db.recipes）裡、類別是「盒」的包材（不含內襯、隔板），可在設定勾選；每盒用量照配方。
 *   已折好：包材庫存的「已折盒」（初始庫存＋快速輸入，同首頁）。還要折＝這次要裝的用量－已折好。
 * 每天的算法（同 Excel「折盒分配計算」）：
 *   可用工時＝人數 × 每人時數；先扣裝盒工時（含裝盒錯誤率重裝），剩下的時間折盒（折盒秒數含報廢率）。
 *   ① 急需：往後 N 個工作天（預設 5）要裝、但已折好＋前面折的不夠的盒子先折；時間不夠就按比例折。
 *   ② 依序（盒子順序）把剩下的時間拿去先折：補折開始日之前最多折到「先折上限」（還要折 × 先折比例，預設 8 成），補折開始日起折到全部。
 *   零碎的量（少於 10 個、又不是剛好折完）不排，免得一個人只折一兩個就換盒子。
 *   提醒：裝盒時間超過可用工時→「裝不完」；那天結束時已折盒不夠裝→「缺○○」。
 * 每天人數：沒改過的天用「系統建議」（先折期限前每天至少 N 人，先折上限要在先折期限前折完；
 *   有缺盒、折不完就從缺的那天往前、優先補折日加人；最後把用不到的人數扣掉）。改過的天（金框）固定不動，清空就改回建議。
 * 資料：db.packCal（見 ext-core.js）＝ { params: 參數, days: { 'YYYY-MM-DD': { people, hours } } }，所有人看到的一樣；
 *   只寫 packCal，不影響庫存、叫貨等其他計算。
 * 蛋捲總需求固定（2026-12-10）：設定 eggTotal（盒）＝蛋捲各批加總調成這個數字（多的從最早批扣、少的補最後一批）；0＝不調整。
 * 只排哪天以後到貨的批次（2026-12-09）：設定 fromArr（YYYY-MM-DD）＝到貨日早於這天的批次不排、也不算進總需求／進度的目標；空白＝全部。
 * 折盒效率自動學習（2026-12-08）：「折盒」頁登記折盒時有填人員、起訖時間的場次（movements.workMin），會換算每種盒子實際折一個要幾秒，
 *   用這個取代預設／手填前的秒數去排行事曆（沒手動填秒數的盒子才套用；樣本少時和預設秒數加權平均，樣本越多越相信實際；太短、離譜的場次不算）。
 *   一個場次同時折好幾種盒子時，工時依「個數 × 原本秒數」分給各盒子；學到的是「每折好一個合格品」的時間（含折壞重折的時間，所以學習用的秒數＝實際時間 × (1－報廢率)，不會重複算報廢）。
 *   設定可關閉（p.learn）、可設看最近幾天的紀錄（p.learnDays，預設 60）。裝盒目前沒有計時紀錄，不學。
 * 每天想安排的折盒、裝盒數量可以改（2026-12-08）：每一天的「調整數量」裡，每種盒子要折幾個、每種禮盒要裝幾盒都可以自己填，
 *   存在 db.packCal.days[日期].fold = { 包材 id: 個數 }、.pack = { 禮盒種類: 盒數 }（金框＝手動；清空＝改回系統建議）。
 *   手動的天「固定」：折盒量照填（時間先扣掉），其他盒子、其他天仍照系統算（人數建議也會跟著補）；裝盒量照填（改變當天各禮盒的分配，整個禮盒種類排定的總量和需求不同時會提醒）。
 * 實際折盒量、實際裝盒量（2026-12-08）：每天可以填「實際折了幾個（每種盒子）」「實際裝了幾盒（每種禮盒）」，
 *   存在 db.packCal.actual = { 'YYYY-MM-DD': { fold: { 包材 id: 個數 }, pack: { 禮盒種類: 盒數 } } }（所有人看到的一樣）。
 *   「目前進度」＝實際累計 ÷ 全檔期要用的量（所有週的預估禮盒 × 配方，不管日子過了沒；進度只計這裡填的實際，和折盒頁登記的庫存分開）；
 *   計件資料多了實際數量、實際金額。實際量只是記錄，不會改變排程，也不改庫存。
 * 「列印一頁版」：開新視窗，A4 橫式一頁看懂的行事曆（可存成 PDF）。
 */
(function (X) {
  'use strict';
  if (!X) return;
  var esc = X.esc, num = X.num, fmt = X.fmt;
  var DAY = 86400000, WD = '日一二三四五六';
  var GROUPS = ['egg10', 'box8', 'box5', 'other'];
  var GROUP_LABEL = { egg10: '蛋捲禮盒', box8: '費雪 8 入', box5: '費雪 5 入', other: '其他禮盒' };
  var GROUP_SHORT = { egg10: '蛋捲', box8: '費雪8入', box5: '費雪5入', other: '其他' };
  var DIRECT = ['jingzhan', 'a11']; // 直送門市：京站、A11（蛋捲）
  var FIXED_HOLIDAYS = [['01-01', '元旦'], ['02-28', '和平紀念日'], ['04-04', '兒童節'], ['05-01', '勞動節'], ['09-28', '教師節'], ['10-10', '國慶日'], ['10-25', '臺灣光復節'], ['12-25', '行憲紀念日']];
  var DEF = { eggTotal: 0, fromArr: '', eggFromArr: '', actFrom: '', noPackWeeks: '', learn: true, learnDays: 60, hours: 2, ratio: 80, lookahead: 5, base: 3, priceFold: 3.5, pricePack: 1.5, scrap: 2, err: 0.5, pctEgg: 100, pctFee: 100, direct: true, useGiftStock: true };
  var DEF_PACK_SEC = { egg10: 30, box8: 30, box5: 30, other: 30 };
  var MIN_BLOCK = 10; // 一次至少折幾個（不到又不是剛好折完就不排）

  // ---------- 日期 ----------
  function pad2(n) { return String(n).padStart(2, '0'); }
  function ms(d) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; }
  function ds(t) { var d = new Date(t); return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate()); }
  function addDays(d, n) { return ds(ms(d) + n * DAY); }
  function dow(d) { return new Date(ms(d)).getUTCDay(); }
  function md(d) { var m = /^\d{4}-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? Number(m[1]) + '/' + Number(m[2]) : ''; }
  function mondayOf(d) { return addDays(d, -((dow(d) + 6) % 7)); }
  function arrivalOf(start) { return addDays(mondayOf(start), -5); } // 區間起那一週的星期一往前推一週，再取星期三
  function monthEnd(d) { var t = new Date(ms(d)); return ds(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)); }
  function validDate(d) { return ms(d) != null; }

  // ---------- 小工具 ----------
  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function isSingle(p) { return String((p && p.category) || '').trim() === '單條'; }
  function normCode(v) { return String(v == null ? '' : v).trim().replace(/\s+/g, '').toUpperCase(); }
  function r1(n) { return Math.round(n * 10) / 10; }
  function hrs(sec) { return fmt(r1(sec / 3600), 1); }
  function money(n) { return fmt(Math.round(n)); }
  function shortName(m) {
    var n = String((m && m.name) || '').replace(/^共用/, ''), k = /^(.+?)[（(](.+?)[）)]$/.exec(n);
    return k ? k[2] + k[1] : n;
  }

  // ---------- 設定 ----------
  function store() { var o = X.get('packCal'); return isObj(o) ? o : {}; }
  function params() {
    var p = isObj(store().params) ? store().params : {}, out = {};
    Object.keys(DEF).forEach(function (k) { out[k] = DEF[k]; });
    Object.keys(p).forEach(function (k) { if (p[k] !== null && p[k] !== undefined && p[k] !== '') out[k] = p[k]; });
    out.packSec = {};
    Object.keys(DEF_PACK_SEC).forEach(function (g) { var v = isObj(p.packSec) ? p.packSec[g] : null; out.packSec[g] = v > 0 ? num(v) : DEF_PACK_SEC[g]; });
    out.mats = isObj(p.mats) ? p.mats : {};
    return out;
  }
  // 實際折盒量、實際裝盒量：db.packCal.actual
  // 實際折盒量＝「折盒」頁登記的折盒合計（沒撤銷的，依日期、包材加總）；某天某包材在折盒頁沒有登記時，才用手動填的數字（舊資料）
  // 實際裝盒量＝手動填的（沒有登記來源）。設定 actFrom（YYYY-MM-DD）＝只算這天（含）以後的折盒登記；空白＝全部。
  var _act = null;
  function actReset() { _act = null; }
  function actMerged() {
    if (_act) return _act;
    var man = isObj(store().actual) ? store().actual : {}, out = {}, auto = {}, from = store().params && validDate(store().params.actFrom) ? store().params.actFrom : '';
    Object.keys(man).forEach(function (d) { var x = man[d]; if (!isObj(x)) return; out[d] = { fold: isObj(x.fold) ? Object.assign({}, x.fold) : {}, pack: isObj(x.pack) ? x.pack : {} }; });
    var sums = {};
    (X.get('movements') || []).forEach(function (r) {
      if (!isObj(r) || r.voided === true || r.type !== 'fold') return;
      var d = String(r.date || '').slice(0, 10);
      if (!validDate(d) || (from && d < from)) return;
      var k = d + '|' + r.materialId; sums[k] = (sums[k] || 0) + num(r.qty);
    });
    Object.keys(sums).forEach(function (k) {
      var i = k.indexOf('|'), d = k.slice(0, i), id = k.slice(i + 1);
      var o = out[d] || (out[d] = { fold: {}, pack: {} });
      o.fold[id] = sums[k]; auto[k] = true;
    });
    _act = { store: out, auto: auto };
    return _act;
  }
  function actStore() { return actMerged().store; }
  function actAuto(d, id) { return !!actMerged().auto[d + '|' + id]; }
  function actVal(d, kind, key) { var x = actStore()[d]; x = isObj(x) && isObj(x[kind]) ? x[kind] : null; return x && x[key] != null && x[key] !== '' ? num(x[key]) : null; }
  function actSum(kind) {
    var out = {};
    Object.keys(actStore()).forEach(function (d) { var x = actStore()[d]; x = isObj(x) && isObj(x[kind]) ? x[kind] : null; if (x) Object.keys(x).forEach(function (k) { out[k] = (out[k] || 0) + num(x[k]); }); });
    return out;
  }
  function actDayTotal(d, kind) { var x = actStore()[d], t = 0; x = isObj(x) && isObj(x[kind]) ? x[kind] : null; if (x) Object.keys(x).forEach(function (k) { t += num(x[k]); }); return t; }
  // 蛋捲不裝盒的週：設定 noPackWeeks（逗號分隔的週一日期）；這幾週的蛋捲不排裝盒（折盒照排），也不算進全檔期要裝的盒數
  function noPackSet(p) {
    var o = {}; String((p && p.noPackWeeks) || '').split(/[\s,，、]+/).forEach(function (d) { if (validDate(d)) o[mondayOf(d)] = true; });
    return o;
  }
  // 原本場內已折好的盒子：登記折盒之前就有的已折盒＝初始庫存的已折盒（含舊折盒統計）＋ actFrom 之前的折盒／使用登記（沒設 actFrom＝只有初始庫存）。
  // 從 actFrom 起登記的折盒算「實際已折」，不重複扣。全檔期要用要先扣掉它。
  function baseFolded(mid, onlyInit) {
    var from = !onlyInit && store().params && validDate(store().params.actFrom) ? store().params.actFrom : '', st = null, b = 0;
    try { st = window.CMSStock && CMSStock.material ? CMSStock.material(mid) : null; } catch (e) { st = null; }
    var pt = (st && st.parts) || {};
    b = num(pt.initFolded) + num(pt.legacyFolded);
    if (from) {
      (X.get('movements') || []).forEach(function (r) {
        if (!isObj(r) || r.voided === true || String(r.materialId) !== String(mid)) return;
        var d = String(r.date || '').slice(0, 10), q = Math.max(0, num(r.qty));
        if (!validDate(d) || d >= from) return;
        if (r.type === 'fold') b += q; else if (r.type === 'use' || r.type === 'useNg') b -= q;
      });
    }
    return Math.max(0, Math.floor(b + 1e-9));
  }
  function dayOverride(date) { var d = isObj(store().days) ? store().days[date] : null; return isObj(d) ? d : {}; }

  // 預設要折的盒子：類別有「盒」的包材（沒有類別就看名稱有沒有盒、蓋）；不含內襯、隔板、袖套（不是袖套盒，倉管用），
  // 也不含「折盒」頁設成不顯示的包材（db.foldHiddenMaterials，物管不折的）
  function foldDefault(m) {
    if (!m || !X.materialActive(m)) return false;
    var name = String(m.name || ''), cat = String(m.category || '').trim();
    if (/內襯|隔板/.test(name) || /袖套(?!盒)/.test(name)) return false;
    if (X.get('foldHiddenMaterials').some(function (h) { return h && String(h.id) === String(m.id); })) return false;
    return cat ? /盒/.test(cat) : /盒|蓋/.test(name);
  }
  function isLid(m) { var n = String((m && m.name) || ''); return /底|蓋/.test(n) && !/袖套/.test(n); }
  // 折盒效率學習：包材 id → { sec 學到的秒數, base 原本秒數, f 實際時間÷預期時間, n 個數, sess 場次, perHour 每人每小時折幾個 }
  var LEARN = {};
  function baseSec(m, p) { var o = isObj(p.mats[String(m.id)]) ? p.mats[String(m.id)] : {}; return o.sec > 0 ? num(o.sec) : (isLid(m) ? 35 : 70); }
  function learnFold(p) {
    var out = {};
    if (p.learn === false) return out;
    var days = Math.max(7, num(p.learnDays) || 60), from = addDays(X.today(), -days), sess = {}, matById = {}, acc = {};
    var scrapF = 1 - Math.min(90, Math.max(0, num(p.scrap))) / 100;
    X.materials().forEach(function (m) { if (m) matById[String(m.id)] = m; });
    (X.get('movements') || []).forEach(function (r) {
      if (!isObj(r) || r.voided === true || r.type !== 'fold' || !(num(r.workMin) > 0) || !String(r.worker || '').trim()) return;
      if (String(r.date || '').slice(0, 10) < from) return;
      var m = matById[String(r.materialId)];
      if (!m || !(num(r.qty) > 0)) return;
      var k = r.batchId ? 'b:' + r.batchId : 'r:' + r.id, s0 = sess[k] || (sess[k] = { sec: num(r.workMin) * 60, items: [] });
      s0.items.push({ m: m, q: num(r.qty) });
    });
    Object.keys(sess).forEach(function (k) {
      var s0 = sess[k], def = 0;
      s0.items.forEach(function (it) { it.b = baseSec(it.m, p); def += it.q * it.b / scrapF; });
      if (def < 600 || s0.sec < 600) return; // 太短的場次（不到 10 分鐘）誤差大，不算
      var f = s0.sec / def;
      if (f < 0.25 || f > 4) return; // 離譜的（時間填錯）不算
      s0.items.forEach(function (it) {
        var w = it.q * it.b / scrapF, a = acc[it.m.id] || (acc[it.m.id] = { num: 0, den: 0, n: 0, sess: 0, base: it.b });
        a.num += f * w; a.den += w; a.n += it.q; a.sess++; a.base = it.b;
      });
    });
    Object.keys(acc).forEach(function (id) {
      var a = acc[id], f = a.num / a.den, w = a.n / (a.n + 100), fe = 1 + w * (f - 1); // 樣本少就靠近預設，個數越多越相信實際
      out[id] = { sec: Math.max(5, Math.round(a.base * fe)), base: a.base, f: f, n: a.n, sess: a.sess, perHour: r1(3600 / (a.base / scrapF * f)) };
    });
    return out;
  }
  function matCfg(m, p) {
    var o = isObj(p.mats[String(m.id)]) ? p.mats[String(m.id)] : {};
    var L = LEARN[String(m.id)];
    return {
      on: typeof o.on === 'boolean' ? o.on : foldDefault(m),
      sec: o.sec > 0 ? num(o.sec) : (L ? L.sec : (isLid(m) ? 35 : 70)),
      secSrc: o.sec > 0 ? 'manual' : (L ? 'learn' : 'default'),
      price: o.price != null && o.price !== '' && num(o.price) >= 0 ? num(o.price) : (isLid(m) ? p.priceFold / 2 : p.priceFold),
      secSet: o.sec > 0, priceSet: o.price != null && o.price !== ''
    };
  }

  // 假日：沒改過＝國定假日（固定日期）；改過＝設定裡的清單（一行一天：YYYY-MM-DD 名稱）
  function defaultHolidayText(y0) {
    var lines = [];
    [y0, y0 + 1].forEach(function (y) { FIXED_HOLIDAYS.forEach(function (h) { lines.push(y + '-' + h[0] + ' ' + h[1]); }); });
    return lines.join('\n');
  }
  function parseHolidays(text) {
    var out = {};
    String(text || '').split(/\r?\n/).forEach(function (ln) {
      var m = /^\s*(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\s*(.*)$/.exec(ln);
      if (!m) return;
      var d = m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
      if (validDate(d)) out[d] = m[4].trim() || '放假';
    });
    return out;
  }
  function holidayText(p, start) { return typeof p.holidayText === 'string' ? p.holidayText : defaultHolidayText(+start.slice(0, 4)); }
  function isWork(d, hol) { var w = dow(d); return w >= 1 && w <= 5 && !hol[d]; }

  // ---------- 讀資料 ----------
  // 回傳 { gifts: { 禮盒 id: { p, grp, egg, mats: [{ mid, qty }] } }, entries: [{ pid, ws（區間起）, arr（到貨日）, qty }] }
  // 這個禮盒要用哪個「只排這天以後到貨」的日期：蛋捲有自己的設定（eggFromArr）就用它，否則用共用的 fromArr；空字串＝不限
  function fromArrOf(p, egg) { return egg && validDate(p.eggFromArr) ? p.eggFromArr : (validDate(p.fromArr) ? p.fromArr : ''); }
  function gather(p) {
    var fo = (X.db() || {}).salesForecastV5, byCode = {}, byId = {}, matById = {}, rec = {};
    X.products().forEach(function (pr) {
      if (!pr) return;
      byId[String(pr.id)] = pr;
      var c = normCode(pr.code);
      if (c && !byCode[c]) byCode[c] = pr;
    });
    X.materials().forEach(function (m) { if (m) matById[String(m.id)] = m; });
    X.recipes().forEach(function (r) {
      if (!r || !(num(r.qty) > 0) || !matById[String(r.materialId)]) return;
      (rec[String(r.productId)] = rec[String(r.productId)] || []).push({ mid: String(r.materialId), qty: num(r.qty) });
    });
    var gifts = {}, entries = [], trace = [];
    Object.keys((fo && fo.rows) || {}).forEach(function (code) {
      var r = fo.rows[code];
      if (!r || !r.lines) return;
      var pr = byCode[normCode(code)] || byId[String(code)];
      if (!pr || isSingle(pr)) return;
      var pid = String(pr.id), egg = !!(X.isEggGift && X.isEggGift(pr));
      var grp = (X.giftGroupKey && X.giftGroupKey(pr)) || (egg ? 'egg10' : 'other');
      var mats = (rec[pid] || []).filter(function (x) { return matCfg(matById[x.mid], p).on; });
      if (grp === 'other' && !mats.length) return; // 其他禮盒：配方沒有要折的盒子就不列
      Object.keys(r.lines).forEach(function (n) {
        var ws = r.dates && r.dates[n];
        if (!validDate(ws)) return;
        var line = r.lines[n] || {}, est = 0, rawAll = 0, dir = 0;
        Object.keys(line).forEach(function (k) {
          var v = num(line[k] && line[k].est);
          rawAll += v;
          if (egg && p.direct && DIRECT.indexOf(k) >= 0) { dir += v; return; }
          est += v;
        });
        var pct = num(egg ? p.pctEgg : p.pctFee);
        var q = Math.ceil(est * pct / 100 - 1e-9);
        var tr = { pid: pid, pr: pr, grp: grp, egg: egg, ws: ws, arr: arrivalOf(ws), rawAll: rawAll, direct: dir, est: est, pct: pct, q: Math.max(0, q), skip: false, entry: null };
        if (rawAll > 0 || q > 0) trace.push(tr);
        if (!(q > 0)) return;
        var fa = fromArrOf(p, egg);
        if (fa && arrivalOf(ws) < fa) { tr.skip = true; return; } // 只排這個到貨日（含）以後到貨的批次；之前到貨的已經處理、不排也不算進總需求
        if (!gifts[pid]) gifts[pid] = { p: pr, grp: grp, egg: egg, mats: mats };
        var en = { pid: pid, ws: ws, arr: arrivalOf(ws), qty: q };
        tr.entry = en; entries.push(en);
      });
    });
    // 蛋捲總需求固定成 eggTotal 盒：比預估多的，從最早到貨的批次開始扣；比預估少的，補在最後到貨的批次（0＝不調整）
    var want = Math.round(num(p.eggTotal));
    if (want > 0) {
      var eg = entries.filter(function (e) { return gifts[e.pid] && gifts[e.pid].egg; }).sort(function (a, b) { return a.arr < b.arr ? -1 : (a.arr > b.arr ? 1 : 0); });
      var cur = eg.reduce(function (t, e) { return t + e.qty; }, 0), diff = cur - want;
      if (diff > 0) {
        eg.forEach(function (e) { if (diff <= 0) return; var cut = Math.min(e.qty, diff); e.qty -= cut; diff -= cut; });
        entries = entries.filter(function (e) { return e.qty > 0; });
      } else if (diff < 0 && eg.length) eg[eg.length - 1].qty += -diff;
    }
    return { gifts: gifts, entries: entries, matById: matById, trace: trace, eggTotal: want > 0 ? want : 0 };
  }

  // 到貨日～當週五的工作天（不早於起始日）；整批都放假就延到下一個工作天
  function windowOf(arr, start, hol) {
    var fri = addDays(mondayOf(arr), 4), out = [];
    for (var d = arr; d <= fri; d = addDays(d, 1)) if (d >= start && isWork(d, hol)) out.push(d);
    if (!out.length && fri >= start) {
      var d2 = addDays(fri, 1), guard = 0;
      while (!isWork(d2, hol) && guard++ < 40) d2 = addDays(d2, 1);
      out.push(d2 < start ? start : d2);
    }
    return out;
  }

  function splitInt(q, w) {
    var n = w.length, t = w.reduce(function (a, v) { return a + v; }, 0), out = [], i;
    if (!n) return out;
    if (!(t > 0)) { var b = Math.floor(q / n); for (i = 0; i < n; i++) out.push(b + (i < q - b * n ? 1 : 0)); return out; }
    var fr = [], used = 0;
    for (i = 0; i < n; i++) { var x = q * w[i] / t; out.push(Math.floor(x + 1e-9)); fr.push(x - Math.floor(x + 1e-9)); used += out[i]; }
    var left = q - used;
    fr.map(function (f, j) { return j; }).sort(function (a, b) { return fr[b] - fr[a]; }).forEach(function (j) { if (left > 0) { out[j]++; left--; } });
    return out;
  }
  // ---------- 排程（純計算，不碰畫面） ----------
  // S：{ dates, hours（每人時數）, packSec（每天裝盒秒數，含錯誤率）, reserve（補折日起＝true）, p1（先折期限內＝true）, la,
  //      mats: [{ init（已折好）, total（還要折）, cap1（先折上限）, fe（每個折盒秒數，含報廢率）, dem（每天要用掉幾個） }] }
  function simulate(S, people) {
    var N = S.dates.length, M = S.mats.length, la = Math.max(1, Math.round(num(S.la)) || 1);
    var prev = [], cum = [], pre = [], k;
    S.mats.forEach(function (m, j) { prev[j] = 0; cum[j] = 0; var s = 0; pre[j] = m.dem.map(function (v) { s += v; return s; }); });
    var out = { days: [], p1Idx: -1, allIdx: -1, shortIdx: -1, packShortIdx: -1, unplaced: 0, prev: prev };
    for (var i = 0; i < N; i++) {
      var fx = S.fixF ? S.fixF[i] : null, fixedSec = 0;
      if (fx) for (k = 0; k < M; k++) if (fx[k] != null) fixedSec += fx[k] * S.mats[k].fe;
      var cap = num(people[i]) * num(S.hours[i]) * 3600, FA = Math.max(0, cap - S.packSec[i] - fixedSec);
      var urg = [], urgF = [], U = 0, used = 0, li = Math.min(i + la - 1, N - 1);
      for (k = 0; k < M; k++) {
        if (fx && fx[k] != null) { urg[k] = 0; continue; } // 手動填的盒子不算急需、先折（時間已經先扣掉）
        var m = S.mats[k], u = Math.max(0, Math.min(m.total - prev[k], Math.max(0, pre[k][li] - m.init - prev[k])));
        urg[k] = u; U += u * m.fe;
      }
      var su = U <= 0 ? 1 : Math.min(1, FA / U);
      for (k = 0; k < M; k++) {
        if (fx && fx[k] != null) { urgF[k] = 0; continue; }
        var x = Math.floor(urg[k] * su + 1e-6);
        if (!(x >= MIN_BLOCK || x >= urg[k])) x = 0;
        urgF[k] = x; used += x * S.mats[k].fe;
      }
      var FR = Math.max(0, FA - used), fold = [], end = [], short = [], foldSec = 0;
      for (k = 0; k < M; k++) {
        var mm = S.mats[k];
        if (fx && fx[k] != null) fold[k] = fx[k]; // 手動填的數量
        else {
          var capT = S.reserve[i] ? mm.total : mm.cap1, rem = Math.max(0, capT - prev[k] - urgF[k]);
          var y = Math.floor(Math.min(rem, FR / mm.fe) + 1e-6);
          if (!(y >= MIN_BLOCK || y >= rem)) y = 0;
          FR = Math.max(0, FR - y * mm.fe);
          fold[k] = urgF[k] + y;
        }
        prev[k] += fold[k]; cum[k] += mm.dem[i];
        foldSec += fold[k] * mm.fe;
        end[k] = mm.init + prev[k] - cum[k];
        if (end[k] < -1e-6) short.push(k);
      }
      var need = S.packSec[i] + foldSec;
      if (short.length && out.shortIdx < 0) out.shortIdx = i;
      if (S.packSec[i] > cap + 1e-6 && out.packShortIdx < 0) out.packShortIdx = i;
      if (out.p1Idx < 0 && S.mats.every(function (q, j) { return prev[j] >= q.cap1; })) out.p1Idx = i;
      if (out.allIdx < 0 && S.mats.every(function (q, j) { return prev[j] >= q.total; })) out.allIdx = i;
      out.days.push({ fold: fold, end: end, short: short, foldSec: foldSec, needSec: need, capSec: cap, packOver: S.packSec[i] > cap + 1e-6, over: need > cap + 1e-6 && cap >= 0 });
    }
    S.mats.forEach(function (m, j) { out.unplaced += Math.max(0, m.total - prev[j]); });
    return out;
  }

  // 系統建議人數：fixed[i]＝改過的人數（null＝沒改）
  function suggest(S, fixed, base) {
    var N = S.dates.length, people = [], added = [], i;
    for (i = 0; i < N; i++) {
      var sh = num(S.hours[i]) * 3600, pk = sh > 0 ? Math.ceil((S.packSec[i] + (S.fixSec ? S.fixSec[i] : 0)) / sh - 1e-9) : 0;
      people[i] = fixed[i] != null ? fixed[i] : (sh > 0 ? Math.max(pk, S.p1[i] ? base : 0) : 0);
      added[i] = 0;
    }
    var p1Last = -1;
    for (i = 0; i < N; i++) if (S.p1[i]) p1Last = i;
    var free = function (j) { return fixed[j] == null && num(S.hours[j]) > 0; };
    var pick = function (ok) { var best = -1; for (var j = N - 1; j >= 0; j--) if (ok(j) && free(j) && (best < 0 || added[j] < added[best])) best = j; return best; };
    for (var it = 0; it < 1500; it++) {
      var r = simulate(S, people), t = -1;
      if (p1Last >= 0 && (r.p1Idx < 0 || r.p1Idx > p1Last)) t = pick(function (j) { return j <= p1Last; });
      if (t < 0 && (r.shortIdx >= 0 || r.unplaced > 0)) {
        var lim = r.shortIdx >= 0 ? r.shortIdx : N - 1;
        t = pick(function (j) { return j <= lim && S.reserve[j] && !(S.packSec[j] > 0); }); // 先加在補折日裡不用裝盒的天（專心折）
        if (t < 0) t = pick(function (j) { return j <= lim && S.reserve[j]; });
        if (t < 0) t = pick(function (j) { return j <= lim; });
      }
      // 補折要在最後一個「不用裝盒的補折日」折完，不要留一點點到裝盒日順手折（同 Excel：補折日專心折）
      if (t < 0) {
        var L = -1;
        for (var j = 0; j < N; j++) if (S.reserve[j] && !(S.packSec[j] > 0) && free(j)) L = j;
        if (L >= 0 && (r.allIdx < 0 || r.allIdx > L)) t = pick(function (j) { return j <= L && S.reserve[j] && !(S.packSec[j] > 0); });
      }
      if (t < 0) break;
      people[t]++; added[t]++;
    }
    // 用不到的人數扣掉（照當天實際要做的工時）
    var r0 = simulate(S, people), trimmed = people.slice();
    r0.days.forEach(function (d, j) {
      var sh = num(S.hours[j]) * 3600;
      if (fixed[j] != null || !(sh > 0)) return;
      var need = Math.ceil(d.needSec / sh - 1e-6);
      if (need < trimmed[j]) trimmed[j] = Math.max(0, need);
    });
    var r2 = simulate(S, trimmed);
    var worse = r2.unplaced > r0.unplaced || (r2.shortIdx >= 0 && (r0.shortIdx < 0 || r2.shortIdx < r0.shortIdx)) ||
      (r0.p1Idx >= 0 && (r2.p1Idx < 0 || r2.p1Idx > r0.p1Idx)) || (r0.allIdx >= 0 && (r2.allIdx < 0 || r2.allIdx > r0.allIdx));
    return worse ? people : trimmed;
  }

  // ---------- 組出整份行事曆 ----------
  function build() {
    var p = params(), today = X.today();
    actReset();
    LEARN = learnFold(p);
    var start = validDate(p.start) && p.start > today ? p.start : today;
    var hol = parseHolidays(holidayText(p, start));
    var src = gather(p);
    // 每一筆（禮盒×到貨日）的裝盒日；已經過去的批次不算
    var items = [];
    src.entries.forEach(function (e) { var w = windowOf(e.arr, start, hol); if (w.length) items.push({ pid: e.pid, ws: e.ws, arr: e.arr, qty: e.qty, win: w }); });
    items.sort(function (a, b) { return a.arr < b.arr ? -1 : (a.arr > b.arr ? 1 : 0); });
    // 已經裝好的禮盒（總表現貨）先抵最早的批次
    var stockUsed = {};
    if (p.useGiftStock && window.CMSStock && typeof CMSStock.giftStock === 'function') {
      var left = {};
      items.forEach(function (it) {
        if (!(it.pid in left)) { var s = num(CMSStock.giftStock(it.pid)); left[it.pid] = s > 0 ? Math.floor(s) : 0; }
        var use = Math.min(left[it.pid], it.qty);
        if (use > 0) { it.qty -= use; left[it.pid] -= use; stockUsed[it.pid] = (stockUsed[it.pid] || 0) + use; }
      });
    }
    items = items.filter(function (it) { return it.qty > 0; });
    var res = { p: p, start: start, hol: hol, today: today, src: src, items: items, stockUsed: stockUsed, dates: [] };
    // 全檔期（含已經過去的週）要裝幾盒、每種盒子要用幾個：進度的目標
    var allPack = {}, allNeed = {};
    var noPk = noPackSet(p);
    src.entries.forEach(function (e) { var g = src.gifts[e.pid]; if (!(g.egg && noPk[mondayOf(e.arr)])) allPack[g.grp] = (allPack[g.grp] || 0) + e.qty; g.mats.forEach(function (x) { allNeed[x.mid] = (allNeed[x.mid] || 0) + e.qty * x.qty; }); });
    // 全檔期要用＝總用量（不扣庫存）；原本場內已折好的另外記在 allBase，「尚須折盒」＝全檔期要用 － 原本已折 － 實際已折
    var allBase = {};
    Object.keys(allNeed).forEach(function (mid) { allNeed[mid] = Math.ceil(num(allNeed[mid]) - 1e-9); allBase[mid] = baseFolded(mid); });
    res.allPack = allPack; res.allNeed = allNeed; res.allBase = allBase;
    res.mats = []; res.idx = {}; res.packG = {}; res.groups = []; // 沒有排程時的預設（下面有排程會覆蓋）
    if (!items.length) return res;
    var end = items.reduce(function (a, it) { var l = it.win[it.win.length - 1]; return l > a ? l : a; }, start);
    var dates = [];
    for (var d = start; d <= end; d = addDays(d, 1)) if (isWork(d, hol)) dates.push(d);
    var idx = {};
    dates.forEach(function (x, i) { idx[x] = i; });
    var N = dates.length;
    // 每個禮盒每天裝幾盒（一批平均分到裝盒日，餘數放前面幾天）
    var packP = {}, groupsUsed = {};
    items.forEach(function (it) {
      var arr = packP[it.pid] || (packP[it.pid] = dates.map(function () { return 0; })), k = it.win.length, b = Math.floor(it.qty / k), rr = it.qty - b * k;
      it.win.forEach(function (x, j) { if (x in idx) arr[idx[x]] += b + (j < rr ? 1 : 0); });
      groupsUsed[src.gifts[it.pid].grp] = true;
    });
    // 手動改的裝盒量（每種禮盒種類、每一天）：照填，當天該種類各禮盒依原本比例分配
    var needG = {}, ovPack = {}, packDiff = {};
    Object.keys(packP).forEach(function (pid) { var g = src.gifts[pid].grp; needG[g] = (needG[g] || 0) + packP[pid].reduce(function (a, v) { return a + v; }, 0); });
    dates.forEach(function (x, i) {
      var o = dayOverride(x);
      if (isObj(o.pack)) Object.keys(o.pack).forEach(function (g) { if (GROUPS.indexOf(g) >= 0 && o.pack[g] != null && o.pack[g] !== '' && num(o.pack[g]) >= 0) (ovPack[g] = ovPack[g] || {})[i] = Math.round(num(o.pack[g])); });
    });
    Object.keys(ovPack).forEach(function (g) {
      var pids = Object.keys(packP).filter(function (pid) { return src.gifts[pid].grp === g; });
      if (!pids.length) return;
      var tot = pids.map(function (pid) { return packP[pid].reduce(function (a, v) { return a + v; }, 0); });
      Object.keys(ovPack[g]).forEach(function (ix) {
        var i = +ix, w = pids.map(function (pid) { return packP[pid][i]; });
        if (!w.some(function (v) { return v > 0; })) w = tot;
        var parts = splitInt(ovPack[g][i], w);
        pids.forEach(function (pid, j) { packP[pid][i] = parts[j]; });
      });
      var now = 0; pids.forEach(function (pid) { now += packP[pid].reduce(function (a, v) { return a + v; }, 0); });
      if (now !== Math.round(needG[g] || 0)) packDiff[g] = now - Math.round(needG[g] || 0);
    });
    var groups = GROUPS.filter(function (g) { return groupsUsed[g]; });
    var packG = {}, packSec = dates.map(function () { return 0; }), errF = 1 + num(p.err) / 100;
    groups.forEach(function (g) { packG[g] = dates.map(function () { return 0; }); });
    Object.keys(packP).forEach(function (pid) {
      var g = src.gifts[pid].grp;
      var eggNo = src.gifts[pid].egg;
      packP[pid].forEach(function (q, i) { if (eggNo && noPk[mondayOf(dates[i])]) return; packG[g][i] += q; packSec[i] += q * p.packSec[g] * errF; });
    });
    // 要折的盒子：依禮盒種類（蛋捲→費雪 8 入→費雪 5 入→其他）、配方順序
    var order = [], seen = {};
    groups.forEach(function (g) {
      Object.keys(packP).forEach(function (pid) {
        if (src.gifts[pid].grp !== g) return;
        src.gifts[pid].mats.forEach(function (x) { if (!seen[x.mid]) { seen[x.mid] = true; order.push(x.mid); } });
      });
    });
    var scrapF = 1 - Math.min(90, Math.max(0, num(p.scrap))) / 100, ratio = Math.min(100, Math.max(0, num(p.ratio))) / 100;
    var mats = order.map(function (mid) {
      var m = src.matById[mid], c = matCfg(m, p), dem = dates.map(function () { return 0; }), usedBy = {};
      Object.keys(packP).forEach(function (pid) {
        src.gifts[pid].mats.forEach(function (x) {
          if (x.mid !== mid) return;
          usedBy[GROUP_LABEL[src.gifts[pid].grp]] = true;
          packP[pid].forEach(function (q, i) { dem[i] += q * x.qty; });
        });
      });
      var st = X.materialStock(mid) || {}, init = Math.max(0, num(st.folded));
      var need = dem.reduce(function (a, v) { return a + v; }, 0), total = Math.max(0, Math.ceil(need - init - 1e-9));
      var unf = num(st.unfolded), pooled = Array.isArray(st.pooled) && st.pooled.length > 1;
      if (st.hideUnfolded && st.source != null) { var s2 = X.materialStock(st.source) || {}; unf = num(s2.unfolded); }
      return { id: mid, m: m, name: (m && m.name) || mid, short: shortName(m), sec: c.sec, secSrc: c.secSrc, price: c.price, fe: c.sec / scrapF, init: init, need: need,
        total: total, cap1: Math.ceil(total * ratio - 1e-9), dem: dem, usedBy: Object.keys(usedBy), unfolded: unf, pool: pooled ? st.pooled.slice().sort().join(',') : mid, pooled: pooled };
    });
    var reserveStart = validDate(p.reserveStart) ? p.reserveStart : addDays(mondayOf(items[items.length - 1].arr), -7);
    var p1End = validDate(p.p1End) ? p.p1End : monthEnd(start);
    var hours = [], fixed = [];
    dates.forEach(function (x) {
      var o = dayOverride(x);
      hours.push(o.hours != null && o.hours !== '' && num(o.hours) >= 0 ? num(o.hours) : num(p.hours));
      fixed.push(o.people != null && o.people !== '' && num(o.people) >= 0 ? Math.round(num(o.people)) : null);
    });
    var mIdx = {};
    mats.forEach(function (m, k) { mIdx[m.id] = k; });
    var fixF = dates.map(function (x) {
      var o = dayOverride(x), row = mats.map(function () { return null; });
      if (isObj(o.fold)) Object.keys(o.fold).forEach(function (id) { if (id in mIdx && o.fold[id] != null && o.fold[id] !== '' && num(o.fold[id]) >= 0) row[mIdx[id]] = Math.round(num(o.fold[id])); });
      return row;
    });
    var fixSec = fixF.map(function (row) { var t = 0; row.forEach(function (v, k) { if (v != null) t += v * mats[k].fe; }); return t; });
    var S = { dates: dates, hours: hours, packSec: packSec, la: p.lookahead, mats: mats, fixF: fixF, fixSec: fixSec,
      reserve: dates.map(function (x) { return x >= reserveStart; }), p1: dates.map(function (x) { return x <= p1End; }) };
    var people = suggest(S, fixed, Math.max(0, Math.round(num(p.base))));
    var sim = simulate(S, people);
    var arrivals = {};
    items.forEach(function (it) { arrivals[it.arr] = true; });
    res.dates = dates; res.idx = idx; res.groups = groups; res.packG = packG; res.packP = packP; res.packSec = packSec; res.mats = mats;
    res.packDiff = packDiff; res.S = S; res.people = people; res.fixed = fixed; res.hours = hours; res.sim = sim; res.reserveStart = reserveStart; res.p1End = p1End; res.arrivals = arrivals;
    // 每天的計件金額、提醒
    res.day = dates.map(function (x, i) {
      var sd = sim.days[i], pay = 0, warn = [];
      mats.forEach(function (m, k) { pay += sd.fold[k] * m.price; });
      groups.forEach(function (g) { pay += packG[g][i] * num(p.pricePack); });
      if (sd.packOver) warn.push('裝不完：還差 ' + hrs(packSec[i] - sd.capSec) + ' 小時');
      else if (sd.over) warn.push('時間不夠：還差 ' + hrs(sd.needSec - sd.capSec) + ' 小時');
      sd.short.forEach(function (k) { warn.push('缺' + mats[k].short + ' ' + fmt(Math.ceil(-sd.end[k] - 1e-9))); });
      return { pay: pay, warn: warn };
    });
    // 合計
    var tot = { shifts: 0, days: 0, needSec: 0, capSec: 0, pay: 0, fold: 0, pack: 0, warnDays: 0, maxPeople: 0 };
    dates.forEach(function (x, i) {
      tot.shifts += people[i]; if (people[i] > 0) tot.days++; tot.maxPeople = Math.max(tot.maxPeople, people[i]);
      tot.needSec += sim.days[i].needSec; tot.capSec += sim.days[i].capSec; tot.pay += res.day[i].pay;
      if (res.day[i].warn.length) tot.warnDays++;
    });
    mats.forEach(function (m, k) {
      m.before = 0; m.after = 0;
      dates.forEach(function (x, i) { if (S.reserve[i]) m.after += sim.days[i].fold[k]; else m.before += sim.days[i].fold[k]; });
      m.placed = m.before + m.after; m.left = Math.max(0, m.total - m.placed);
      m.scrapExtra = Math.ceil(m.total / scrapF - 1e-9) - m.total;
      tot.fold += m.placed;
    });
    groups.forEach(function (g) { tot.pack += packG[g].reduce(function (a, v) { return a + v; }, 0); });
    // 共用未折盒（例如共用袖套盒）：同一組的「還要折（含報廢）」合計和未折盒比
    var pools = {};
    mats.forEach(function (m) { var o = pools[m.pool] || (pools[m.pool] = { need: 0, unf: m.unfolded, mats: [] }); o.need += m.total + m.scrapExtra; o.mats.push(m); });
    res.pools = pools;
    res.tot = tot;
    return res;
  }

  // ---------- 畫面 ----------
  var view = { open: false, extra: [], adj: {} };
  function chips(list, cls) { return list.map(function (c) { return '<span class="pc-chip ' + cls + '" title="' + esc(c.title || c.name) + '">' + esc(c.name) + ' <b>' + fmt(c.q) + '</b></span>'; }).join(''); }
  function dayFolds(R, i) { var out = []; R.mats.forEach(function (m, k) { var q = R.sim.days[i].fold[k]; if (q > 0) out.push({ name: m.short, title: m.name, q: q }); }); return out; }
  function dayPacks(R, i) { var out = []; R.groups.forEach(function (g) { var q = R.packG[g][i]; if (q > 0) out.push({ name: GROUP_SHORT[g], title: GROUP_LABEL[g], q: q }); }); return out; }
  function phaseOf(R, i) { return R.S.reserve[i] ? '補折' : (R.S.p1[i] ? '先折' : ''); }

  // ---------- 目前進度、每天實際 ----------
  function pctOf(done, target) { return target > 0 ? Math.min(100, Math.round(done / target * 100)) : (done > 0 ? 100 : 0); }
  function barHtml(pct, cls) { return '<div class="pc-bar ' + (cls || '') + '" title="' + pct + '%"><i style="width:' + pct + '%"></i></div>'; }
  function progressData(R) {
    var A = actSum('fold'), P = actSum('pack'), need = R.allNeed || {}, pack = R.allPack || {}, ids = Object.keys(need), ord = (R.mats || []).map(function (m) { return m.id; });
    Object.keys(A).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    ids.sort(function (a, b) { var ia = ord.indexOf(a), ib = ord.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
    var d = { mats: [], groups: [], tf: 0, tb: 0, tn: 0, tl: 0, df: 0, tp: 0, dp: 0 };
    ids.forEach(function (id) {
      var m = R.src.matById[id], tgt = Math.ceil(num(need[id]) - 1e-9), base = Math.min(tgt, num((R.allBase || {})[id])), net = Math.max(0, tgt - base), done = num(A[id]), st = X.materialStock(id) || {};
      d.mats.push({ id: id, m: m, name: m ? m.name : id, short: m ? shortName(m) : id, target: tgt, base: base, net: net, done: done, left: Math.max(0, net - done), pct: pctOf(done, net), stockFolded: num(st.folded) });
      d.tf += tgt; d.tb += base; d.tn += net; d.df += Math.min(done, net || done); d.tl += Math.max(0, net - done);
    });
    GROUPS.forEach(function (g) {
      var tgt = Math.round(num(pack[g])), done = num(P[g]);
      if (!(tgt > 0) && !(done > 0)) return;
      d.groups.push({ g: g, target: tgt, done: done, left: Math.max(0, tgt - done), pct: pctOf(done, tgt) });
      d.tp += tgt; d.dp += Math.min(done, tgt || done);
    });
    d.foldPct = pctOf(d.df, d.tn); d.packPct = pctOf(d.dp, d.tp);
    return d;
  }
  function learnNote(R) {
    var rows = (R.mats || []).filter(function (m) { return m.secSrc === 'learn' && LEARN[m.id]; });
    if (!rows.length) return '';
    return X.ui.banner('info', '<b>折盒效率已依實際折盒紀錄調整</b>（折盒頁有填人員、起訖時間的場次）：' + rows.map(function (m) { var L = LEARN[m.id]; return esc(m.short) + ' ' + fmt(L.base) + ' → <b>' + fmt(L.sec) + '</b> 秒／個（每人每小時約 ' + fmt(L.perHour, 1) + ' 個，' + L.sess + ' 場）'; }).join('；') + '。紀錄越多越準；到「設定」可以關閉或手動指定秒數。');
  }
  // 全檔期要用：計算明細（每個禮盒、每個批次怎麼算出盒數，再乘配方成各盒子的個數）
  function calcCard(R) {
    var src = R.src, tr = src.trace || [], p = R.p;
    if (!tr.length) return '';
    tr = tr.slice().sort(function (a, b) { return a.arr < b.arr ? -1 : (a.arr > b.arr ? 1 : (String(a.pr.name).localeCompare(String(b.pr.name)))); });
    var sum = { rawAll: 0, direct: 0, est: 0, q: 0, use: 0 }, grp = {}, rows = tr.map(function (t) {
      var use = t.entry ? t.entry.qty : 0, note = '';
      if (t.skip) note = '到貨日早於 ' + md(fromArrOf(p, t.egg)) + '，不排';
      else if (t.entry && use !== t.q) note = '蛋捲總需求固定為 ' + fmt(src.eggTotal) + ' 盒：' + (use < t.q ? '扣 ' + fmt(t.q - use) : '補 ' + fmt(use - t.q));
      sum.rawAll += t.rawAll; sum.direct += t.direct; sum.est += t.est; sum.q += t.q; sum.use += use;
      var g = grp[t.grp] || (grp[t.grp] = { q: 0, use: 0 }); g.q += t.q; g.use += use;
      return '<tr' + (t.skip ? ' class="pc-skip"' : '') + '><td>' + esc(t.pr.name || t.pr.code) + '</td><td>' + md(t.arr) + '</td><td class="num">' + fmt(t.rawAll) + '</td><td class="num">' + (t.direct ? '−' + fmt(t.direct) : '') + '</td><td class="num">' + fmt(t.est) + '</td><td class="num">' + fmt(t.pct, 0) + '%</td><td class="num">' + fmt(t.q) + '</td><td class="small">' + esc(note) + '</td><td class="num"><b>' + fmt(use) + '</b></td></tr>';
    }).join('');
    var foot = '<tr class="pc-sum"><td><b>合計</b></td><td></td><td class="num">' + fmt(sum.rawAll) + '</td><td class="num">' + (sum.direct ? '−' + fmt(sum.direct) : '') + '</td><td class="num">' + fmt(sum.est) + '</td><td></td><td class="num">' + fmt(sum.q) + '</td><td></td><td class="num"><b>' + fmt(sum.use) + '</b></td></tr>';
    var t1 = '<div class="tablewrap"><table class="x-table pc-calc"><thead><tr><th>禮盒</th><th>到貨日</th><th class="num">預估合計（各單位）</th><th class="num">扣直送（京站、A11）</th><th class="num">預估</th><th class="num">採購％</th><th class="num">本批盒數</th><th>調整</th><th class="num">採用盒數</th></tr></thead><tbody>' + rows + foot + '</tbody></table></div>';
    var gtxt = Object.keys(grp).map(function (g) { return GROUP_LABEL[g] + ' ' + fmt(grp[g].use) + ' 盒'; }).join('、');
    // 各盒子：每個禮盒採用盒數 × 配方用量
    var byMat = {};
    Object.keys(src.gifts).forEach(function (pid) {
      var g = src.gifts[pid], use = 0; tr.forEach(function (t) { if (t.pid === pid && t.entry) use += t.entry.qty; });
      if (!(use > 0)) return;
      g.mats.forEach(function (x) { (byMat[x.mid] = byMat[x.mid] || []).push({ name: g.p.name || g.p.code, use: use, qty: x.qty }); });
    });
    var mrows = Object.keys(byMat).map(function (mid) {
      var m = src.matById[mid], tot = 0, parts = byMat[mid].map(function (x) { tot += x.use * x.qty; return esc(x.name) + ' ' + fmt(x.use) + ' × ' + fmt(x.qty, 2); });
      var gross = Math.ceil(tot - 1e-9), base = R.allBase ? num(R.allBase[mid]) : 0;
      return '<tr><td>' + esc(m ? X.materialLabel(m) : mid) + '</td><td class="small">' + parts.join('<br>') + '</td><td class="num"><b>' + fmt(gross) + '</b></td><td class="num">' + (base ? '−' + fmt(base) : '0') + '</td><td class="num">' + fmt(Math.max(0, gross - base)) + '</td></tr>';
    }).join('');
    var t2 = '<p class="small" style="margin:10px 0 4px"><b>再乘配方，得到各盒子「全檔期要用」</b>；另外列出原本場內已折好的（登記折盒之前就有的已折盒' + (validDate(p.actFrom) ? '，算到 ' + p.actFrom + ' 的前一天' : '，只算初始庫存') + '），扣掉後再減「實際已折」就是「尚須折盒」（見上面「目前進度」）</p><div class="tablewrap"><table class="x-table"><thead><tr><th>盒子</th><th>算式（禮盒採用盒數 × 每盒用量）</th><th class="num">全檔期要用（個）</th><th class="num">原本已折</th><th class="num">扣原本已折後</th></tr></thead><tbody>' + mrows + '</tbody></table></div>';
    return X.ui.card('全檔期要用：計算明細', '<div style="margin:0 0 8px"><button type="button" class="btn primary" data-act="calc-xlsx">匯出 Excel（計算明細、各盒子要用、進度）</button></div><details><summary class="small">展開看每個禮盒、每個批次的算法與數字（上面「目前進度」的全檔期要用、折盒頁的「今年預估需要」都是這裡的合計）</summary>' +
      '<p class="small" style="margin:8px 0">算法：<b>每個禮盒每週的預估（各單位加總）</b> → 蛋捲<b>扣掉京站、A11 直送</b>' + (p.direct ? '' : '（目前設定：不扣）') + ' → <b>× 採購％</b>（蛋捲 ' + fmt(num(p.pctEgg), 0) + '%、費雪 ' + fmt(num(p.pctFee), 0) + '%）→ 進位成整數 = 本批盒數 → 依設定排除或調整 → <b>採用盒數</b>；各盒子個數 = 採用盒數 × 配方每盒用量。目前採用合計：' + esc(gtxt || '—') + '。</p>' + t1 + t2 + '</details>');
  }
  function progressCard(R) {
    var pd = progressData(R);
    if (!pd.mats.length && !pd.groups.length) return '';
    var mrows = pd.mats.map(function (m) {
      return '<tr><td>' + esc(m.m ? X.materialLabel(m.m) : m.name) + '</td><td class="num">' + fmt(m.target) + '</td><td class="num">' + fmt(m.base) + '</td><td class="num"><b>' + fmt(m.done) + '</b></td><td style="min-width:150px">' + barHtml(m.pct, 'pc-bar-f') + '<small>' + m.pct + '%</small></td><td class="num">' + (m.left > 0 ? '<b>' + fmt(m.left) + '</b>' : '<span class="pc-ok">完成</span>') + '</td><td class="num small">' + fmt(m.stockFolded) + '</td></tr>';
    }).join('');
    var grows = pd.groups.map(function (g) {
      return '<tr><td>' + esc(GROUP_LABEL[g.g]) + '</td><td class="num">' + fmt(g.target) + '</td><td class="num"><b>' + fmt(g.done) + '</b></td><td style="min-width:150px">' + barHtml(g.pct, 'pc-bar-p') + '<small>' + g.pct + '%</small></td><td class="num">' + (g.left > 0 ? '<b>' + fmt(g.left) + '</b>' : '<span class="pc-ok">完成</span>') + '</td></tr>';
    }).join('');
    return X.ui.card('目前進度（折盒、裝盒）',
      '<div class="pc-prog"><div><div class="pc-pt">折盒 <b>' + pd.foldPct + '%</b> <small>全檔期要用 ' + fmt(pd.tf) + '、原本已折 ' + fmt(pd.tb) + '，實際已折 ' + fmt(pd.df) + '，尚須折盒 ' + fmt(pd.tl) + ' 個</small></div>' + barHtml(pd.foldPct, 'pc-bar-f') + '</div>' +
      '<div><div class="pc-pt">裝盒 <b>' + pd.packPct + '%</b> <small>實際 ' + fmt(pd.dp) + '／全檔期要裝 ' + fmt(pd.tp) + ' 盒</small></div>' + barHtml(pd.packPct, 'pc-bar-p') + '</div></div>' +
      (mrows ? '<div class="tablewrap"><table class="x-table pc-mats"><thead><tr><th>盒子</th><th class="num">全檔期要用</th><th class="num" title="登記折盒之前場內就有的已折盒">原本已折</th><th class="num">實際已折</th><th>進度（實際 ÷ 要用扣原本已折）</th><th class="num" title="全檔期要用 － 原本已折 － 實際已折">尚須折盒</th><th class="num">庫存已折盒</th></tr></thead><tbody>' + mrows + '</tbody></table></div>' : '') +
      (grows ? '<div class="tablewrap" style="margin-top:10px"><table class="x-table pc-mats"><thead><tr><th>禮盒</th><th class="num">全檔期要裝</th><th class="num">實際已裝</th><th>進度</th><th class="num">還差</th></tr></thead><tbody>' + grows + '</tbody></table></div>' : '') +
      '<p class="small" style="margin:8px 0 0">全檔期要用／要裝的量＝所有週的預估禮盒 × 配方，包含已經過去的週；蛋捲已扣直送門市。<b>尚須折盒＝全檔期要用 － 原本已折（登記折盒之前場內就有的已折盒）－ 實際已折</b>，進度＝實際已折 ÷（全檔期要用 － 原本已折）。<b>只計這裡填的實際量</b>，和「折盒」頁登記的庫存（右邊「庫存已折盒」）分開算，不會重複。</p>');
  }
  function actualCard(R) {
    var pd = progressData(R), p = R.p, A = actStore(), set = {}, mk = {}, i;
    R.dates.forEach(function (d) { set[d] = 1; });
    var man = isObj(store().actual) ? store().actual : {}, recent = addDays(R.today, -45);
    Object.keys(A).forEach(function (d) { if (d >= recent || man[d]) set[d] = 1; }); // 折盒頁登記很早以前的日期不全部列出來（進度合計仍然都算）
    set[R.today] = 1;
    (view.extra || []).forEach(function (d) { set[d] = 1; });
    var list = Object.keys(set).filter(validDate).sort();
    R.mats.forEach(function (m, k) { mk[m.id] = k; });
    var price = function (id) { var m = R.mats[mk[id]]; if (m) return m.price; var mm = R.src.matById[id]; return mm ? matCfg(mm, p).price : num(p.priceFold); };
    var head = '<tr><th rowspan="2">日期</th>' + (pd.mats.length ? '<th colspan="' + pd.mats.length + '">實際折盒（個）</th>' : '') + (pd.groups.length ? '<th colspan="' + pd.groups.length + '">實際裝盒（盒）</th>' : '') + '<th rowspan="2" class="num">當天計件（元）</th></tr><tr>' +
      pd.mats.map(function (m) { return '<th title="' + esc(m.name) + '">' + esc(m.short) + '</th>'; }).join('') + pd.groups.map(function (g) { return '<th>' + esc(GROUP_SHORT[g.g]) + '</th>'; }).join('') + '</tr>';
    var sumF = {}, sumP = {}, sumPay = 0;
    var rows = list.map(function (d) {
      var idx = R.idx[d], pay = 0, isToday = d === R.today, hol = R.hol[d] ? ' <small>' + esc(R.hol[d]) + '</small>' : (dow(d) === 0 || dow(d) === 6 ? ' <small>假日</small>' : '');
      var cells = pd.mats.map(function (m) {
        var v = actVal(d, 'fold', m.id), plan = idx != null && mk[m.id] != null ? R.sim.days[idx].fold[mk[m.id]] : 0;
        if (v != null) { pay += v * price(m.id); sumF[m.id] = (sumF[m.id] || 0) + v; }
        if (actAuto(d, m.id)) return '<td class="pc-auto" title="折盒頁登記的合計（要改請到「折盒」頁改登記）"><b>' + fmt(v) + '</b><small>折盒頁</small></td>';
        return '<td><input type="number" min="0" step="1" inputmode="numeric" data-ac="fold" data-date="' + d + '" data-key="' + esc(m.id) + '" value="' + (v != null ? esc(v) : '') + '" placeholder="' + (plan > 0 ? esc(plan) : '') + '" aria-label="' + md(d) + ' 實際折 ' + esc(m.name) + '">' + (plan > 0 ? '<div class="pc-plan">計畫 ' + fmt(plan) + '</div>' : '') + '</td>';
      }).join('') + pd.groups.map(function (g) {
        var v = actVal(d, 'pack', g.g), plan = idx != null && R.packG[g.g] ? R.packG[g.g][idx] : 0;
        if (v != null) { pay += v * num(p.pricePack); sumP[g.g] = (sumP[g.g] || 0) + v; }
        return '<td><input type="number" min="0" step="1" inputmode="numeric" data-ac="pack" data-date="' + d + '" data-key="' + g.g + '" value="' + (v != null ? esc(v) : '') + '" placeholder="' + (plan > 0 ? esc(plan) : '') + '" aria-label="' + md(d) + ' 實際裝 ' + esc(GROUP_LABEL[g.g]) + '">' + (plan > 0 ? '<div class="pc-plan">計畫 ' + fmt(plan) + '</div>' : '') + '</td>';
      }).join('');
      sumPay += pay;
      return '<tr' + (isToday ? ' class="pc-today"' : '') + '><td class="pc-adate"><b>' + md(d) + '</b>（' + WD[dow(d)] + '）' + (isToday ? ' <span class="pc-arr">今天</span>' : '') + hol + '</td>' + cells + '<td class="num">' + (pay ? money(pay) : '') + '</td></tr>';
    }).join('');
    var foot = '<tr class="pc-sum"><td><b>實際合計</b></td>' + pd.mats.map(function (m) { return '<td class="num"><b>' + fmt(sumF[m.id] || 0) + '</b></td>'; }).join('') + pd.groups.map(function (g) { return '<td class="num"><b>' + fmt(sumP[g.g] || 0) + '</b></td>'; }).join('') + '<td class="num"><b>' + money(sumPay) + '</b></td></tr>';
    if (!pd.mats.length && !pd.groups.length) return '';
    return X.ui.card('每天實際（折盒、裝盒）',
      '<div class="pc-addrow"><label class="small">要補填別天：<input type="date" id="pcAcDate" value="' + esc(R.today) + '"></label><button type="button" class="btn gray" data-act="ac-add" style="min-height:32px">加入這一天</button></div>' +
      '<div class="tablewrap pc-acwrap"><table class="x-table pc-act"><thead>' + head + '</thead><tbody>' + rows + foot + '</tbody></table></div>' +
      '<p class="small" style="margin:8px 0 0"><b>實際折盒＝「折盒」頁登記的折盒合計</b>（自動帶入，標「折盒頁」的格子不能在這裡改，要改請到「折盒」頁修改登記；折盒頁沒登記的那天、那個盒子，才可以手動填）。<b>實際裝盒</b>要在這裡填（合格數），灰字是行事曆的計畫量；填完離開格子就存檔，大家看到的一樣。上面的進度與「計件資料」的實際欄都用這裡的數字。<b>只是記錄</b>，不會改變排程，也不會改庫存。不在行事曆上的日子（例如過去的日子）用上面的日期加入。</p>');
  }

  function dayCell(R, d) {
    var i = R.idx[d];
    if (R.hol[d]) return '<div class="pc-day pc-hol"><div class="pc-dh"><b>' + md(d) + '</b></div><div class="pc-big">放假<small>' + esc(R.hol[d]) + '</small></div></div>';
    if (i == null) return '<div class="pc-day pc-off"><div class="pc-dh"><b>' + md(d) + '</b></div></div>';
    var f = dayFolds(R, i), k = dayPacks(R, i), ppl = R.people[i], fx = R.fixed[i] != null, o = dayOverride(d), hx = o.hours != null && o.hours !== '';
    var kind = !ppl ? 'pc-idle' : (f.length && k.length ? 'pc-both' : (f.length ? 'pc-fold' : (k.length ? 'pc-pack' : 'pc-idle')));
    var sd = R.sim.days[i], warn = R.day[i].warn;
    var h = '<div class="pc-day ' + kind + (warn.length ? ' pc-has-warn' : '') + '">' +
      '<div class="pc-dh"><b>' + md(d) + '</b>' + (R.arrivals[d] ? '<span class="pc-arr">★到貨</span>' : '') + '</div>' +
      '<div class="pc-inp"><label title="' + (fx ? '手動設定（清空＝改回系統建議）' : '系統建議；改了就固定') + '"><input type="number" min="0" step="1" inputmode="numeric" class="' + (fx ? 'pc-fixed' : '') + '" data-pc="people" data-date="' + d + '" value="' + ppl + '" aria-label="' + md(d) + ' 人數">人</label>' +
      '<span>×</span><label title="' + (hx ? '手動設定（清空＝改回預設）' : '預設時數；改了就固定') + '"><input type="number" min="0" step="0.5" inputmode="decimal" class="' + (hx ? 'pc-fixed' : '') + '" data-pc="hours" data-date="' + d + '" value="' + R.hours[i] + '" aria-label="' + md(d) + ' 每人時數">小時</label></div>';
    if (!ppl && !f.length && !k.length) h += '<div class="pc-big">不用來</div>';
    if (f.length) h += '<div class="pc-ln"><i class="pc-tf">折</i><span>' + chips(f, 'pc-cf') + '</span></div>';
    if (k.length) h += '<div class="pc-ln"><i class="pc-tp">裝</i><span>' + chips(k, 'pc-cp') + '</span></div>';
    if (ppl) h += '<div class="pc-meta">需 ' + hrs(sd.needSec) + '／排 ' + hrs(sd.capSec) + ' 小時・' + money(R.day[i].pay) + ' 元</div>';
    var af = actDayTotal(d, 'fold'), ap = actDayTotal(d, 'pack');
    if (af || ap) h += '<div class="pc-act-ln">實際 ' + (af ? '折 ' + fmt(af) : '') + (af && ap ? '／' : '') + (ap ? '裝 ' + fmt(ap) : '') + '</div>';
    if (warn.length) h += '<div class="pc-warn">' + warn.map(esc).join('<br>') + '</div>';
    // 調整數量：每種盒子要折幾個、每種禮盒要裝幾盒（金框＝手動；清空＝改回系統建議）
    var ov = dayOverride(d), nAdj = (isObj(ov.fold) ? Object.keys(ov.fold).length : 0) + (isObj(ov.pack) ? Object.keys(ov.pack).length : 0);
    var rowsA = R.mats.map(function (m, k) {
      var has = isObj(ov.fold) && ov.fold[m.id] != null && ov.fold[m.id] !== '';
      return '<label class="pc-qi"><i class="pc-tf">折</i><span title="' + esc(m.name) + '">' + esc(m.short) + '</span><input type="number" min="0" step="1" inputmode="numeric" class="' + (has ? 'pc-fixed' : '') + '" data-pq="fold" data-date="' + d + '" data-key="' + esc(m.id) + '" value="' + sd.fold[k] + '" aria-label="' + md(d) + ' 折 ' + esc(m.name) + '"></label>';
    }).join('') + R.groups.map(function (g) {
      var has = isObj(ov.pack) && ov.pack[g] != null && ov.pack[g] !== '';
      return '<label class="pc-qi"><i class="pc-tp">裝</i><span title="' + esc(GROUP_LABEL[g]) + '">' + esc(GROUP_SHORT[g]) + '</span><input type="number" min="0" step="1" inputmode="numeric" class="' + (has ? 'pc-fixed' : '') + '" data-pq="pack" data-date="' + d + '" data-key="' + g + '" value="' + R.packG[g][i] + '" aria-label="' + md(d) + ' 裝 ' + esc(GROUP_LABEL[g]) + '"></label>';
    }).join('');
    h += '<details class="pc-adj" data-adj="' + d + '"' + (view.adj[d] ? ' open' : '') + '><summary>調整數量' + (nAdj ? '<b class="pc-adjn">已改 ' + nAdj + '</b>' : '') + '</summary>' + rowsA + '<div class="small">金框＝手動；清空＝改回系統建議</div></details>';
    return h + '</div>';
  }

  function calendarHtml(R) {
    var first = R.dates[0], last = R.dates[R.dates.length - 1], out = '<div class="pc-cal"><div class="pc-row pc-head"><div>週</div><div>星期一</div><div>星期二</div><div>星期三</div><div>星期四</div><div>星期五</div><div>本週</div></div>';
    for (var mon = mondayOf(first); mon <= last; mon = addDays(mon, 7)) {
      var wk = [0, 1, 2, 3, 4].map(function (j) { return addDays(mon, j); }), ppl = 0, tags = {};
      wk.forEach(function (d) {
        var i = R.idx[d];
        if (i == null) return;
        ppl += R.people[i];
        if (dayFolds(R, i).length) tags[phaseOf(R, i) || '折盒'] = true;
        if (dayPacks(R, i).length) tags['裝盒'] = true;
      });
      var tg = ['先折', '折盒', '補折', '裝盒'].filter(function (t) { return tags[t]; }).map(function (t) { return '<span class="pc-ph pc-ph-' + ({ 先折: 'f', 折盒: 'f', 補折: 'r', 裝盒: 'p' })[t] + '">' + t + '</span>'; }).join('');
      out += '<div class="pc-row"><div class="pc-wk"><b>' + md(mon) + '</b><small>那一週</small>' + (tg || '<span class="pc-ph pc-ph-n">休息</span>') + '</div>' +
        wk.map(function (d) { return d < first || d > last ? (R.hol[d] ? dayCell(R, d) : '<div class="pc-day pc-out"></div>') : dayCell(R, d); }).join('') +
        '<div class="pc-tot"><b>' + (ppl || '—') + '</b><small>' + (ppl ? '人次' : '') + '</small></div></div>';
    }
    return out + '</div>';
  }

  // 次要的明細卡：預設收合，點標題展開（版面最上方留給進度與行事曆）
  function foldCard(title, body) { return X.ui.card(title, '<details><summary class="small">展開</summary>' + body + '</details>'); }
  function matsTable(R) {
    var rows = R.mats.map(function (m) {
      var pool = R.pools[m.pool], short = pool && pool.need > pool.unf + 1e-6 && pool.mats[0] === m;
      return '<tr><td>' + esc(X.materialLabel(m.m)) + '<div class="small">' + esc(m.usedBy.join('、')) + '用　折一個 ' + fmt(m.sec) + ' 秒' + (m.secSrc === 'learn' ? '（依實際折盒紀錄）' : (m.secSrc === 'manual' ? '（手動）' : '')) + '</div></td>' +
        '<td class="num">' + fmt(m.init) + '</td><td class="num">' + fmt(Math.ceil(m.need - 1e-9)) + '</td><td class="num"><b>' + fmt(m.total) + '</b></td>' +
        '<td class="num">' + fmt(m.cap1) + '</td><td class="num">' + fmt(m.before) + '</td><td class="num">' + fmt(m.after) + '</td>' +
        '<td class="num">' + (m.left > 0 ? '<b class="pc-bad">' + fmt(m.left) + '</b>' : '0') + '</td><td class="num">' + fmt(m.scrapExtra) + '</td>' +
        '<td class="num">' + fmt(m.unfolded) + (m.pooled ? '<div class="small">共用</div>' : '') + (short ? '<div class="pc-bad small">不夠 ' + fmt(Math.ceil(pool.need - pool.unf)) + '</div>' : '') + '</td></tr>';
    }).join('');
    return '<div class="tablewrap"><table class="x-table pc-mats"><thead><tr><th>盒子</th><th class="num">已折好</th><th class="num">這次要裝用掉</th><th class="num">還要折</th><th class="num">先折上限（' + fmt(num(R.p.ratio)) + '%）</th><th class="num">補折日前排了</th><th class="num">補折日起排了</th><th class="num">還沒排到</th><th class="num">報廢要多準備</th><th class="num">未折盒庫存</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="small" style="margin:8px 0 0">已折好＝包材庫存的已折盒（首頁同一套算法）；這次要裝用掉＝排進行事曆的禮盒 × 配方用量；還要折＝用掉－已折好。「還沒排到」大於 0＝人力不夠，請在行事曆加人或加時數。報廢要多準備＝照折盒報廢率（' + fmt(num(R.p.scrap), 1) + '%）多折、不計件的量。</p>';
  }

  function payTable(R) {
    var rows = [], p = R.p, A = actSum('fold'), P = actSum('pack'), seen = {};
    R.mats.forEach(function (m) { seen[m.id] = 1; if (m.placed > 0 || num(A[m.id]) > 0) rows.push({ n: '折：' + m.name, plan: m.placed, act: num(A[m.id]), u: '個', price: m.price }); });
    Object.keys(A).forEach(function (id) { if (seen[id] || !(num(A[id]) > 0)) return; var mm = R.src.matById[id]; rows.push({ n: '折：' + (mm ? mm.name : id), plan: 0, act: num(A[id]), u: '個', price: mm ? matCfg(mm, p).price : num(p.priceFold) }); });
    GROUPS.forEach(function (g) {
      var q = R.packG && R.packG[g] ? R.packG[g].reduce(function (a, v) { return a + v; }, 0) : 0;
      if (q > 0 || num(P[g]) > 0) rows.push({ n: '裝：' + GROUP_LABEL[g], plan: q, act: num(P[g]), u: '盒', price: num(p.pricePack) });
    });
    var sp = 0, sa = 0;
    rows.forEach(function (r) { sp += r.plan * r.price; sa += r.act * r.price; });
    return '<div class="tablewrap"><table class="x-table"><thead><tr><th>項目</th><th class="num">計畫數量</th><th class="num">實際數量</th><th class="num">單價（元）</th><th class="num">計畫金額</th><th class="num">實際金額</th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td>' + esc(r.n) + '</td><td class="num">' + fmt(r.plan) + ' ' + r.u + '</td><td class="num">' + (r.act ? '<b>' + fmt(r.act) + '</b> ' + r.u : '<span class="small">—</span>') + '</td><td class="num">' + fmt(r.price, 2) + '</td><td class="num">' + money(r.plan * r.price) + '</td><td class="num">' + (r.act ? '<b>' + money(r.act * r.price) + '</b>' : '<span class="small">—</span>') + '</td></tr>'; }).join('') +
      '<tr class="pc-sum"><td><b>合計</b></td><td></td><td></td><td></td><td class="num"><b>' + money(sp) + '</b></td><td class="num"><b>' + money(sa) + '</b></td></tr></tbody></table></div>' +
      '<p class="small" style="margin:8px 0 0">計畫＝行事曆排的量；<b>實際＝上面「每天實際」填的累計</b>（計件照合格數、實際欄為準）。折壞（報廢 ' + fmt(num(p.scrap), 1) + '%）、裝錯重裝（' + fmt(num(p.err), 1) + '%）的時間已經算進每天需要的工時，但不另外計件。同一天最多 ' + R.tot.maxPeople + ' 人。</p>';
  }

  // 蛋捲不裝盒的週：行事曆每一週一個勾選
  function noPackField(R) {
    var weeks = [], seen = {}, on = noPackSet(R.p);
    (R.dates || []).forEach(function (d) { var m = mondayOf(d); if (!seen[m]) { seen[m] = true; weeks.push(m); } });
    Object.keys(on).forEach(function (m) { if (!seen[m]) { seen[m] = true; weeks.push(m); } });
    weeks.sort();
    if (!weeks.length) return '';
    return '<div class="x-field"><span>蛋捲不裝盒的週（勾選的那一週，蛋捲不排裝盒；折盒照排，也不算進全檔期要裝）</span><div style="display:flex;flex-wrap:wrap;gap:6px 14px">' +
      weeks.map(function (m, i) { return '<label class="x-check"><input type="checkbox" data-pnw="' + m + '"' + (on[m] ? ' checked' : '') + '> 第 ' + (i + 1) + ' 週（' + md(m) + '）</label>'; }).join('') + '</div></div>';
  }
  function settingsHtml(R) {
    var p = R.p, inp = function (k, label, val, type, step, hint) {
      return '<label class="x-field"><span>' + esc(label) + '</span><input type="' + (type || 'number') + '" data-pp="' + k + '" value="' + esc(val) + '"' + (step ? ' step="' + step + '"' : '') + (type === 'number' || !type ? ' min="0"' : '') + '>' + (hint ? '<small class="pc-hint">' + esc(hint) + '</small>' : '') + '</label>';
    };
    var chk = function (k, label, on) { return '<label class="x-check"><input type="checkbox" data-pp="' + k + '"' + (on ? ' checked' : '') + '> ' + esc(label) + '</label>'; };
    var form = '<div class="x-form">' +
      inp('start', '行事曆從哪天開始', validDate(p.start) ? p.start : R.start, 'date', '', '空白或比今天早＝從今天開始') +
      inp('actFrom', '實際折盒：只算這天（含）以後的折盒頁登記', validDate(p.actFrom) ? p.actFrom : '', 'date', '', '空白＝折盒頁所有登記都算進進度；如果舊檔期的折盒也在裡面，填這次開始折盒的日期') +
      inp('eggTotal', '蛋捲總需求固定為（盒）', num(p.eggTotal) > 0 ? p.eggTotal : '', 'number', '1', '空白＝照業績預估；填了就把蛋捲總需求調成這個數字：比預估多的從最早到貨的批次扣，比預估少的補在最後一批') +
      inp('eggFromArr', '蛋捲：只排這天（含）以後到貨的批次', validDate(p.eggFromArr) ? p.eggFromArr : '', 'date', '', '空白＝跟下面一樣；填了只對蛋捲有效（費雪不受影響）。蛋捲前幾批已經處理、不歸這裡排的話填這個；有填的話「蛋捲總需求固定為」請清空，兩個不要同時用') +
      inp('fromArr', '只排這天（含）以後到貨的批次', validDate(p.fromArr) ? p.fromArr : '', 'date', '', '空白＝全部；之前到貨、已經折裝好或不歸這裡處理的批次就不排、也不算進總需求') +
      noPackField(R) +
      inp('hours', '每人每天工時（預設，小時）', p.hours, 'number', '0.5') +
      inp('base', '先折期間每天至少幾人', p.base, 'number', '1') +
      inp('p1End', '先折期限（這天前要折到先折上限）', R.p1End || '', 'date') +
      inp('ratio', '先折比例（%）', p.ratio, 'number', '5') +
      inp('reserveStart', '補折開始日（這天起才折剩下的）', R.reserveStart || '', 'date') +
      inp('lookahead', '急需：往後看幾個工作天', p.lookahead, 'number', '1') +
      inp('priceFold', '折盒單價（元／個）', p.priceFold, 'number', '0.05', '底、蓋預設各算一半') +
      inp('pricePack', '裝盒單價（元／盒）', p.pricePack, 'number', '0.05') +
      inp('scrap', '折盒報廢率（%）', p.scrap, 'number', '0.1') +
      inp('err', '裝盒錯誤率（%）', p.err, 'number', '0.1') +
      inp('learnDays', '折盒效率：看最近幾天的折盒紀錄', p.learnDays, 'number', '1', '折盒頁有填人員、起訖時間的場次') +
      inp('pctEgg', '蛋捲裝盒量＝預估的幾 %', p.pctEgg, 'number', '5') +
      inp('pctFee', '費雪裝盒量＝預估的幾 %', p.pctFee, 'number', '5') +
      '</div><div class="pc-checks">' + chk('learn', '折盒秒數依實際折盒紀錄自動調整（沒手動填秒數的盒子）', p.learn !== false) + chk('direct', '蛋捲扣掉直送門市（京站、A11）', p.direct) + chk('useGiftStock', '扣掉已經裝好的禮盒（總表現貨），先抵最早的批次', p.useGiftStock) + '</div>';
    var packSec = '<div class="pc-sub"><b>裝盒秒數（一盒）</b><div class="pc-inline">' + GROUPS.map(function (g) {
      return '<label>' + esc(GROUP_LABEL[g]) + ' <input type="number" min="1" step="1" data-ps="' + g + '" value="' + p.packSec[g] + '"> 秒</label>';
    }).join('') + '</div></div>';
    // 盒子：這次禮盒配方裡用到的包材（勾選＝要折）
    var used = {};
    Object.keys(R.src.gifts).forEach(function (pid) { (X.recipes() || []).forEach(function (r) { if (r && String(r.productId) === pid) used[String(r.materialId)] = true; }); });
    var mrows = Object.keys(used).map(function (mid) { return R.src.matById[mid]; }).filter(Boolean).sort(function (a, b) { return String(a.code || '').localeCompare(String(b.code || ''), 'zh-TW', { numeric: true }); }).map(function (m) {
      var c = matCfg(m, p), id = esc(String(m.id));
      var L = LEARN[String(m.id)];
      return '<tr><td><label class="x-check"><input type="checkbox" data-pm="on" data-mid="' + id + '"' + (c.on ? ' checked' : '') + '> ' + esc(X.materialLabel(m)) + '</label></td>' +
        '<td><input type="number" min="1" step="1" data-pm="sec" data-mid="' + id + '" value="' + c.sec + '"' + (c.on ? '' : ' disabled') + ' class="' + (c.secSrc === 'manual' ? 'pc-fixed' : '') + '"> 秒' + (c.secSrc === 'learn' ? ' <small class="pc-hint">實際效率</small>' : (c.secSrc === 'manual' ? ' <small class="pc-hint">手動（清空＝改用學習／預設）</small>' : '')) + '</td>' +
        '<td class="small">' + (L ? '每人每小時約 <b>' + fmt(L.perHour, 1) + '</b> 個<br>依 ' + L.sess + ' 場、' + fmt(L.n) + ' 個紀錄（原本 ' + fmt(L.base) + ' 秒）' : '還沒有計時紀錄') + '</td>' +
        '<td><input type="number" min="0" step="0.05" data-pm="price" data-mid="' + id + '" value="' + c.price + '"' + (c.on ? '' : ' disabled') + '> 元</td></tr>';
    }).join('');
    var mats = '<div class="pc-sub"><b>要折的盒子（勾選＝排進行事曆）</b><div class="tablewrap"><table class="x-table pc-mset"><thead><tr><th>包材（這次禮盒配方用到的）</th><th>折一個幾秒</th><th>實際折盒效率（折盒頁的計時紀錄）</th><th>計件單價</th></tr></thead><tbody>' + (mrows || '<tr><td colspan="4">目前沒有禮盒有預估量</td></tr>') + '</tbody></table></div></div>';
    var hol = '<div class="pc-sub"><b>放假日（不出勤）</b><p class="small" style="margin:2px 0 6px">一行一天：日期 名稱（例：2027-02-05 除夕）。週六、週日一定不排。</p><textarea data-pp="holidayText" rows="5" class="pc-hol-text">' + esc(holidayText(p, R.start)) + '</textarea></div>';
    var btns = '<div class="pc-btns"><button type="button" class="btn gray" data-act="reset-days">每天人數、時數、折盒裝盒數量全部改回系統建議</button><button type="button" class="btn gray" data-act="reset-params">設定全部改回預設</button></div>';
    return '<details class="pc-set"' + (view.open ? ' open' : '') + '><summary>設定（時數、比例、單價、秒數、放假日、要折的盒子）</summary>' + form + packSec + mats + hol + btns + '</details>';
  }

  function render(el) {
    var R;
    try { R = build(); } catch (e) { console.error(e); el.innerHTML = X.ui.banner('bad', '行事曆計算失敗：' + esc(e.message)); return; }
    var intro = '<p class="small" style="margin:0 0 12px">依「業績預估」每週的盒數（到貨日＝區間起往前一週的星期三，當週三～五裝完）和包材已折盒庫存，排每天要來幾個人、折多少、裝多少。' +
      '<b>每天的人數、時數都可以改</b>（改過的格子有金框，清空就改回系統建議），折盒數量會跟著重新分配。只影響這一頁，不會改庫存。</p>';
    if (!R.dates.length) {
      el.innerHTML = intro + (R.allNeed ? progressCard(R) : '') + X.ui.empty('從 ' + md(R.start) + ' 起沒有要裝的禮盒：請先到「業績預估」填這次檔期的預估，或檢查「設定」的開始日期。') + (R.allNeed ? actualCard(R) : '') + settingsHtml(R);
      bind(el); return;
    }
    var t = R.tot, sim = R.sim, first = R.dates[0], last = R.dates[R.dates.length - 1];
    var kpis = X.ui.kpis([
      { label: '要來的天數', value: t.days + ' 天', tone: 'info', sub: md(first) + '～' + md(last) },
      { label: '總人次', value: fmt(t.shifts) + ' 人次', tone: 'info', sub: '同一天最多 ' + t.maxPeople + ' 人' },
      { label: '需要／排定工時', value: hrs(t.needSec) + '／' + hrs(t.capSec), tone: t.needSec > t.capSec + 1 ? 'bad' : 'ok', sub: '小時（含報廢、重裝）' },
      { label: '計件金額（約）', value: money(t.pay) + ' 元', tone: 'muted', sub: '折 ' + fmt(t.fold) + ' 個、裝 ' + fmt(t.pack) + ' 盒' },
      { label: '先折 ' + fmt(num(R.p.ratio)) + '%', value: sim.p1Idx >= 0 ? md(R.dates[sim.p1Idx]) + ' 折完' : '折不到', tone: sim.p1Idx >= 0 && R.dates[sim.p1Idx] <= R.p1End ? 'ok' : 'warn', sub: '期限 ' + md(R.p1End) },
      { label: '全部折完', value: sim.allIdx >= 0 ? md(R.dates[sim.allIdx]) : '還有 ' + fmt(sim.unplaced) + ' 個', tone: sim.allIdx >= 0 ? 'ok' : 'bad', sub: '補折從 ' + md(R.reserveStart) + ' 起' }
    ]);
    var diffTxt = Object.keys(R.packDiff || {}).map(function (g) { return GROUP_LABEL[g] + '排定的總量比需求' + (R.packDiff[g] > 0 ? '多 ' : '少 ') + fmt(Math.abs(R.packDiff[g])) + ' 盒'; }).join('、');
    var diffBanner = diffTxt ? X.ui.banner('warn', '你手動改的裝盒量讓總量和預估需求不一樣：' + esc(diffTxt) + '。要調整請改其他天的裝盒量，或清空改回系統建議。') : '';
    var warnBanner = diffBanner + (t.warnDays ? X.ui.banner('bad', '有 ' + t.warnDays + ' 天人力不夠（行事曆紅字）：請在那幾天或前幾天加人、加時數，或把人數改回系統建議。') :
      (sim.unplaced > 0 ? X.ui.banner('warn', '還有 ' + fmt(sim.unplaced) + ' 個盒子排不進去，請加人或加時數。') : ''));
    var npw = Object.keys(noPackSet(R.p)).sort(), noPackNote = npw.length ? '蛋捲 ' + npw.map(function (d) { return md(d) + ' 那一週'; }).join('、') + '不排裝盒（折盒照排）。' : '';
    var stockNote = Object.keys(R.stockUsed).length ? '已經裝好的禮盒先抵掉：' + Object.keys(R.stockUsed).map(function (pid) { var g = R.src.gifts[pid]; return esc((g && g.p && g.p.name) || pid) + ' ' + fmt(R.stockUsed[pid]) + ' 盒'; }).join('、') + '。' : '';
    var legend = '<div class="pc-legend"><span><i class="pc-tf">折</i>折盒</span><span><i class="pc-tp">裝</i>裝盒</span><span><span class="pc-arr">★到貨</span>禮盒到貨日</span><span><input type="number" class="pc-fixed" value="3" disabled aria-hidden="true" tabindex="-1">改過（固定）</span>' +
      '<button type="button" class="btn primary" data-act="print">列印一頁版（可存成 PDF）</button></div>';
    el.innerHTML = intro + learnNote(R) + kpis + warnBanner + progressCard(R) +
      X.ui.card('行事曆（' + md(first) + '～' + md(last) + '）', legend + calendarHtml(R) + '<p class="small" style="margin:10px 0 0">蛋捲' + (R.p.direct ? '已扣掉 A11、京站直送門市的量' : '含直送門市') + '；數字都是合格數。' + noPackNote + stockNote + '人數是「系統建議」：先折期限（' + md(R.p1End) + '）前每天至少 ' + num(R.p.base) + ' 人，有缺盒就往前加人，最後扣掉用不到的人。</p>') +
      actualCard(R) +
      foldCard('要折的盒子（每個盒子排了多少、還沒排到多少）', matsTable(R)) +
      foldCard('計件資料', payTable(R)) +
      calcCard(R) +
      settingsHtml(R);
    bind(el);
  }

  // ---------- 修改 ----------
  function saveAndRender(el, mutate) {
    var o = X.ensure('packCal');
    mutate(o);
    var a = document.activeElement, key = a && a.dataset ? (a.dataset.pc ? 'pc|' + a.dataset.pc + '|' + a.dataset.date : (a.dataset.pq ? 'pq|' + a.dataset.pq + '|' + a.dataset.date + '|' + a.dataset.key : a.dataset.ac ? 'ac|' + a.dataset.ac + '|' + a.dataset.date + '|' + a.dataset.key : (a.dataset.pp ? 'pp|' + a.dataset.pp : ''))) : '';
    X.save({ silent: true });
    render(el);
    if (key) {
      var parts = key.split('|'), sel = parts[0] === 'pc' ? '[data-pc="' + parts[1] + '"][data-date="' + parts[2] + '"]' : (parts[0] === 'pq' ? '[data-pq="' + parts[1] + '"][data-date="' + parts[2] + '"][data-key="' + parts[3] + '"]' : parts[0] === 'ac' ? '[data-ac="' + parts[1] + '"][data-date="' + parts[2] + '"][data-key="' + parts[3] + '"]' : '[data-pp="' + parts[1] + '"]'), n = el.querySelector(sel);
      if (n) try { n.focus(); } catch (e) {}
    }
  }
  function setParam(o, k, v) {
    var p = isObj(o.params) ? o.params : (o.params = {});
    if (v === null || v === undefined || v === '') delete p[k]; else p[k] = v;
  }
  function onChange(el, e) {
    var t = e.target;
    if (t.dataset.pq) { // 每天想安排的折盒、裝盒數量
      var qk = t.dataset.pq, qdate = t.dataset.date, qkey = t.dataset.key, qraw = String(t.value).trim(), qv = qraw === '' ? null : Math.max(0, Math.round(num(qraw)));
      saveAndRender(el, function (o) {
        var days = isObj(o.days) ? o.days : (o.days = {}), d = isObj(days[qdate]) ? days[qdate] : (days[qdate] = {}), m = isObj(d[qk]) ? d[qk] : (d[qk] = {});
        if (qv == null) delete m[qkey]; else m[qkey] = qv;
        if (!Object.keys(m).length) delete d[qk];
        if (!Object.keys(d).length) delete days[qdate];
      });
      return;
    }
    if (t.dataset.ac) { // 實際折盒量、實際裝盒量
      var kind = t.dataset.ac, adate = t.dataset.date, akey = t.dataset.key, araw = String(t.value).trim(), av = araw === '' ? null : Math.max(0, Math.round(num(araw) * 10) / 10);
      saveAndRender(el, function (o) {
        var a = isObj(o.actual) ? o.actual : (o.actual = {}), d = isObj(a[adate]) ? a[adate] : (a[adate] = {}), m = isObj(d[kind]) ? d[kind] : (d[kind] = {});
        if (av == null) delete m[akey]; else m[akey] = av;
        if (!Object.keys(m).length) delete d[kind];
        if (!Object.keys(d).length) delete a[adate];
        if (!Object.keys(a).length) delete o.actual;
      });
      return;
    }
    if (t.dataset.pc) {
      var date = t.dataset.date, k = t.dataset.pc, raw = String(t.value).trim(), v = raw === '' ? null : num(raw);
      if (v != null && v < 0) v = 0;
      if (k === 'people' && v != null) v = Math.round(v);
      if (k === 'hours' && v != null) v = Math.min(24, r1(v));
      saveAndRender(el, function (o) {
        var days = isObj(o.days) ? o.days : (o.days = {}), d = isObj(days[date]) ? days[date] : (days[date] = {});
        if (v == null) delete d[k]; else d[k] = v;
        if (!Object.keys(d).length) delete days[date];
      });
      return;
    }
    if (t.dataset.pnw) {
      var cur = noPackSet(params()); if (t.checked) cur[t.dataset.pnw] = true; else delete cur[t.dataset.pnw];
      var nv = Object.keys(cur).sort().join(',') || null;
      saveAndRender(el, function (o) { setParam(o, 'noPackWeeks', nv); });
      return;
    }
    if (t.dataset.pp) {
      var key = t.dataset.pp, val;
      if (t.type === 'checkbox') val = t.checked;
      else if (t.type === 'number') val = String(t.value).trim() === '' ? null : Math.max(0, num(t.value));
      else val = t.tagName === 'TEXTAREA' ? t.value : String(t.value).trim();
      if (key === 'start' && val && val <= X.today()) val = null;
      if (key === 'holidayText' && val === defaultHolidayText(+(params().start || X.today()).slice(0, 4))) val = null;
      saveAndRender(el, function (o) { setParam(o, key, val); });
      return;
    }
    if (t.dataset.ps) {
      var g = t.dataset.ps, sv = String(t.value).trim() === '' ? null : num(t.value);
      saveAndRender(el, function (o) {
        var p = isObj(o.params) ? o.params : (o.params = {}), ps = isObj(p.packSec) ? p.packSec : (p.packSec = {});
        if (!(sv > 0)) delete ps[g]; else ps[g] = sv;
      });
      return;
    }
    if (t.dataset.pm) {
      var mid = t.dataset.mid, f = t.dataset.pm, mv = t.type === 'checkbox' ? t.checked : (String(t.value).trim() === '' ? null : Math.max(0, num(t.value)));
      saveAndRender(el, function (o) {
        var p = isObj(o.params) ? o.params : (o.params = {}), mm = isObj(p.mats) ? p.mats : (p.mats = {}), c = isObj(mm[mid]) ? mm[mid] : (mm[mid] = {});
        if (mv == null) delete c[f]; else c[f] = mv;
        if (!Object.keys(c).length) delete mm[mid];
      });
    }
  }
  function onClick(el, e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.dataset.act;
    if (act === 'reset-days') {
      if (!confirm('每天改過的人數、時數、折盒量、裝盒量全部清掉，改回系統建議？')) return;
      saveAndRender(el, function (o) { delete o.days; });
      X.toast('已改回系統建議');
    } else if (act === 'reset-params') {
      if (!confirm('設定（時數、比例、單價、秒數、放假日、要折的盒子）全部改回預設？每天改過的人數、時數不受影響。')) return;
      saveAndRender(el, function (o) { delete o.params; });
      X.toast('設定已改回預設');
    } else if (act === 'ac-add') {
      var di = el.querySelector('#pcAcDate'), dv = di ? di.value : '';
      if (!validDate(dv)) { X.toast('請選一個日期'); return; }
      if (view.extra.indexOf(dv) < 0) view.extra.push(dv);
      render(el);
      var first = el.querySelector('[data-ac][data-date="' + dv + '"]'); if (first) { try { first.scrollIntoView({ block: 'center' }); first.focus(); } catch (x) {} }
    } else if (act === 'print') printOnePage();
    else if (act === 'calc-xlsx') calcXlsx();
  }
  function bind(el) {
    if (el._pcBound) return;
    el._pcBound = true;
    el.addEventListener('change', function (e) { if (e.target.closest('[data-pc],[data-pp],[data-pnw],[data-ps],[data-pm],[data-ac],[data-pq]')) onChange(el, e); });
    el.addEventListener('click', function (e) { onClick(el, e); });
    el.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('pc-set')) view.open = e.target.open; if (e.target.classList && e.target.classList.contains('pc-adj')) view.adj[e.target.dataset.adj] = e.target.open; }, true);
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('input[data-pc],input[data-pp],input[data-ps],input[data-pm],input[data-ac],input[data-pq]')) e.target.blur(); });
  }

  // ---------- 列印一頁版 ----------
  // 匯出 Excel：計算明細（每個禮盒、每批怎麼算）、各盒子全檔期要用（算式）、進度、設定
  function calcXlsx() {
    if (typeof X.buildXlsx !== 'function') { X.toast('匯出功能還沒載入，請重新整理後再試'); return; }
    var R = build(), src = R.src, p = R.p, tr = (src.trace || []).slice();
    if (!tr.length) { X.toast('沒有可以匯出的資料（業績預估還沒填預估量）'); return; }
    tr.sort(function (a, b) { return a.arr < b.arr ? -1 : (a.arr > b.arr ? 1 : String(a.pr.name).localeCompare(String(b.pr.name))); });
    var HD = { bold: true, align: 'center', border: true, fill: 'D9D9D9' }, B = { border: true }, N = { border: true, align: 'right' }, TOT = { bold: true, border: true, align: 'right', fill: 'FFE699' };
    var d0 = new Date(), pd = function (n) { return String(n).padStart(2, '0'); }, stamp = d0.getFullYear() + '-' + pd(d0.getMonth() + 1) + '-' + pd(d0.getDate());
    var hd = function (arr) { return arr.map(function (t) { return { v: t, st: HD }; }); };
    // ① 計算明細
    var r1 = [[{ v: '全檔期要用：計算明細（製表 ' + stamp + '）', st: { bold: true, size: 16 } }], [{ v: '算法：預估合計（各單位）－扣直送（蛋捲：京站、A11）＝預估；預估×採購％，進位＝本批盒數；再依設定排除（只排哪天以後到貨）或調整（蛋捲總需求固定盒數）＝採用盒數', st: { color: '7F7F7F' } }], []];
    r1.push(hd(['禮盒品號', '禮盒', '分類', '到貨日', '預估合計（各單位）', '扣直送', '預估', '採購％', '本批盒數', '調整', '採用盒數']));
    var first = r1.length + 1;
    tr.forEach(function (t) {
      var use = t.entry ? t.entry.qty : 0, note = '';
      if (t.skip) note = '到貨日早於 ' + t.arr.slice(5).replace('-', '/') + ' 之前的設定日，不排';
      else if (t.entry && use !== t.q) note = '蛋捲總需求固定為 ' + src.eggTotal + ' 盒：' + (use < t.q ? '扣 ' + (t.q - use) : '補 ' + (use - t.q));
      if (t.skip && fromArrOf(p, t.egg)) note = '到貨日早於 ' + fromArrOf(p, t.egg) + '，不排';
      r1.push([{ v: t.pr.code || '', st: B }, { v: t.pr.name || '', st: B }, { v: GROUP_LABEL[t.grp] || '', st: B }, { v: t.arr, st: B }, { v: Math.round(t.rawAll * 100) / 100, st: N }, { v: t.direct ? -t.direct : '', st: N }, { v: Math.round(t.est * 100) / 100, st: N }, { v: t.pct / 100, st: Object.assign({ numFmt: 9 }, N) }, { v: t.q, st: N }, { v: note, st: B }, { v: use, st: N }]);
    });
    var last = r1.length;
    var sumV = { E: function (t) { return t.rawAll; }, F: function (t) { return -t.direct; }, G: function (t) { return t.est; }, I: function (t) { return t.q; }, K: function (t) { return t.entry ? t.entry.qty : 0; } };
    var sumC = function (col) { return { v: Math.round(tr.reduce(function (a, t) { return a + sumV[col](t); }, 0) * 100) / 100, f: 'SUM(' + col + first + ':' + col + last + ')', st: TOT }; };
    r1.push([{ v: '合計', st: Object.assign({}, TOT, { align: 'center' }) }, { v: '', st: TOT }, { v: '', st: TOT }, { v: '', st: TOT }, sumC('E'), sumC('F'), sumC('G'), { v: '', st: TOT }, sumC('I'), { v: '', st: TOT }, sumC('K')]);
    // ② 各盒子全檔期要用
    var byMat = {};
    Object.keys(src.gifts).forEach(function (pid) {
      var g = src.gifts[pid], use = 0; tr.forEach(function (t) { if (t.pid === pid && t.entry) use += t.entry.qty; });
      if (!(use > 0)) return;
      g.mats.forEach(function (x) { (byMat[x.mid] = byMat[x.mid] || []).push({ code: g.p.code || '', name: g.p.name || '', use: use, qty: x.qty }); });
    });
    var r2 = [[{ v: '各盒子「全檔期要用」＝禮盒採用盒數 × 每盒用量', st: { bold: true, size: 16 } }], [], hd(['盒子品號', '盒子', '禮盒', '採用盒數', '每盒用量', '小計'])];
    var need = {}, baseOf = {};
    Object.keys(byMat).forEach(function (mid) {
      var m = src.matById[mid], tot = 0, row0 = r2.length + 1;
      byMat[mid].forEach(function (x) { tot += x.use * x.qty; r2.push([{ v: m ? (m.code || '') : '', st: B }, { v: m ? m.name : mid, st: B }, { v: x.name, st: B }, { v: x.use, st: N }, { v: x.qty, st: N }, { v: x.use * x.qty, f: 'D' + (r2.length + 1) + '*E' + (r2.length + 1), st: N }]); });
      var rows = byMat[mid].length, gross = Math.ceil(tot - 1e-9), base = num(R.allBase && R.allBase[mid]), rg = r2.length + 1;
      r2.push([{ v: '', st: TOT }, { v: (m ? m.name : mid) + ' 全檔期要用', st: TOT }, { v: '', st: TOT }, { v: '', st: TOT }, { v: '', st: TOT }, { v: gross, f: 'ROUNDUP(SUM(F' + row0 + ':F' + (row0 + rows - 1) + '),0)', st: TOT }]);
      r2.push([{ v: '', st: B }, { v: '原本場內已折好的', st: B }, { v: '', st: B }, { v: '', st: B }, { v: '', st: B }, { v: base, st: N }]);
      need[mid] = gross; baseOf[mid] = base;
    });
    // ③ 進度
    var A = actSum('fold'), r3 = [[{ v: '折盒進度（實際折盒＝「折盒」頁登記的合計' + (validDate(p.actFrom) ? '，只算 ' + p.actFrom + ' 以後' : '') + '）', st: { bold: true, size: 16 } }], [], hd(['盒子品號', '盒子', '全檔期要用', '原本已折', '實際已折', '尚須折盒', '完成率（實際÷(要用－原本已折)）'])];
    Object.keys(need).forEach(function (mid) {
      var m = src.matById[mid], rr = r3.length + 1;
      var netN = Math.max(0, need[mid] - num(baseOf[mid]));
      r3.push([{ v: m ? (m.code || '') : '', st: B }, { v: m ? m.name : mid, st: B }, { v: need[mid], st: N }, { v: num(baseOf[mid]), st: N }, { v: num(A[mid]), st: N }, { v: Math.max(0, netN - num(A[mid])), f: 'MAX(0,C' + rr + '-D' + rr + '-E' + rr + ')', st: N }, { v: netN ? num(A[mid]) / netN : 0, f: 'IF(C' + rr + '-D' + rr + '<=0,0,E' + rr + '/(C' + rr + '-D' + rr + '))', st: Object.assign({ numFmt: 10 }, N) }]);
    });
    // ④ 設定
    var r4 = [[{ v: '目前行事曆設定（影響上面的數字）', st: { bold: true, size: 16 } }], [], hd(['項目', '設定值']),
      [{ v: '蛋捲總需求固定為（盒）', st: B }, { v: num(p.eggTotal) > 0 ? num(p.eggTotal) : '（未設定，照業績預估）', st: B }],
      [{ v: '只排這天（含）以後到貨的批次', st: B }, { v: validDate(p.fromArr) ? p.fromArr : '（未設定，全部）', st: B }],
      [{ v: '蛋捲：只排這天（含）以後到貨的批次', st: B }, { v: validDate(p.eggFromArr) ? p.eggFromArr : '（未設定，同上）', st: B }],
      [{ v: '實際折盒：只算這天（含）以後的折盒頁登記', st: B }, { v: validDate(p.actFrom) ? p.actFrom : '（未設定，全部）', st: B }],
      [{ v: '蛋捲採購％', st: B }, { v: num(p.pctEgg) + '%', st: B }], [{ v: '費雪採購％', st: B }, { v: num(p.pctFee) + '%', st: B }],
      [{ v: '蛋捲扣直送門市（京站、A11）', st: B }, { v: p.direct ? '是' : '否', st: B }]];
    var blob = X.buildXlsx([
      { name: '計算明細', widths: [14, 24, 12, 11, 16, 10, 10, 9, 10, 34, 11], rows: r1 },
      { name: '各盒子全檔期要用', widths: [14, 28, 24, 11, 10, 11], rows: r2 },
      { name: '進度', widths: [14, 28, 12, 11, 11, 11, 20], rows: r3 },
      { name: '設定', widths: [40, 28], rows: r4 }
    ]), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = '全檔期要用_計算明細_' + stamp + '.xlsx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    X.toast('已匯出 Excel');
  }
  function printOnePage() {
    var R = build();
    if (!R.dates.length) { X.toast('沒有可以列印的行事曆'); return; }
    var w = window.open('', '_blank');
    if (!w) { alert('瀏覽器擋住了新視窗，請允許這個網站開新視窗後再按一次。'); return; }
    w.document.open();
    w.document.write(onePageHtml(R));
    w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 400);
  }
  function onePageHtml(R) {
    var first = R.dates[0], last = R.dates[R.dates.length - 1], t = R.tot, sim = R.sim, p = R.p;
    var hcount = {};
    R.dates.forEach(function (d, i) { if (R.people[i]) hcount[R.hours[i]] = (hcount[R.hours[i]] || 0) + 1; });
    var H0 = num(Object.keys(hcount).sort(function (a, b) { return hcount[b] - hcount[a]; })[0] || p.hours);
    var cell = function (d) {
      if (R.hol[d]) return '<td class="day hol"><div class="dh"><span class="dt">' + md(d) + '</span></div><div class="big">放假<small>' + esc(R.hol[d]) + '</small></div></td>';
      var i = R.idx[d];
      if (i == null) return '<td class="day off"></td>';
      var f = dayFolds(R, i), k = dayPacks(R, i), ppl = R.people[i];
      if (!ppl && !f.length && !k.length) return '<td class="day idle"><div class="dh"><span class="dt">' + md(d) + '</span></div><div class="big">不用來</div></td>';
      var kind = f.length && k.length ? 'both' : (f.length ? 'fold' : 'pack');
      var h = '<span class="dt">' + md(d) + '</span>' + (R.arrivals[d] ? '<span class="arr">★到貨</span>' : '') + (R.hours[i] !== H0 ? '<span class="hrs">每人 ' + R.hours[i] + ' 小時</span>' : '') + '<span class="ppl">' + ppl + ' 人</span>';
      var body = (f.length ? '<div class="ln"><b class="tf">折</b><span class="chips">' + f.map(function (c) { return '<span class="c cf">' + esc(c.name) + ' <em>' + fmt(c.q) + '</em></span>'; }).join('') + '</span></div>' : '') +
        (k.length ? '<div class="ln"><b class="tp">裝</b><span class="chips">' + k.map(function (c) { return '<span class="c cp">' + esc(c.name) + ' <em>' + fmt(c.q) + '</em></span>'; }).join('') + '</span></div>' : '') +
        (R.day[i].warn.length ? '<div class="warn">' + R.day[i].warn.map(esc).join('<br>') + '</div>' : '');
      return '<td class="day ' + kind + '"><div class="dh">' + h + '</div>' + body + '</td>';
    };
    var rows = '';
    for (var mon = mondayOf(first); mon <= last; mon = addDays(mon, 7)) {
      var wk = [0, 1, 2, 3, 4].map(function (j) { return addDays(mon, j); }), ppl = 0, tags = {};
      wk.forEach(function (d) { var i = R.idx[d]; if (i == null) return; ppl += R.people[i]; if (dayFolds(R, i).length) tags[R.S.reserve[i] ? 'r' : 'f'] = true; if (dayPacks(R, i).length) tags.p = true; });
      var tg = (tags.f ? '<span class="ph pf">先折</span>' : '') + (tags.r ? '<span class="ph pr">補折</span>' : '') + (tags.p ? '<span class="ph pp">裝盒</span>' : '') || '<span class="ph pn">休息</span>';
      rows += '<tr><th class="wk">' + md(mon) + '<small>那一週</small>' + tg + '</th>' + wk.map(function (d) { return (d < first || d > last) && !R.hol[d] ? '<td class="day off"></td>' : cell(d); }).join('') +
        '<td class="tot">' + (ppl || '—') + '<small>' + (ppl ? '人次' : '') + '</small></td></tr>';
    }
    var p1Days = R.dates.filter(function (d, i) { return R.S.p1[i] && !R.S.reserve[i] && R.people[i] && dayFolds(R, i).length; });
    var resDays = R.dates.filter(function (d, i) { return R.S.reserve[i] && R.people[i] && dayFolds(R, i).length; });
    var holTxt = Object.keys(R.hol).filter(function (d) { return d >= first && d <= last && isWork(d, {}); }).sort().map(md).join('、');
    var matsTxt = R.mats.map(function (m) { return m.short + ' ' + fmt(m.placed); }).join('、');
    var packTxt = R.groups.map(function (g) { return GROUP_SHORT[g] + ' ' + fmt(R.packG[g].reduce(function (a, v) { return a + v; }, 0)); }).join('、');
    var whereTxt = R.mats.filter(function (m) { return m.short !== m.name; }).map(function (m) { return m.short + '＝' + m.name; }).join('、');
    var css = '@page{size:A4 landscape;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}' +
      'body{width:297mm;min-height:210mm;padding:5mm 7mm 4mm;font-family:"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif;color:#1E160E;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '.top{display:flex;align-items:flex-end;justify-content:space-between;gap:5mm}h1{margin:0;font-family:"Noto Serif TC","Songti TC","Microsoft JhengHei",serif;font-size:17pt;color:#0F3F25;white-space:nowrap}h1 span{font-family:"Noto Sans TC","Microsoft JhengHei",sans-serif;font-size:10pt;color:#5B4C37;font-weight:600;margin-left:3mm}' +
      '.sub{margin:.8mm 0 0;font-size:8.8pt;color:#5B4C37}.kpis{display:flex;gap:2mm}.kpi{border:1px solid #D3C294;border-radius:2mm;padding:.6mm 2.4mm;text-align:center;background:#FBF6E8;min-width:19mm;white-space:nowrap}.kpi span{display:block;font-size:7pt;color:#5B4C37}.kpi b{font-size:12pt;color:#0F3F25}.kpi b small{font-size:8pt;margin-left:.5mm}' +
      '.flow{display:flex;margin:1.5mm 0 1mm;font-size:8.8pt}.st{flex:1 1 auto;min-width:0;border-radius:2mm;padding:1.1mm 2.6mm;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.st b{font-size:9.6pt;margin-right:1.5mm}.st.f{background:#E4ECDD;border-left:2.2mm solid #0F3F25}.st.p{background:#F6EBCB;border-left:2.2mm solid #C9A050}.st.r{background:#EDE6D3;border-left:2.2mm solid #132D1C}.arrow{align-self:center;padding:0 1.2mm;color:#9B7738;font-size:12pt}' +
      'table{border-collapse:separate;border-spacing:1mm;table-layout:fixed;margin:0 -1mm;width:calc(100% + 2mm)}tr{break-inside:avoid}thead th{font-size:9.5pt;color:#F5EDD8;background:#0F3F25;border-radius:1.5mm;padding:.6mm 0}thead th.wk,thead th.tot{background:#132D1C;color:#F5EDD8;font-size:8.5pt}col.wk{width:14mm}col.tot{width:10mm}' +
      'th.wk{font-size:10pt;text-align:center;vertical-align:middle;background:#F2E9D0;border-radius:1.5mm;padding:1mm .5mm;color:#0F3F25}th.wk small{display:block;font-size:7pt;font-weight:500;color:#5B4C37;margin-bottom:.8mm}' +
      '.ph{display:block;margin:.5mm auto 0;width:11mm;font-size:7pt;border-radius:1mm;padding:.2mm 0}.ph.pf{background:#0F3F25;color:#F5EDD8}.ph.pr{background:#132D1C;color:#C9A050}.ph.pp{background:#C9A050;color:#1E160E}.ph.pn{background:#E3D7B6;color:#1E160E}' +
      'td.tot{text-align:center;vertical-align:middle;font-size:12pt;font-weight:700;color:#0F3F25;background:#F2E9D0;border-radius:1.5mm}td.tot small{display:block;font-size:7pt;font-weight:500;color:#5B4C37}' +
      'td.day{vertical-align:top;border-radius:1.5mm;padding:.7mm .8mm .8mm;border:1px solid #E3D7B6;background:#fff}td.day.fold{background:#F3F7EF;border-color:#C9D8C0}td.day.pack{background:#FCF6E6;border-color:#E8D49F}td.day.both{background:#FFFDF6;border-color:#D3C294}td.day.off{background:transparent;border:1px dashed #E3D7B6}td.day.idle{background:#F4F0E6;color:#5B4C37}td.day.hol{background:repeating-linear-gradient(45deg,#F2EDE0 0 2mm,#E9E2CF 2mm 4mm);color:#5B4C37}' +
      '.dh{display:flex;align-items:center;gap:1.2mm;margin-bottom:.3mm}.dt{font-weight:800;font-size:10pt}.arr{font-size:7.5pt;font-weight:700;color:#1E160E;background:#E8C97A;border-radius:1mm;padding:0 1mm}.hrs{font-size:7pt;color:#5B4C37}.ppl{margin-left:auto;font-size:9pt;font-weight:800;color:#F5EDD8;background:#0F3F25;border-radius:3mm;padding:.1mm 2.2mm}' +
      '.big{text-align:center;font-size:10pt;font-weight:700;margin-top:.6mm}.big small{display:block;font-size:7.5pt;font-weight:500}.ln{display:flex;align-items:flex-start;gap:.6mm;margin-top:.5mm}.ln>b{flex:none;font-size:7.6pt;border-radius:1mm;width:4mm;height:4.4mm;line-height:4.4mm;text-align:center;margin-top:.15mm}.tf{background:#0F3F25;color:#F5EDD8}.tp{background:#C9A050;color:#1E160E}' +
      '.chips{display:flex;flex-wrap:wrap;gap:.5mm}.c{font-size:7.6pt;border-radius:1mm;padding:0 .6mm;line-height:4.5mm;white-space:nowrap;letter-spacing:-.2px}.c em{font-style:normal;font-weight:800;font-size:8.4pt;letter-spacing:0}.cf{background:#E4ECDD;color:#0F3F25}.cp{background:#F6EBCB;color:#1E160E}.warn{margin-top:.6mm;font-size:7.5pt;color:#C0392B;font-weight:700}' +
      '.foot{display:flex;gap:5mm;font-size:7.4pt;color:#5B4C37;line-height:1.4;margin-top:.8mm}.foot div{flex:1}.foot b{color:#1E160E}.lg i{display:inline-block;width:3.2mm;height:3.2mm;border-radius:.7mm;vertical-align:-.5mm;margin:0 .6mm 0 2mm}' +
      '@media screen{body{margin:0 auto;box-shadow:0 0 0 1px #E3D7B6}}';
    var p1Txt = p1Days.length ? md(p1Days[0]) + '～' + md(p1Days[p1Days.length - 1]) + ' 先把 ' + r1(num(p.ratio) / 10) + ' 成的盒子折好' + (sim.p1Idx >= 0 ? '（' + md(R.dates[sim.p1Idx]) + ' 完成）' : '') : '先折：沒有排';
    var resList = resDays.length > 4 ? md(resDays[0]) + '～' + md(resDays[resDays.length - 1]) : resDays.map(md).join('、');
    var resTxt = resDays.length ? resList + ' 折剩下的 ' + r1(10 - num(p.ratio) / 10) + ' 成' + (sim.allIdx >= 0 ? '（' + md(R.dates[sim.allIdx]) + ' 全部完成）' : '') : '沒有補折日';
    return '<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><title>折盒裝盒行事曆（' + md(first) + '～' + md(last) + '）</title><style>' + css + '</style></head><body>' +
      '<div class="top"><div><h1>蛋捲・費雪 折盒／裝盒行事曆<span>' + first.slice(0, 4) + '/' + md(first) + '（' + WD[dow(first)] + '）～ ' + last.slice(0, 4) + '/' + md(last) + '（' + WD[dow(last)] + '）</span></h1>' +
      '<p class="sub">週一～週五，每人每天 <b>' + H0 + ' 小時</b>；週六、週日' + (holTxt ? '、' + holTxt : '') + ' 放假。格子裡寫幾個就做幾個，右上角＝當天要來幾個人。</p></div>' +
      '<div class="kpis"><div class="kpi"><span>要來的天數</span><b>' + t.days + '<small>天</small></b></div><div class="kpi"><span>總共</span><b>' + fmt(t.shifts) + '<small>人次</small></b></div><div class="kpi"><span>折盒</span><b>' + fmt(t.fold) + '<small>個</small></b></div><div class="kpi"><span>裝盒</span><b>' + fmt(t.pack) + '<small>盒</small></b></div><div class="kpi"><span>計件金額約</span><b>' + money(t.pay) + '<small>元</small></b></div></div></div>' +
      '<div class="flow"><div class="st f"><b>① 先折</b>' + p1Txt + '</div><div class="arrow">➜</div><div class="st p"><b>② 裝盒</b>每週三到貨★，當週三～五裝完</div><div class="arrow">➜</div><div class="st r"><b>③ 補折</b>' + resTxt + '</div></div>' +
      '<table><colgroup><col class="wk"><col><col><col><col><col><col class="tot"></colgroup><thead><tr><th class="wk">週</th><th>星期一</th><th>星期二</th><th>星期三</th><th>星期四</th><th>星期五</th><th class="tot">本週</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="foot"><div><span class="lg"><i style="background:#0F3F25;margin-left:0"></i><b>折</b>＝折盒<i style="background:#C9A050"></i><b>裝</b>＝裝盒<i style="background:#E8C97A"></i><b>★到貨</b>＝禮盒到貨日</span>' + (whereTxt ? '<br><b>盒子</b>：' + esc(whereTxt) + '。' : '') + '</div>' +
      '<div><b>合計</b>：折 ' + esc(matsTxt) + ' 個；裝 ' + esc(packTxt) + ' 盒。<br>數字都是<b>合格數</b>（計件照這個算）。' + (p.direct ? '蛋捲已扣掉 A11、京站直送的量。' : '') + '到貨或預估有變會再調整（' + md(R.today) + ' 版）。</div></div>' +
      '</body></html>';
  }

  // 給「作業水管圖」讀的現況摘要（只讀）
  function summary() {
    try {
      var R = build(), pd = progressData(R), today = X.today(), i = R.dates.indexOf(today), tf = 0, tp = 0;
      if (i >= 0) { R.sim.days[i].fold.forEach(function (q) { tf += q; }); R.groups.forEach(function (g) { tp += R.packG[g][i]; }); }
      return { ok: true, days: R.tot.days, warnDays: R.tot.warnDays, todayFold: Math.round(tf), todayPack: Math.round(tp), foldTarget: pd.tf, packTarget: pd.tp, foldDone: pd.df, packDone: pd.dp, foldPct: pd.foldPct, packPct: pd.packPct, learned: Object.keys(LEARN).length };
    } catch (e) { return { ok: false }; }
  }

  // 給「折盒」頁讀的：行事曆算出的「全檔期要用」（每個盒子要折幾個）、實際已折、從哪天開始算
  // 每個盒子的「尚須折盒」（和「目前進度」表同一個算法）：全檔期要用 － 原本已折 － 實際已折，最少 0。
  // 首頁「還需折盒」用這個，兩邊數字才會一樣。只算有排進行事曆的盒子；同一輪畫面重畫內（0.4 秒）共用一次計算。
  var _flMemo = null;
  function foldLeft() {
    var now = Date.now();
    if (_flMemo && now - _flMemo.at < 400) return _flMemo.map;
    var map = null;
    try {
      var p = params(), src = gather(p), need = {};
      actReset();
      src.entries.forEach(function (e) { var g = src.gifts[e.pid]; g.mats.forEach(function (x) { need[x.mid] = (need[x.mid] || 0) + e.qty * x.qty; }); });
      var A = actSum('fold'); map = {};
      Object.keys(need).forEach(function (mid) {
        var tgt = Math.ceil(num(need[mid]) - 1e-9), base = Math.min(tgt, num(baseFolded(mid)));
        map[mid] = Math.max(0, tgt - base - num(A[mid]));
      });
    } catch (e) { map = null; }
    _flMemo = { at: now, map: map };
    return map;
  }
  function needInfo() {
    try {
      var R = build(), p = params();
      return { ok: true, need: R.allNeed || {}, base: R.allBase || {}, fold: actSum('fold'), from: validDate(p.actFrom) ? p.actFrom : '' };
    } catch (e) { return { ok: false }; }
  }

  X.registerPage({
    id: 'xPackCal', group: 'plan', order: 26, stage: 'beta',
    title: '折盒裝盒行事曆', sub: '依業績預估與已折盒庫存，排每天要幾個人、折多少、裝多少（每天人數、時數可改）',
    icon: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7.5 14h3v3h-3z"/>',
    render: function (el) { render(el); },
    _fn: { foldLeft: foldLeft, needInfo: needInfo, baseFolded: baseFolded, summary: summary, simulate: simulate, suggest: suggest, build: build, arrivalOf: arrivalOf, windowOf: windowOf, parseHolidays: parseHolidays, onePageHtml: onePageHtml }
  });
})(window.CMSX);
