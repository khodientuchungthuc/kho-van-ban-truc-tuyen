const { isAuthenticated, requireMethod } = require('../lib/common');
module.exports = async (req, res) => {
  if (!requireMethod(req, res, 'GET')) return;
  return res.status(200).json({ success: true, authenticated: isAuthenticated(req) });
};
