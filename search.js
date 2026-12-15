const { clients, sheetRange } = require('../lib/google');
const { normalize, requireMethod } = require('../lib/common');
module.exports = async (req, res) => {
  if (!requireMethod(req, res, 'GET')) return;
  try {
    const keyword = String(req.query.keyword || '').trim();
    const date = String(req.query.date || '').trim();
    if (!keyword && !date) return res.status(400).json({ success:false, message:'Vui lòng nhập từ khóa hoặc chọn ngày phát hành.' });
    const { sheets } = await clients();
    const range = await sheetRange(sheets);
    const result = await sheets.spreadsheets.values.get({ spreadsheetId:process.env.GOOGLE_SPREADSHEET_ID, range });
    const rows = (result.data.values || []).slice(1);
    const terms = normalize(keyword).split(/\s+/).filter(Boolean);
    const output = rows.map(row => {
      const [stt, number, type, summary, dateValue, fileUrl, fileId] = row;
      const searchable = normalize([number,type,summary].join(' '));
      const dateText = typeof dateValue === 'string' ? dateValue : String(dateValue || '');
      const dateMatch = !date || dateText === date || dateText.split('/').reverse().join('-') === date;
      const keywordMatch = !terms.length || terms.every(term => searchable.includes(term));
      return { stt, number, type, summary, date:formatDate(dateValue), isoDate:toIso(dateValue), fileUrl, fileId, fileName:`${type || ''} ${number || ''}`.trim(), keywordMatch, dateMatch };
    }).filter(x => x.keywordMatch && x.dateMatch)
      .sort((a,b) => (b.isoDate || '').localeCompare(a.isoDate || ''))
      .slice(0,200).map(({keywordMatch,dateMatch,...item})=>item);
    return res.status(200).json({ success:true, total:output.length, results:output });
  } catch (error) { return res.status(500).json({ success:false, message:error.message }); }
};
function toIso(value) {
  if (!value) return '';
  if (typeof value === 'number') return '';
  const s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}` : '';
}
function formatDate(value) { const iso=toIso(value); if (!iso) return String(value || ''); const [y,m,d]=iso.split('-'); return `${d}/${m}/${y}`; }
