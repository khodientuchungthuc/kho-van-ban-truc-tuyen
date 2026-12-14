# Hệ thống tra cứu và quản lý văn bản

Ứng dụng Vercel + GitHub + Google Drive + Google Sheets. Giao diện tìm kiếm công khai; tải file lên được bảo vệ bằng mật khẩu quản trị.

## 1. Chuẩn bị Google

1. Tạo Google Cloud Project, bật **Google Drive API** và **Google Sheets API**.
2. Tạo Service Account và tải khóa JSON.
3. Chia sẻ thư mục Drive đích với email `client_email` của Service Account, quyền **Editor**.
4. Chia sẻ Google Spreadsheet với cùng email, quyền **Editor**.
5. Giữ nguyên hai ID hiện có trong `.env.example` nếu đó đúng là thư mục và bảng tính muốn sử dụng. Có thể thay ID trong biến môi trường Vercel.
6. Tên file phải theo cấu trúc `YY.MM.DD_MÃ LOẠI SỐ HIỆU_TRÍCH YẾU.pdf`, ví dụ `26.06.01_BM 09a_Báo cáo sơ bộ 6 tháng.pdf`.

## 2. Cấu hình Vercel Environment Variables

Tạo các biến sau trong Project Settings → Environment Variables:

- `GOOGLE_SERVICE_ACCOUNT_BASE64`: nội dung JSON khóa Service Account được mã hóa Base64 một dòng.
- `GOOGLE_DRIVE_FOLDER_ID`: ID thư mục Drive.
- `GOOGLE_SPREADSHEET_ID`: ID Google Sheets.
- `GOOGLE_SHEET_NAME`: tên tab trong bảng tính; để trống sẽ dùng tab đầu tiên (nếu tab đầu tiên không tên `Sheet1`, hãy điền đúng tên tab).
- `UPLOAD_PASSWORD`: mật khẩu quản trị tải file.
- `SESSION_SECRET`: chuỗi bí mật ngẫu nhiên dài, khác mật khẩu quản trị.
- `MAX_UPLOAD_BYTES`: tùy chọn, mặc định 26214400 (25 MB).

Trên Windows PowerShell, mã hóa JSON thành Base64:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("service-account.json"))
```

Dán kết quả vào `GOOGLE_SERVICE_ACCOUNT_BASE64`. Không đưa file JSON khóa lên GitHub.

## 3. Đưa lên GitHub và Vercel

1. Tải toàn bộ thư mục dự án lên một GitHub repository.
2. Vào Vercel → Add New → Project → Import Git Repository.
3. Framework Preset: Other; Build Command và Output Directory để mặc định/trống.
4. Thêm Environment Variables như mục 2.
5. Deploy. Mỗi lần push code lên nhánh đã kết nối, Vercel tự triển khai lại.

## 4. Cấu trúc Google Sheets

Hệ thống sử dụng các cột: `STT | TÊN VĂN BẢN | LOẠI VĂN BẢN | TRÍCH YẾU NỘI DUNG | NGÀY PHÁT HÀNH | LINK ĐÍNH KÈM | FILE_ID`.
Cột G `FILE_ID` được bổ sung để website xem nội dung trực tiếp. Không xóa hoặc đổi thứ tự các cột A:G.

## 5. Cách sử dụng

- Tra cứu: công khai, nhập một hoặc nhiều từ khóa. Hệ thống bỏ dấu, không phân biệt hoa thường và yêu cầu mọi từ khóa nhập vào đều xuất hiện trong phần số hiệu/loại/trích yếu (không cần liền nhau hoặc đúng thứ tự).
- Tải file: khu vực tải lên hiển thị ngay trên trang. Kéo/thả file vào khung tải lên sẽ tự động bắt đầu tải nếu đã đăng nhập quản trị; nếu chưa đăng nhập, website yêu cầu đăng nhập rồi tự tiếp tục tải. Có thể nhấn “CHỌN FILE TẢI LÊN” để chọn file thủ công. Hệ thống tạo phiên tải trực tiếp lên Drive, sau đó ghi dòng dữ liệu vào Sheets.
- Xem trực tiếp: PDF hiển thị trong khung xem trước trên website thông qua API proxy. DOC/DOCX vẫn lưu được; trình duyệt có thể không hiển thị trực tiếp các định dạng này.
- Kết xuất: nút Excel đọc dữ liệu trực tiếp từ Google Sheets.

## Lưu ý triển khai

- Đây là mã nguồn khung triển khai; cần cấu hình đúng Service Account, quyền chia sẻ, ID và tên tab trước khi chạy.
- Upload dùng Google Drive resumable upload trực tiếp từ trình duyệt để tránh giới hạn body của Vercel Functions. Nếu trình duyệt hoặc chính sách mạng chặn CORS tới Google Drive, cần chuyển sang cơ chế upload qua dịch vụ trung gian hỗ trợ resumable upload.
- Chức năng preview proxy không công khai link Drive trên giao diện xem; tuy nhiên API preview là endpoint công khai theo file ID. Chỉ đưa lên thư mục các văn bản được phép công khai. Nếu tài liệu nội bộ/hạn chế truy cập, cần bổ sung phân quyền người xem.
- Vercel Function có giới hạn thời gian và giới hạn phản hồi; danh mục rất lớn có thể cần phân trang hoặc xuất bất đồng bộ.
