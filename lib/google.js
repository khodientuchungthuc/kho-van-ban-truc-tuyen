const { google } = require('googleapis');

// Thư mục Drive mặc định đã được cấu hình cho ứng dụng.
// Có thể ghi đè bằng GOOGLE_DRIVE_FOLDER_ID trong Vercel khi cần đổi thư mục.
const DEFAULT_DRIVE_FOLDER_ID = '1PsstzHr2IW6WwMuqYU470WUwsCDrJWof';

function getDriveFolderId() {
  return (process.env.GOOGLE_DRIVE_FOLDER_ID || DEFAULT_DRIVE_FOLDER_ID).trim();
}

function serviceAccount() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_BASE64;
  if (!raw) throw new Error('Thiếu GOOGLE_SERVICE_ACCOUNT_BASE64 trên Vercel.');
  let json;
  try { json = JSON.parse(Buffer.from(raw, 'base64').toString('utf8')); }
  catch { throw new Error('GOOGLE_SERVICE_ACCOUNT_BASE64 không hợp lệ.'); }
  return json;
}

function auth() {
  const credentials = serviceAccount();
  return new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: [
      'https://www.googleapis.com/auth/drive',
      'https://www.googleapis.com/auth/spreadsheets'
    ]
  });
}

async function clients() {
  const client = auth();
  await client.authorize();
  return {
    auth: client,
    drive: google.drive({ version: 'v3', auth: client }),
    sheets: google.sheets({ version: 'v4', auth: client })
  };
}

async function getSheetTitle(sheets) {
  const configured = (process.env.GOOGLE_SHEET_NAME || '').trim();
  if (configured) return configured;
  const meta = await sheets.spreadsheets.get({ spreadsheetId: process.env.GOOGLE_SPREADSHEET_ID, fields: 'sheets.properties.title' });
  const first = meta.data.sheets?.[0]?.properties?.title;
  if (!first) throw new Error('Google Sheets không có trang tính.');
  return first;
}

async function sheetRange(sheets) {
  const name = await getSheetTitle(sheets);
  return `'${name.replace(/'/g, "''")}'!A:G`;
}

async function ensureHeaders(sheets) {
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  if (!spreadsheetId) throw new Error('Thiếu GOOGLE_SPREADSHEET_ID.');
  const range = await sheetRange(sheets);
  const result = await sheets.spreadsheets.values.get({ spreadsheetId, range: range.split('!')[0] + '!A1:G1' });
  const current = result.data.values?.[0] || [];
  const headers = ['STT','TÊN VĂN BẢN','LOẠI VĂN BẢN','TRÍCH YẾU NỘI DUNG','NGÀY PHÁT HÀNH','LINK ĐÍNH KÈM','FILE_ID'];
  if (current.length === 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId, range: range.split('!')[0] + '!A1:G1', valueInputOption: 'RAW',
      requestBody: { values: [headers] }
    });
  } else if (current.length < 7 || current[6] !== 'FILE_ID') {
    await sheets.spreadsheets.values.update({
      spreadsheetId, range: range.split('!')[0] + '!G1', valueInputOption: 'RAW',
      requestBody: { values: [['FILE_ID']] }
    });
  }
}

module.exports = { clients, sheetRange, ensureHeaders, getSheetTitle, getDriveFolderId };
