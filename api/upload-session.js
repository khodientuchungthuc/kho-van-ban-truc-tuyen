const { clients } = require('../lib/google');
const { parseFilename, isAuthenticated, requireMethod } = require('../lib/common');

module.exports = async (req, res) => {
  if (!requireMethod(req, res, 'POST')) return;
  if (!isAuthenticated(req)) return res.status(401).json({ success:false, message:'Vui lòng đăng nhập chức năng tải văn bản.' });
  try {
    const name = String(req.body?.name || '').trim();
    const mimeType = String(req.body?.mimeType || 'application/pdf');
    const size = Number(req.body?.size || 0);
    if (!name || !size) return res.status(400).json({ success:false, message:'Thiếu tên hoặc dung lượng file.' });
    const max = Number(process.env.MAX_UPLOAD_BYTES || 26214400);
    if (size > max) return res.status(413).json({ success:false, message:`File vượt quá giới hạn ${Math.round(max/1024/1024)} MB.` });
    const allowed = ['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!allowed.includes(mimeType)) return res.status(400).json({ success:false, message:'Chỉ chấp nhận PDF, DOC hoặc DOCX.' });
    const info = parseFilename(name);
    const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
    if (!folderId) throw new Error('Thiếu GOOGLE_DRIVE_FOLDER_ID.');
    const { auth } = await clients();
    const token = (await auth.getAccessToken()).token;
    const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id,name,mimeType,size,webViewLink', {
      method:'POST',
      headers:{ Authorization:`Bearer ${token}`, 'Content-Type':'application/json; charset=UTF-8', 'X-Upload-Content-Type':mimeType, 'X-Upload-Content-Length':String(size) },
      body:JSON.stringify({ name, mimeType, parents:[folderId] })
    });
    if (!response.ok) throw new Error(`Không tạo được phiên tải lên Google Drive: ${await response.text()}`);
    const sessionUri = response.headers.get('location');
    if (!sessionUri) throw new Error('Google Drive không trả về địa chỉ phiên tải lên.');
    return res.status(200).json({ success:true, sessionUri, info });
  } catch (error) { return res.status(400).json({ success:false, message:error.message }); }
};
