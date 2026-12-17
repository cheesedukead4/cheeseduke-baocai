/*
 * 折盒頁的越南文版面（只翻畫面上的固定文字，不動資料）
 * ---------------------------------------------------------------
 * 折盒頁最上面有一顆按鈕可以在「中文」和「Tiếng Việt」之間切換；選擇記在這台裝置（localStorage cms.lang.fold），
 * 不會影響別人，也不會改任何資料。越南文模式下，這一頁的文字、提示、對話框、通知、確認視窗都會翻成越南文；
 * 包材名稱、人員姓名、部門名稱、備註是資料，維持原樣。
 * 做法：頁面畫好之後，把每一段文字拿去和下面的對照表比對（整句相同，或符合某個句型），對得上就換成越南文，
 *   對不上的（例如給管理員看的長篇說明、連動規則、共用未折盒設定）維持中文。畫面局部更新時由 MutationObserver 自動再翻。
 * 要補翻譯：在 EXACT 加一行「中文: 'Tiếng Việt'」；有數字或名稱的句子在 PAT 加句型。
 */
(function (root, X) {
  'use strict';
  if (!X) return;
  var KEY = 'cms.lang.fold';

  // ---------- 對照表：整句相同 ----------
  var EXACT = {
    '步驟一：折盒（物管）': 'Bước 1: Gấp hộp (quản lý vật tư)',
    '步驟一（物管使用）：登記今天折盒（折盒完成）、折盒NG（折壞）和進貨NG（廠商送來就不良）。每種包材有「折盒、折盒NG、進貨NG」三格，有做的才填數量，沒做的留白，填完按最下面的「全部送出」。進貨、使用、使用NG 在「進貨與使用」。登記日期可選今天，或昨天補登；今天和昨天的紀錄可以修改，超過昨天就鎖定。':
      'Bước 1 (dành cho quản lý vật tư): đăng ký số hộp đã gấp hôm nay (gấp xong), hộp gấp lỗi NG (gấp hỏng) và hàng nhập lỗi NG (nhà cung cấp giao đến đã lỗi). Mỗi vật liệu có 3 ô: "Gấp hộp, Gấp hộp lỗi NG, Hàng nhập lỗi NG". Chỉ điền số lượng ở phần đã làm, phần không làm để trống, điền xong bấm "Gửi tất cả" ở dưới cùng. Nhập hàng, sử dụng, sử dụng lỗi NG nằm ở trang "Nhập hàng & sử dụng". Ngày đăng ký có thể chọn hôm nay hoặc bổ sung cho hôm qua; bản ghi của hôm nay và hôm qua có thể sửa, quá hôm qua sẽ bị khóa.',
    '登記日期（今天或昨天補登）': 'Ngày đăng ký (hôm nay hoặc bổ sung hôm qua)',
    '登記日期': 'Ngày đăng ký',
    '備註（選填）': 'Ghi chú (không bắt buộc)',
    '備註': 'Ghi chú',
    '備註會套用到這次送出的每一筆': 'Ghi chú sẽ áp dụng cho mọi dòng gửi lần này',
    '例：早班、A 倉': 'Ví dụ: ca sáng, kho A',
    '折盒部門': 'Bộ phận gấp hộp',
    '這次是哪個部門折的，會套用到這次送出的每一筆': 'Bộ phận nào gấp lần này, áp dụng cho mọi dòng gửi lần này',
    '折盒部門篩選': 'Lọc theo bộ phận gấp hộp',
    '包材品項篩選': 'Lọc theo vật liệu',
    '（未選）': '(Chưa chọn)',
    '（未填）': '(Chưa điền)',
    '＋ 新增部門…': '+ Thêm bộ phận…',
    '管理': 'Quản lý',
    '管理部門清單': 'Quản lý danh sách bộ phận',
    '折盒人員': 'Người gấp hộp',
    '誰折的，之後算效率用': 'Ai gấp, dùng để tính hiệu suất sau này',
    '例：王小明': 'Ví dụ: Nguyễn Văn A',
    '起訖時間': 'Giờ bắt đầu – kết thúc',
    '這次折盒從幾點做到幾點，之後算效率用': 'Gấp từ mấy giờ đến mấy giờ, dùng để tính hiệu suất sau này',
    '開始時間': 'Giờ bắt đầu',
    '結束時間': 'Giờ kết thúc',
    '現在': 'Bây giờ',
    '折盒': 'Gấp hộp',
    '折盒完成': 'Gấp xong',
    '折盒NG': 'Hộp gấp lỗi (NG)',
    '折壞': 'Gấp hỏng',
    '進貨NG': 'Hàng nhập lỗi (NG)',
    '廠商送來就不良（從進貨數量扣掉）': 'Nhà cung cấp giao đến đã lỗi (trừ khỏi số lượng nhập)',
    '包材': 'Vật liệu',
    '這一頁會顯示全部包材。': 'Trang này hiển thị tất cả vật liệu.',
    '管理折盒頁的包材': 'Quản lý vật liệu hiển thị ở trang gấp hộp',
    '已填': 'Đã điền',
    '格': 'ô',
    '清除': 'Xóa',
    '全部送出': 'Gửi tất cả',
    '統計（折盒）': 'Thống kê (gấp hộp)',
    '數量': 'Số lượng',
    'NG（折盒NG、進貨NG）': 'NG (hộp gấp lỗi, hàng nhập lỗi)',
    '效率（每人折盒總數、NG、效率）': 'Hiệu suất (tổng số hộp mỗi người, NG, hiệu suất)',
    '各包材品項：預估需要與累計': 'Theo từng vật liệu: dự kiến cần và lũy kế',
    '今年預估需要（＝行事曆全檔期要用）': 'Dự kiến cần năm nay (= toàn kỳ trong lịch)',
    '原本已折': 'Đã gấp sẵn từ trước',
    '累計折盒': 'Lũy kế đã gấp',
    '累計折盒NG': 'Lũy kế hộp gấp lỗi (NG)',
    '累計進貨NG': 'Lũy kế hàng nhập lỗi (NG)',
    '尚須折盒（預估需要 － 原本已折 － 累計折盒）': 'Còn phải gấp (dự kiến cần − đã gấp sẵn − lũy kế đã gấp)',
    '完成率': 'Tỷ lệ hoàn thành',
    '日期區間': 'Khoảng ngày',
    '起': 'Từ',
    '迄': 'Đến',
    '今天': 'Hôm nay',
    '最近 7 天': '7 ngày gần đây',
    '本月': 'Tháng này',
    '每一天做了多少': 'Mỗi ngày làm được bao nhiêu',
    '這段期間各包材品項合計': 'Tổng từng vật liệu trong khoảng thời gian này',
    '包材品項': 'Vật liệu',
    '逐日明細': 'Chi tiết theo ngày',
    '日期': 'Ngày',
    '各包材（這一天做了多少）': 'Từng vật liệu (số lượng làm trong ngày)',
    '、折盒NG': ', hộp gấp lỗi (NG)',
    '、進貨NG': ', hàng nhập lỗi (NG)',
    '全部部門': 'Tất cả bộ phận',
    '全部品項': 'Tất cả vật liệu',
    '清除篩選': 'Xóa bộ lọc',
    '依折盒部門（各品項分開）': 'Theo bộ phận gấp hộp (tách theo từng vật liệu)',
    '依包材品項（有 NG 的）': 'Theo vật liệu (chỉ mục có NG)',
    '這個品項 NG 合計': 'Tổng NG của mục này',
    '折盒NG率': 'Tỷ lệ hộp gấp lỗi',
    '進貨NG率': 'Tỷ lệ hàng nhập lỗi',
    '進貨': 'Nhập hàng',
    'NG 合計': 'Tổng NG',
    '逐日 NG': 'NG theo ngày',
    '各部門、各品項的 NG（折盒NG／進貨NG）': 'NG theo bộ phận và vật liệu (hộp gấp lỗi / hàng nhập lỗi)',
    '這段期間沒有 NG': 'Trong khoảng thời gian này không có NG',
    '匯出 Excel': 'Xuất Excel',
    '人員': 'Nhân viên',
    '部門': 'Bộ phận',
    '登記次數': 'Số lần đăng ký',
    '折盒數量': 'Số hộp đã gấp',
    'NG率': 'Tỷ lệ NG',
    '工時（小時）': 'Giờ công (giờ)',
    '折盒效率（盒／小時）': 'Hiệu suất gấp (hộp/giờ)',
    '沒填起訖時間': 'Chưa điền giờ bắt đầu/kết thúc',
    '這一天的紀錄（折盒）': 'Bản ghi của ngày này (gấp hộp)',
    '前一天': 'Hôm trước',
    '後一天': 'Hôm sau',
    '回到今天': 'Về hôm nay',
    '查詢日期': 'Chọn ngày xem',
    '今天（可修改）': 'Hôm nay (có thể sửa)',
    '昨天（可修改）': 'Hôm qua (có thể sửa)',
    '已鎖定': 'Đã khóa',
    '鎖定': 'khóa',
    '修改': 'Sửa',
    '撤銷': 'Hủy',
    '撤銷這一批': 'Hủy cả lô này',
    '已撤銷': 'Đã hủy',
    '自動連動': 'Tự động liên kết',
    '（已修改）': '(đã sửa)',
    '今天還沒有登記': 'Hôm nay chưa có đăng ký',
    '這一天沒有登記': 'Ngày này không có đăng ký',
    '這一天還沒有登記': 'Ngày này chưa có đăng ký',
    '這一天各包材小計（折盒）': 'Tổng từng vật liệu trong ngày (gấp hộp)',
    '同一次送出的算一批。今天和昨天的紀錄可以按「修改」改數量或備註，也可以「撤銷」（撤銷的紀錄會保留並加上刪除線，不再計算）；':
      'Các dòng gửi cùng một lần được tính là một lô. Bản ghi của hôm nay và hôm qua có thể bấm "Sửa" để đổi số lượng hoặc ghi chú, cũng có thể "Hủy" (bản ghi bị hủy vẫn được giữ lại và gạch ngang, không còn được tính); ',
    '同一次送出的算一批。': 'Các dòng gửi cùng một lần được tính là một lô.',
    '超過昨天就會鎖定，不能再修改。': 'Quá hôm qua sẽ bị khóa, không thể sửa nữa.',
    '（只能改今天和昨天），只能查看，不能修改或撤銷。': '(chỉ được sửa hôm nay và hôm qua), chỉ xem, không thể sửa hoặc hủy.',
    '已超過可修改的日子（只能改今天和昨天），這筆紀錄已鎖定': 'Đã quá ngày được phép sửa (chỉ sửa được hôm nay và hôm qua), bản ghi này đã bị khóa',
    '已超過可修改的日子（只能改今天和昨天），這筆紀錄已鎖定，不能修改': 'Đã quá ngày được phép sửa (chỉ sửa được hôm nay và hôm qua), bản ghi này đã bị khóa, không thể sửa',
    '已撤銷的不算。這些數量都已經算進首頁的包材庫存（進貨加未折盒；折盒從未折盒移到已折盒；使用、使用NG 扣已折盒；折盒NG 扣未折盒）。':
      'Bản ghi đã hủy không được tính. Các số lượng này đã được tính vào tồn kho vật liệu ở trang chủ (nhập hàng cộng vào chưa gấp; gấp hộp chuyển từ chưa gấp sang đã gấp; sử dụng, sử dụng lỗi trừ đã gấp; gấp hộp lỗi trừ chưa gấp).',
    '修改歷程（追查用，0 筆）': 'Lịch sử chỉnh sửa (để truy vết, 0 dòng)',
    '這一天沒有人修改或撤銷過紀錄': 'Ngày này chưa có ai sửa hoặc hủy bản ghi',
    '修改時間': 'Thời gian sửa',
    '修改人': 'Người sửa',
    '動作': 'Thao tác',
    '項目': 'Mục',
    '修改前 → 修改後': 'Trước khi sửa → Sau khi sửa',
    '每次修改、撤銷都會留下時間、修改人和修改前後的內容，不能刪除或更改；超過昨天鎖定後，歷程仍然查得到。':
      'Mỗi lần sửa hoặc hủy đều lưu lại thời gian, người sửa và nội dung trước/sau, không thể xóa hay thay đổi; sau khi bị khóa (quá hôm qua) vẫn tra cứu được lịch sử.',
    '取消': 'Hủy bỏ',
    '儲存': 'Lưu',
    '儲存修改': 'Lưu thay đổi',
    '確定': 'Xác nhận',
    '沒有資料': 'Không có dữ liệu',
    // 通知、提醒視窗
    '請填部門名稱': 'Vui lòng nhập tên bộ phận',
    '已更新部門清單': 'Đã cập nhật danh sách bộ phận',
    '請先選好日期區間（起不能晚於迄）': 'Vui lòng chọn khoảng ngày trước (ngày bắt đầu không được sau ngày kết thúc)',
    '已匯出 Excel': 'Đã xuất Excel',
    '這是連動自動登記的紀錄，請修改來源那筆': 'Đây là bản ghi tự động liên kết, vui lòng sửa bản ghi nguồn',
    '數量要是 1 以上的整數；要取消這筆請用「撤銷」': 'Số lượng phải là số nguyên từ 1 trở lên; muốn hủy dòng này hãy dùng "Hủy"',
    '內容沒有改變': 'Nội dung không thay đổi',
    '已修改，修改歷程已記錄': 'Đã sửa, lịch sử chỉnh sửa đã được ghi lại',
    '還沒有填任何數量。\n請在要登記的包材格子裡填上數量（大於 0）。': 'Chưa điền số lượng nào.\nHãy điền số lượng (lớn hơn 0) vào ô vật liệu cần đăng ký.',
    '起訖時間要兩個都填（開始時間、結束時間），或兩個都留白。': 'Giờ bắt đầu và giờ kết thúc phải điền cả hai, hoặc để trống cả hai.',
    '結束時間要晚於開始時間（同一天內）。': 'Giờ kết thúc phải muộn hơn giờ bắt đầu (trong cùng một ngày).',
    '注意：這是「昨天補登」，日期不是今天。': 'Lưu ý: đây là đăng ký bổ sung cho hôm qua, ngày không phải hôm nay.',
    '※ 部門、人員、起訖時間沒填齊，這次不會算進之後的效率統計。': '※ Bộ phận, nhân viên, giờ bắt đầu/kết thúc chưa điền đủ, lần này sẽ không được tính vào thống kê hiệu suất.',
    '確定送出嗎？': 'Xác nhận gửi?'
  };

  // ---------- 對照表：有數字或名稱的句型 ----------
  var LBL = { '折盒NG': 'hộp gấp lỗi (NG)', '折盒': 'gấp hộp', '進貨NG': 'hàng nhập lỗi (NG)', '進貨': 'nhập hàng', '使用NG': 'sử dụng lỗi (NG)', '使用': 'sử dụng' };
  // 「金磚底盒 折盒 120、金磚底盒 折盒NG 3」這種清單；有任何一項看不懂就整串不翻
  function itemList(str) {
    var parts = String(str).split('、'), out = [];
    for (var i = 0; i < parts.length; i++) {
      var m = /^(?:([^：]+?) )?(折盒NG|折盒|進貨NG|進貨|使用NG|使用)(?: ([\d.,]+))?$/.exec(parts[i].trim());
      if (!m) return null;
      out.push((m[1] ? m[1] + ' ' : '') + LBL[m[2]] + (m[3] ? ' ' + m[3] : ''));
    }
    return out.join(', ');
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  var PAT = [
    [/^(\d{4}\/\d{2}\/\d{2})（今天）$/, function (m) { return m[1] + ' (hôm nay)'; }],
    [/^(\d{4}\/\d{2}\/\d{2})（昨天補登）$/, function (m) { return m[1] + ' (bổ sung hôm qua)'; }],
    [/^(\d{4}\/\d{2}\/\d{2}) 今天$/, function (m) { return m[1] + ' Hôm nay'; }],
    [/^(\d{4}\/\d{2}\/\d{2}) 昨天$/, function (m) { return m[1] + ' Hôm qua'; }],
    [/^(\d{4}\/\d{2}\/\d{2}) 已鎖定$/, function (m) { return m[1] + ' Đã khóa'; }],
    [/^(.+) 已經過去了，這一天的紀錄已$/, function (m) { return m[1] + ' đã qua, bản ghi của ngày này đã bị '; }],
    [/^今天已登記：(.+)$/, function (m) { var l = itemList(m[1]); return l ? 'Hôm nay đã đăng ký: ' + l : null; }],
    [/^(\d+) 筆$/, function (m) { return m[1] + ' dòng'; }],
    [/^已撤銷 (\d+) 筆$/, function (m) { return 'Đã hủy ' + m[1] + ' dòng'; }],
    [/^看每一筆（(\d+) 筆）$/, function (m) { return 'Xem từng dòng (' + m[1] + ' dòng)'; }],
    [/^折盒人員：(.+?)　(\d{1,2}:\d{2})～(\d{1,2}:\d{2})（(\d+) 分鐘）$/, function (m) { return 'Người gấp hộp: ' + m[1] + '  ' + m[2] + '–' + m[3] + ' (' + m[4] + ' phút)'; }],
    [/^折盒部門：(.+)$/, function (m) { return 'Bộ phận gấp hộp: ' + trAll(m[1]); }],
    [/^折盒人員：(.+)$/, function (m) { return 'Người gấp hộp: ' + trAll(m[1]); }],
    [/^備註：(.+)$/, function (m) { return 'Ghi chú: ' + m[1]; }],
    [/^(\d{1,2}:\d{2})～(\d{1,2}:\d{2})（(\d+) 分鐘）$/, function (m) { return m[1] + '–' + m[2] + ' (' + m[3] + ' phút)'; }],
    [/^(.+)（共 (\d+) 天，有登記的 (\d+) 天、(\d+) 筆）$/, function (m) { return m[1] + ' (tổng ' + m[2] + ' ngày, có đăng ký ' + m[3] + ' ngày, ' + m[4] + ' dòng)'; }],
    [/^：(.+) (\d+)／(\d+)$/, function (m) { return ': ' + m[1] + ' ' + m[2] + ' / ' + m[3]; }],
    [/^修改：(.+) (折盒NG|折盒|進貨NG)$/, function (m) { return 'Sửa: ' + m[1] + ' ' + LBL[m[2]]; }],
    [/^數量（(折盒NG|折盒|進貨NG)）$/, function (m) { return 'Số lượng (' + LBL[m[1]] + ')'; }],
    // 單一項目：「金磚底盒 折盒」「金磚底盒 折盒NG」（格子的 aria-label、逐日明細的欄位）
    [/^([^：]+) (折盒NG|折盒|進貨NG|進貨)$/, function (m) { return m[1] + ' ' + LBL[m[2]]; }],
    // 清單：「金磚底盒 折盒 120、金磚底盒 折盒NG 3」
    [/^[^：]+ (?:折盒NG|折盒|進貨NG|進貨|使用NG|使用) [\d.,]+(?:、[^：]+)?$/, function (m) { return itemList(m[0]); }],
    [/^已新增「(.+)」$/, function (m) { return 'Đã thêm "' + m[1] + '"'; }],
    [/^匯出失敗：(.+)$/, function (m) { return 'Xuất thất bại: ' + m[1]; }],
    [/^已更新：折盒頁不顯示 (\d+) 個包材$/, function (m) { return 'Đã cập nhật: trang gấp hộp ẩn ' + m[1] + ' vật liệu'; }],
    [/^已登記 (\d+) 筆(?:（含連動自動登記 (\d+) 筆）)?(?:（(\d+\/\d+)）)?$/, function (m) { return 'Đã đăng ký ' + m[1] + ' dòng' + (m[2] ? ' (gồm ' + m[2] + ' dòng tự động liên kết)' : '') + (m[3] ? ' (' + m[3] + ')' : ''); }],
    [/^要清除已填的 (\d+) 格數字嗎？\n還沒送出的內容會不見。$/, function (m) { return 'Xóa ' + m[1] + ' ô đã điền?\nNội dung chưa gửi sẽ bị mất.'; }],
    [/^數量不能是負數，請修正這 (\d+) 格：\n([\s\S]*)$/, function (m) { return 'Số lượng không được là số âm, vui lòng sửa ' + m[1] + ' ô sau:\n' + m[2].replace(/(.+?) (折盒NG|折盒|進貨NG)(、| 等|$)/g, function (x, a, b, c) { return a + ' ' + LBL[b] + (c === '、' ? ', ' : c === ' 等' ? ' …' : ''); }); }],
    // 送出前確認視窗（多行，逐行翻）
    [/^(\d{4}\/\d{2}\/\d{2}) 共 (\d+) 筆：(.+)$/, function (m) { var tail = m[3], more = ''; var mm = /^(.*?)(?: 等 (\d+) 筆)?$/.exec(tail); var l = itemList(mm[1]); return l ? m[1] + ' tổng ' + m[2] + ' dòng: ' + l + (mm[2] ? ' … (' + mm[2] + ' dòng)' : '') : null; }],
    [/^連動自動登記 (\d+) 筆：(.+)$/, function (m) { var l = itemList(m[2].replace(/(\S+) (折盒NG|折盒|進貨NG|進貨|使用NG|使用) (\d+)/g, '$1 $2 $3')); return l ? 'Tự động liên kết ' + m[1] + ' dòng: ' + l : null; }],
    [/^起訖時間：(.+)$/, function (m) { return 'Giờ bắt đầu – kết thúc: ' + trAll(m[1]); }],
    [/^有 (\d+) 格填了小數，已四捨五入成整數。$/, function (m) { return 'Có ' + m[1] + ' ô điền số thập phân, đã làm tròn thành số nguyên.'; }],
    [/^有數量在 ([\d,]+) 以上，請確認沒有多打 0。$/, function (m) { return 'Có số lượng từ ' + m[1] + ' trở lên, vui lòng kiểm tra không gõ thừa số 0.'; }]
  ];

  function trCore(core) {
    if (Object.prototype.hasOwnProperty.call(EXACT, core)) return EXACT[core];
    for (var i = 0; i < PAT.length; i++) {
      var m = PAT[i][0].exec(core);
      if (m) { var r = PAT[i][1](m); if (r != null) return r; }
    }
    return null;
  }
  // 回傳翻好的字串；對不上就回傳原字串
  function trLine(s) {
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    if (!m[2] || !/[一-鿿]/.test(m[2])) return s;
    var r = trCore(m[2]);
    return r == null ? s : m[1] + r + m[3];
  }
  function trAll(s) { return s == null ? s : trLine(String(s)); }
  function tr(s) {
    s = String(s == null ? '' : s);
    if (!/[一-鿿]/.test(s)) return s;
    var whole = trLine(s);
    if (whole !== s || s.indexOf('\n') < 0) return whole;
    return s.split('\n').map(trLine).join('\n');
  }

  // ---------- 套用到畫面 ----------
  var st = { el: null, page: '', obs: null, busy: false, timer: 0, wrapped: false };
  function isVi() { try { return root.localStorage.getItem(KEY) === 'vi'; } catch (e) { return false; } }
  function setVi(on) { try { root.localStorage.setItem(KEY, on ? 'vi' : 'zh'); } catch (e) {} }
  function active() { return isVi() && st.el && st.el.isConnected; }

  var ATTRS = ['title', 'placeholder', 'aria-label'];
  function apply(rootEl) {
    if (!rootEl) return;
    st.busy = true;
    try {
      var w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null), n, nodes = [];
      while ((n = w.nextNode())) nodes.push(n);
      nodes.forEach(function (t) {
        var p = t.parentNode, tag = p && p.nodeName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || (p && p.closest && p.closest('[data-novi]'))) return;
        var v = t.nodeValue;
        if (v && /[一-鿿]/.test(v)) { var r = trLine(v); if (r !== v) t.nodeValue = r; }
      });
      var els = rootEl.querySelectorAll ? rootEl.querySelectorAll('[title],[placeholder],[aria-label]') : [];
      Array.prototype.forEach.call(els, function (e) {
        if (e.closest && e.closest('[data-novi]')) return;
        ATTRS.forEach(function (a) { var v = e.getAttribute(a); if (v && /[一-鿿]/.test(v)) { var r = trLine(v); if (r !== v) e.setAttribute(a, r); } });
      });
    } finally { if (st.obs) st.obs.takeRecords(); st.busy = false; }
  }
  function btnHtml() {
    return '<div class="x-lang" data-novi style="display:flex;justify-content:flex-end;margin:0 0 8px"><button type="button" class="btn gray" data-lang-toggle style="min-height:34px;padding:4px 12px">' +
      (isVi() ? '🌐 中文' : '🌐 Tiếng Việt') + '</button></div>';
  }
  function ensureButton(el) {
    var b = el.querySelector(':scope > .x-lang');
    if (!b) { el.insertAdjacentHTML('afterbegin', btnHtml()); }
  }
  function refresh() {
    if (!st.el || !st.el.isConnected) return;
    st.busy = true; try { ensureButton(st.el); } finally { if (st.obs) st.obs.takeRecords(); st.busy = false; }
    if (isVi()) apply(st.el);
  }
  function schedule() { if (st.timer) return; st.timer = setTimeout(function () { st.timer = 0; refresh(); }, 0); }

  // 通知、確認、提醒視窗：越南文模式下、折盒頁開著時才翻
  function wrapDialogs() {
    if (st.wrapped) return; st.wrapped = true;
    var ot = root.cmsToast; if (typeof ot === 'function') root.cmsToast = function (t) { return ot.call(root, active() ? tr(t) : t); };
    var oc = root.confirm; root.confirm = function (m) { return oc.call(root, active() ? tr(m) : m); };
    var oa = root.alert; root.alert = function (m) { return oa.call(root, active() ? tr(m) : m); };
    // 對話框（修改一筆紀錄等）是加在 body 上的，新出現時翻一次
    new MutationObserver(function (ms) {
      if (!active()) return;
      ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n.classList && (n.classList.contains('x-dialog') || n.classList.contains('cms-modal'))) { apply(n); setTimeout(function () { apply(n); }, 50); } }); });
    }).observe(document.body, { childList: true });
  }

  // 折盒頁畫好之後呼叫：放上切換按鈕、（越南文模式）翻譯、之後局部更新也自動翻
  function attach(el, pageId) {
    st.el = el; st.page = pageId;
    wrapDialogs();
    if (!el._viBound) {
      el._viBound = true;
      el.addEventListener('click', function (e) {
        var b = e.target && e.target.closest && e.target.closest('[data-lang-toggle]');
        if (!b) return;
        e.stopPropagation();
        setVi(!isVi());
        el._xqeSig = null; // 整頁重畫，翻回中文才乾淨
        var pg = X.pages && X.pages[st.page];
        if (pg && pg.render) pg.render(el);
      }, true);
      st.obs = new MutationObserver(function () { if (!st.busy) schedule(); });
      st.obs.observe(el, { childList: true, subtree: true, characterData: true });
    }
    refresh();
  }

  root.CMSVi = { attach: attach, tr: tr, isVi: isVi, _EXACT: EXACT };
})(window, window.CMSX);
