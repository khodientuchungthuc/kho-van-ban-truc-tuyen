const { clients } = require('../lib/google');
module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end('Method Not Allowed');
  try {
    const fileId = String(req.query.id || '');
    if (!/^[\w-]{10,}$/.test(fileId)) return res.status(400).end('File ID không hợp lệ.');
    const { drive } = await clients();
    const meta = await drive.files.get({ fileId, fields:'name,mimeType', supportsAllDrives:true });
    const stream = await drive.files.get({ fileId, alt:'media', supportsAllDrives:true }, { responseType:'stream' });
    res.setHeader('Content-Type', meta.data.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(meta.data.name || 'van-ban')}`);
    res.setHeader('Cache-Control','private, no-store');
    stream.data.on('error', () => { if (!res.headersSent) res.status(502); res.end(); });
    stream.data.pipe(res);
  } catch (error) { res.status(404).end('Không thể tải nội dung văn bản: ' + error.message); }
};
