const crypto = require('crypto');

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function parseFilename(originalName) {
  let name = String(originalName || '').normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\u00A0/g, ' ').trim();
  name = name.replace(/\.[^.]+$/, '').replace(/\s+/g, ' ').trim();
  const match = name.match(/^(\d{2}\.\d{2}\.\d{2})\s*_\s*\*?\s*([^_]+?)\s*_\s*\*?\s*(.+)$/);
  if (!match) throw new Error('Tên file chưa đúng cấu trúc YY.MM.DD_MÃ LOẠI SỐ HIỆU_TRÍCH YẾU.pdf');
  const dateText = match[1];
  const dateParts = dateText.split('.').map(Number);
  const year = 2000 + dateParts[0], month = dateParts[1], day = dateParts[2];
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day)
    throw new Error('Ngày trong tên file không hợp lệ.');
  const typeAndNumber = match[2].trim().replace(/\s+/g, ' ');
  const split = typeAndNumber.match(/^(\S+)\s+(.+)$/);
  if (!split) throw new Error('Không tách được mã loại và số hiệu văn bản.');
  const summary = match[3].trim().replace(/\s+/g, ' ');
  if (!summary) throw new Error('Tên file đang thiếu trích yếu nội dung.');
  return {
    number: split[2].trim(), type: split[1].trim(), summary,
    date: `${String(day).padStart(2,'0')}/${String(month).padStart(2,'0')}/${year}`,
    isoDate: `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`
  };
}

function sign(value) {
  return crypto.createHmac('sha256', process.env.SESSION_SECRET || '').update(value).digest('hex');
}
function createSession() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}
function isAuthenticated(req) {
  const cookie = req.headers.cookie || '';
  const token = cookie.split(';').map(x => x.trim()).find(x => x.startsWith('upload_session='))?.slice('upload_session='.length);
  if (!token || !process.env.SESSION_SECRET) return false;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return false;
  const actual = Buffer.from(signature);
  const expected = Buffer.from(sign(payload));
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return false;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Date.now(); }
  catch { return false; }
}
function requireMethod(req, res, method) {
  if (req.method !== method) { res.setHeader('Allow', method); res.status(405).json({ success:false, message:'Phương thức không được hỗ trợ.' }); return false; }
  return true;
}
module.exports = { normalize, parseFilename, createSession, isAuthenticated, requireMethod };
