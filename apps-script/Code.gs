/**
 * CỔNG TIẾP NHẬN TẢI VĂN BẢN TỪ WEBSITE VERCEL
 * Chạy bằng tài khoản Google triển khai Web App.
 * Không cần GOOGLE_SERVICE_ACCOUNT_BASE64 cho chức năng tải file.
 */
const CONFIG = {
  DRIVE_FOLDER_ID: '1PsstzHr2IW6WwMuqYU470WUwsCDrJWof',
  SPREADSHEET_ID: '14pjdlcolgGN5IsOF-bjbUNbBgWq5jzVX5iW6APYKvfA',
  SHEET_NAME: '', // Để trống = dùng tab đầu tiên; hoặc điền chính xác tên tab.
  MAX_UPLOAD_BYTES: 10 * 1024 * 1024 // 10 MB/file; có thể điều chỉnh thận trọng.
};
const HEADERS = ['STT', 'TÊN VĂN BẢN', 'LOẠI VĂN BẢN', 'TRÍCH YẾU NỘI DUNG', 'NGÀY PHÁT HÀNH', 'LINK ĐÍNH KÈM', 'FILE_ID'];


// Chạy thủ công một lần trong Apps Script Editor để cấp quyền Drive/Sheets cho chủ sở hữu.
function authorizeAccess_() {
  DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID).getName();
  SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheets()[0].getName();
  Logger.log('Đã cấp quyền truy cập thư mục Drive và bảng tính Sheets.');
}

function doGet() {
  return HtmlService.createHtmlOutput('<!doctype html><meta charset="utf-8"><p>Upload gateway is running.</p>')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function doPost(e) {
  let requestId = '';
  try {
    const raw = e && e.parameter && e.parameter.payload;
    if (!raw) throw new Error('Không nhận được dữ liệu file từ website.');
    const payload = JSON.parse(raw);
    requestId = String(payload.requestId || '');
    const name = String(payload.name || '').trim();
    const mimeType = String(payload.mimeType || '').trim();
    const base64 = String(payload.base64 || '');
    if (!name || !base64) throw new Error('Thiếu tên hoặc nội dung file.');

    const info = parseFilename_(name);
    const ext = name.toLowerCase().split('.').pop();
    const allowed = {
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    };
    if (!allowed[ext]) throw new Error('Chỉ nhận file PDF, DOC hoặc DOCX.');
    if (mimeType && mimeType !== allowed[ext] && mimeType !== 'application/octet-stream') {
      throw new Error('Định dạng file không khớp phần mở rộng.');
    }
    const estimatedBytes = Math.floor(base64.length * 3 / 4);
    if (estimatedBytes > CONFIG.MAX_UPLOAD_BYTES) {
      throw new Error('File vượt quá giới hạn ' + Math.round(CONFIG.MAX_UPLOAD_BYTES / 1024 / 1024) + ' MB.');
    }

    const bytes = Utilities.base64Decode(base64);
    if (bytes.length > CONFIG.MAX_UPLOAD_BYTES) throw new Error('File vượt quá giới hạn dung lượng cho phép.');
    const blob = Utilities.newBlob(bytes, allowed[ext], name);
    const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
    const spreadsheet = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    const sheet = getTargetSheet_(spreadsheet);
    ensureHeaders_(sheet);

    // Tạo file trước; nếu ghi Sheet lỗi thì báo rõ để có thể đăng ký lại mà không tải trùng.
    const file = folder.createFile(blob);
    const fileId = file.getId();
    const fileUrl = file.getUrl();
    try {
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try {
        const lastRow = sheet.getLastRow();
        const rows = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, 7).getValues() : [];
        const duplicate = rows.some(row => String(row[6] || '') === fileId);
        if (!duplicate) {
          const maxStt = rows.reduce((max, row) => Math.max(max, Number(row[0]) || 0), 0);
          sheet.appendRow([maxStt + 1, info.number, info.type, info.summary, info.isoDate, fileUrl, fileId]);
        }
      } finally {
        lock.releaseLock();
      }
    } catch (sheetError) {
      throw new Error('File đã được lưu trên Drive (mã ' + fileId + ') nhưng chưa ghi được Sheets: ' + sheetError.message);
    }

    return responseHtml_({ success: true, requestId, message: 'Đã lưu file vào Google Drive và cập nhật Google Sheets.', fileId, fileUrl, stt: sheet.getLastRow() - 1 });
  } catch (err) {
    return responseHtml_({ success: false, requestId, message: err && err.message ? err.message : String(err) });
  }
}

function getTargetSheet_(spreadsheet) {
  if (CONFIG.SHEET_NAME) {
    const named = spreadsheet.getSheetByName(CONFIG.SHEET_NAME);
    if (!named) throw new Error('Không tìm thấy tab Google Sheets: ' + CONFIG.SHEET_NAME);
    return named;
  }
  const first = spreadsheet.getSheets()[0];
  if (!first) throw new Error('Bảng tính không có trang tính.');
  return first;
}

function ensureHeaders_(sheet) {
  const current = sheet.getRange(1, 1, 1, 7).getDisplayValues()[0];
  if (!current.some(String)) {
    sheet.getRange(1, 1, 1, 7).setValues([HEADERS]);
  } else if (current[6] !== 'FILE_ID') {
    sheet.getRange(1, 7).setValue('FILE_ID');
  }
}

function parseFilename_(originalName) {
  let name = String(originalName || '').normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\u00A0/g, ' ').trim();
  name = name.replace(/\.[^.]+$/, '').replace(/\s+/g, ' ').trim();
  const match = name.match(/^(\d{2}\.\d{2}\.\d{2})\s*_\s*\*?\s*([^_]+?)\s*_\s*\*?\s*(.+)$/);
  if (!match) throw new Error('Tên file chưa đúng cấu trúc YY.MM.DD_MÃ LOẠI SỐ HIỆU_TRÍCH YẾU.pdf');
  const [yy, mm, dd] = match[1].split('.').map(Number);
  const year = 2000 + yy;
  const check = new Date(Date.UTC(year, mm - 1, dd));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== mm - 1 || check.getUTCDate() !== dd) {
    throw new Error('Ngày trong tên file không hợp lệ.');
  }
  const typeAndNumber = match[2].trim().replace(/\s+/g, ' ');
  const split = typeAndNumber.match(/^(\S+)\s+(.+)$/);
  if (!split) throw new Error('Không tách được mã loại và số hiệu văn bản.');
  const summary = match[3].trim().replace(/\s+/g, ' ');
  if (!summary) throw new Error('Tên file đang thiếu trích yếu nội dung.');
  return {
    type: split[1].trim(),
    number: split[2].trim(),
    summary,
    isoDate: year + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0')
  };
}

function responseHtml_(result) {
  const json = JSON.stringify(result).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
  const html = '<!doctype html><html><head><meta charset="utf-8"></head><body><script>' +
    'try{window.parent.postMessage({type:"GAS_DRIVE_UPLOAD_RESULT",payload:' + json + '},"*");}catch(e){}' +
    '</script><p>Đã xử lý yêu cầu. Bạn có thể đóng cửa sổ này.</p></body></html>';
  return HtmlService.createHtmlOutput(html).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
