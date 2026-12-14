const { createSession, requireMethod } = require('../lib/common');
module.exports = (req, res) => {
  if (!requireMethod(req, res, 'POST')) return;
  if (!process.env.UPLOAD_PASSWORD || !process.env.SESSION_SECRET) return res.status(500).json({ success:false, message:'Chưa cấu hình mật khẩu tải lên hoặc SESSION_SECRET.' });
  if (String(req.body?.password || '') !== process.env.UPLOAD_PASSWORD) return res.status(401).json({ success:false, message:'Mật khẩu không chính xác.' });
  res.setHeader('Set-Cookie', `upload_session=${createSession()}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800`);
  return res.status(200).json({ success:true });
};
