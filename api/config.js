module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  const url = String(process.env.GOOGLE_APPS_SCRIPT_URL || '').trim();
  if (!url) return res.status(500).json({ success: false, message: 'Chưa cấu hình GOOGLE_APPS_SCRIPT_URL trên Vercel.' });
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) {
    return res.status(500).json({ success: false, message: 'GOOGLE_APPS_SCRIPT_URL không đúng định dạng URL Web App /exec.' });
  }
  return res.status(200).json({ success: true, uploadUrl: url, maxUploadBytes: Math.min(Number(process.env.MAX_UPLOAD_BYTES || 10485760), 10485760) });
};
