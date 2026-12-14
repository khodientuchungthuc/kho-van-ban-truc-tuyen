const { clients, ensureHeaders, sheetRange } = require('../lib/google');
const { isAuthenticated, requireMethod } = require('../lib/common');
module.exports = async (req, res) => {
  if (!requireMethod(req, res, 'POST')) return;
  if (!isAuthenticated(req)) return res.status(401).json({ success:false, message:'Phiên đăng nhập đã hết hạn.' });
  try {
    const { fileId, name, info } = req.body || {};
    if (!fileId || !name || !info?.summary) return res.status(400).json({ success:false, message:'Thiếu dữ liệu file để cập nhật danh mục.' });
    const { drive, sheets } = await clients();
    const file = await drive.files.get({ fileId, fields:'id,name,mimeType,webViewLink,trashed', supportsAllDrives:true });
    if (file.data.trashed) throw new Error('File đã bị xóa khỏi Drive.');
    await ensureHeaders(sheets);
    const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
    const range = await sheetRange(sheets);
    const existing = await sheets.spreadsheets.values.get({ spreadsheetId, range });
    const rows = existing.data.values || [];
    const duplicate = rows.slice(1).some(row => row[6] === fileId);
    if (duplicate) return res.status(200).json({ success:true, message:'File đã có trong danh mục.', duplicate:true });
    const stt = Math.max(0, ...rows.slice(1).map(r => Number(r[0]) || 0)) + 1;
    const url = file.data.webViewLink || `https://drive.google.com/file/d/${fileId}/view`;
    await sheets.spreadsheets.values.append({
      spreadsheetId, range, valueInputOption:'USER_ENTERED', insertDataOption:'INSERT_ROWS',
      requestBody:{ values:[[stt, info.number, info.type, info.summary, info.isoDate, url, fileId]] }
    });
    return res.status(200).json({ success:true, message:'Đã lưu file vào Drive và cập nhật Google Sheets.', stt });
  } catch (error) { return res.status(400).json({ success:false, message:error.message }); }
};
