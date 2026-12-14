const { requireMethod } = require('../lib/common');
module.exports = (req, res) => {
  if (!requireMethod(req, res, 'POST')) return;
  res.setHeader('Set-Cookie', 'upload_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
  res.status(200).json({ success:true });
};
