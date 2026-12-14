const XLSX = require('xlsx');
const { clients, sheetRange } = require('../lib/google');
module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).end('Method Not Allowed');
  try {
    const { sheets } = await clients();
    const range = await sheetRange(sheets);
    const result = await sheets.spreadsheets.values.get({ spreadsheetId:process.env.GOOGLE_SPREADSHEET_ID, range });
    const rows = result.data.values || [];
    const headers = ['STT','TÊN VĂN BẢN','LOẠI VĂN BẢN','TRÍCH YẾU NỘI DUNG','NGÀY PHÁT HÀNH','LINK ĐÍNH KÈM','FILE_ID'];
    if (!rows.length) rows.push(headers);
    else if (rows[0].length < 7) rows[0] = headers;
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{wch:8},{wch:24},{wch:18},{wch:65},{wch:18},{wch:55},{wch:28}];
    XLSX.utils.book_append_sheet(wb, ws, 'Danh muc van ban');
    const buffer = XLSX.write(wb, { type:'buffer', bookType:'xlsx' });
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''danh-muc-van-ban.xlsx");
    res.status(200).send(buffer);
  } catch (error) { res.status(500).json({ success:false, message:error.message }); }
};
