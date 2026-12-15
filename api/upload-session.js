const { clients, getDriveFolderId } = require('../lib/google');
const { parseFilename, requireMethod } = require('../lib/common');

module.exports = async (req, res) => {
  if (!requireMethod(req, res, 'POST')) return;
  try {
    const name = String(req.body?.name || '').trim();
    const mimeType = String(req.body?.mimeType || 'application/pdf');
    const size = Number(req.body?.size || 0);
    if (!name || !size) return res.status(400).json({ success:false, message:'Thiếu tên hoặc dung lượng file.' });
    const max = Number(process.env.MAX_UPLOAD_BYTES || 26214400);
    if (size > max) return res.status(413).json({ success:false, message:`File vượt quá giới hạn ${Math.round(max/1024/1024)} MB.` });
    const ext = name.toLowerCase().split('.').pop();
    const allowedByExt = { pdf:'application/pdf', doc:'application/msword', docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
    if (!allowedByExt[ext]) return res.status(400).json({ success:false, message:'Chỉ chấp nhận file PDF, DOC hoặc DOCX.' });
    const actualMime = allowedByExt[ext];
    if (mimeType !== actualMime && mimeType !== 'application/octet-stream') return res.status(400).json({ success:false, message:'Định dạng file không khớp với phần mở rộng.' });
    const info = parseFilename(name);
    const folderId = getDriveFolderId();
    if (!folderId) throw new Error('Chưa cấu hình thư mục Google Drive đích.');
    const { auth } = await clients();
    const token = (await auth.getAccessToken()).token;
    const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id,name,mimeType,size,webViewLink', {
      method:'POST',
      headers:{ Authorization:`Bearer ${token}`, 'Content-Type':'application/json; charset=UTF-8', 'X-Upload-Content-Type':actualMime, 'X-Upload-Content-Length':String(size) },
      body:JSON.stringify({ name, mimeType:actualMime, parents:[folderId] })
    });
    if (!response.ok) throw new Error(`Không tạo được phiên tải lên Google Drive: ${await response.text()}`);
    const sessionUri = response.headers.get('location');
    if (!sessionUri) throw new Error('Google Drive không trả về địa chỉ phiên tải lên.');
    return res.status(200).json({ success:true, sessionUri, info });
  } catch (error) { return res.status(400).json({ success:false, message:error.message }); }
};
