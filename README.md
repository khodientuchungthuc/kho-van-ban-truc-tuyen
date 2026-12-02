const CONFIG = {
  SPREADSHEET_ID: '14pjdlcolgGN5IsOF-bjbUNbBgWq5jzVX5iW6APYKvfA',
  DRIVE_FOLDER_ID: '1PsstzHr2IW6WwMuqYU470WUwsCDrJWof',
  DATA_SHEET: 'DanhMucVanBan',
  REQUEST_SHEET: 'YeuCauTruyCap',
  // Có thể khai báo email quản trị để nhận thông báo yêu cầu truy cập.
  ADMIN_EMAIL: ''
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Tra cứu văn bản')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function getInitialData() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sh = ss.getSheetByName(CONFIG.DATA_SHEET);
  if (!sh || sh.getLastRow() < 2) {
    return { records: [], counts: { nghiepVu: 0, phatHanh: 0, total: 0 } };
  }

  const values = sh.getDataRange().getDisplayValues();
  const headers = values.shift().map(h => String(h).trim());
  const records = values.map((row, index) => {
    const obj = {};
    headers.forEach((h, i) => obj[h] = row[i] || '');
    return normalizeRecord_(obj, index + 2);
  }).filter(r => r.maVanBan && r.nhom && r.trichYeu);

  const counts = {
    nghiepVu: records.filter(r => r.nhom === 'Văn bản nghiệp vụ').length,
    phatHanh: records.filter(r => r.nhom === 'Văn bản đã phát hành').length,
    total: records.length
  };
  return { records, counts };
}

function normalizeRecord_(o, rowNumber) {
  return {
    rowNumber,
    maVanBan: String(o['Mã văn bản'] || '').trim(),
    nhom: String(o['Nhóm văn bản'] || '').trim(),
    soKyHieu: String(o['Số, ký hiệu'] || '').trim(),
    ngayBanHanh: String(o['Ngày ban hành'] || '').trim(),
    coQuan: String(o['Cơ quan ban hành'] || '').trim(),
    trichYeu: String(o['Trích yếu'] || '').trim(),
    tuKhoa: String(o['Từ khóa'] || '').trim(),
    loaiVanBan: String(o['Loại văn bản'] || '').trim(),
    fileId: String(o['File ID'] || '').trim(),
    fileUrl: String(o['Link tệp'] || '').trim(),
    ghiChu: String(o['Ghi chú'] || '').trim(),
    trangThai: String(o['Trạng thái'] || 'Đang sử dụng').trim()
  };
}

function searchDocuments(filters) {
  const data = getInitialData();
  const keyword = normalizeText_(filters.keyword || '');
  const group = filters.group || 'Tất cả';
  const from = parseDateInput_(filters.from);
  const to = parseDateInput_(filters.to);

  const results = data.records.filter(r => {
    if (r.trangThai.toLowerCase() === 'ngừng sử dụng') return false;
    if (group !== 'Tất cả' && r.nhom !== group) return false;

    const searchable = normalizeText_([
      r.soKyHieu, r.coQuan, r.trichYeu, r.noiDung, r.tuKhoa, r.loaiVanBan, r.ghiChu
    ].join(' '));
    if (keyword && !searchable.includes(keyword)) return false;

    const d = parseVietnameseDate_(r.ngayBanHanh);
    if (from && (!d || d < from)) return false;
    if (to && (!d || d > to)) return false;
    return true;
  });

  return {
    records: results,
    counts: {
      total: results.length,
      nghiepVu: results.filter(r => r.nhom === 'Văn bản nghiệp vụ').length,
      phatHanh: results.filter(r => r.nhom === 'Văn bản đã phát hành').length
    }
  };
}

function requestDocumentAccess(payload) {
  const email = String(payload.email || '').trim().toLowerCase();
  const purpose = String(payload.purpose || '').trim();
  const maVanBan = String(payload.maVanBan || '').trim();
  const fileId = String(payload.fileId || '').trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Vui lòng nhập địa chỉ email hợp lệ.');
  }
  if (!maVanBan || !fileId) throw new Error('Không xác định được văn bản cần yêu cầu truy cập.');
  if (!purpose) throw new Error('Vui lòng nêu mục đích khai thác văn bản.');

  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  let sh = ss.getSheetByName(CONFIG.REQUEST_SHEET);
  if (!sh) {
    sh = ss.insertSheet(CONFIG.REQUEST_SHEET);
    sh.appendRow(['Thời gian yêu cầu', 'Email người yêu cầu', 'Mã văn bản', 'File ID', 'Mục đích', 'Trạng thái', 'Người xử lý', 'Thời gian xử lý', 'Ghi chú xử lý']);
  }

  const values = sh.getDataRange().getDisplayValues();
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (String(row[1]).trim().toLowerCase() === email &&
        String(row[2]).trim() === maVanBan &&
        String(row[5]).trim() === 'Chờ duyệt') {
      return { success: true, message: 'Yêu cầu của bạn đã được ghi nhận trước đó và đang chờ xử lý.' };
    }
  }

  sh.appendRow([new Date(), email, maVanBan, fileId, purpose, 'Chờ duyệt', '', '', '']);

  if (CONFIG.ADMIN_EMAIL) {
    MailApp.sendEmail({
      to: CONFIG.ADMIN_EMAIL,
      subject: 'Yêu cầu truy cập văn bản: ' + maVanBan,
      body: 'Email: ' + email + '\nMã văn bản: ' + maVanBan +
            '\nFile ID: ' + fileId + '\nMục đích: ' + purpose +
            '\nVui lòng kiểm tra sheet ' + CONFIG.REQUEST_SHEET + ' để xử lý.'
    });
  }
  return { success: true, message: 'Đã gửi yêu cầu truy cập. Cơ quan quản lý sẽ xem xét và phản hồi theo quy trình nội bộ.' };
}

function checkDocumentApproval(payload) {
  const email = String(payload.email || '').trim().toLowerCase();
  const maVanBan = String(payload.maVanBan || '').trim();
  const fileId = String(payload.fileId || '').trim();
  if (!email || !maVanBan || !fileId) return { approved: false };

  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sh = ss.getSheetByName(CONFIG.REQUEST_SHEET);
  if (!sh || sh.getLastRow() < 2) return { approved: false };

  const rows = sh.getDataRange().getDisplayValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    const r = rows[i];
    if (String(r[1]).trim().toLowerCase() === email &&
        String(r[2]).trim() === maVanBan &&
        String(r[3]).trim() === fileId &&
        String(r[5]).trim() === 'Đã duyệt') {
      return { approved: true };
    }
  }
  return { approved: false };
}

function normalizeText_(s) {
  return String(s).toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'd')
    .replace(/\s+/g, ' ').trim();
}

function parseDateInput_(s) {
  if (!s) return null;
  const p = String(s).split('-').map(Number);
  if (p.length !== 3) return null;
  return new Date(p[0], p[1] - 1, p[2], 0, 0, 0, 0);
}

function parseVietnameseDate_(s) {
  if (!s) return null;
  const m = String(s).match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 0, 0, 0, 0);
  const iso = String(s).match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]), 0, 0, 0, 0);
  return null;
}
