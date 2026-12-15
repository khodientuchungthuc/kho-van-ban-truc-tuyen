[README.md](https://github.com/user-attachments/files/36357852/README.md)
# Hệ thống tra cứu văn bản – Vercel + Google Apps Script Upload Gateway

Website vẫn chạy trên Vercel. Riêng việc tải file được chuyển sang Google Apps Script (GAS), chạy bằng quyền của tài khoản Google triển khai Web App. File được lưu vào thư mục Drive có sẵn và thông tin được ghi vào bảng tính có sẵn.

## 1. Đích lưu trữ được giữ nguyên

- Google Drive folder ID: `1PsstzHr2IW6WwMuqYU470WUwsCDrJWof`
- Google Spreadsheet ID: `14pjdlcolgGN5IsOF-bjbUNbBgWq5jzVX5iW6APYKvfA`
- Mặc định dùng tab đầu tiên trong Sheets. Nếu muốn chọn tab cụ thể, điền `SHEET_NAME` trong `apps-script/Code.gs`.

## 2. Triển khai Google Apps Script

1. Đăng nhập đúng tài khoản Google đang có quyền chỉnh sửa thư mục Drive và bảng tính Sheets.
2. Mở `https://script.google.com/` → **New project**.
3. Đặt tên dự án, ví dụ `Cong-tiep-nhan-van-ban`.
4. Xóa nội dung mặc định trong `Code.gs`, sao chép toàn bộ nội dung file `apps-script/Code.gs` của gói này và dán vào trình soạn thảo Apps Script.
5. Kiểm tra hai ID trong đối tượng `CONFIG` ở đầu file đúng với Drive/Sheets hiện có. Hai ID trong gói đã được điền sẵn.
6. Nếu tab dữ liệu không phải tab đầu tiên, điền đúng tên tab vào `SHEET_NAME`.
7. Nhấn **Save**.
8. Chọn hàm `authorizeAccess_` trên thanh công cụ rồi nhấn **Run**. Google yêu cầu cấp quyền; chọn tài khoản, xem xét quyền và cho phép truy cập Drive/Sheets. Nếu Google hiện cảnh báo ứng dụng chưa xác minh do đây là script riêng, chỉ tiếp tục nếu bạn tự tạo và tin cậy dự án này.
9. Chọn **Deploy → New deployment**.
10. Nhấn biểu tượng bánh răng, chọn **Web app**.
11. Description: `Cong tiep nhan tai van ban`.
12. Execute as: **Me** (tài khoản của bạn).
13. Who has access: **Anyone** (nếu chính sách Google Workspace cho phép). Đây là điều kiện để người truy cập website không cần đăng nhập Google vẫn gửi file.
14. Nhấn **Deploy**, hoàn tất bước cấp quyền nếu được hỏi.
15. Sao chép URL Web App kết thúc bằng `/exec`. Không dùng URL `/dev`.

Mở URL `/exec` trong tab mới. Nếu thấy dòng `Upload gateway is running.` thì Web App đã được triển khai.

## 3. Cấu hình Vercel

1. Vào Vercel → Project đang chạy website → **Settings → Environment Variables**.
2. Thêm biến:
   - Key: `GOOGLE_APPS_SCRIPT_URL`
   - Value: URL Web App `/exec` vừa sao chép.
   - Environment: chọn Production; chọn thêm Preview/Development nếu sử dụng.
3. Kiểm tra `MAX_UPLOAD_BYTES` nếu đang có. Đặt `10485760` tương ứng 10 MB hoặc xóa biến để dùng mặc định 10 MB. Không đặt cao hơn nếu chưa thử nghiệm giới hạn Apps Script.
4. Nhấn Save, vào **Deployments → Redeploy** deployment Production mới nhất.

## 4. Cách tải file

- Chọn hoặc kéo thả file trên website.
- Tên file theo cấu trúc `YY.MM.DD_MÃ LOẠI SỐ HIỆU_TRÍCH YẾU.pdf`.
- Ví dụ: `26.12.09_QĐ 8233_UBTP quyết định phê duyệt đề án.pdf`.
- Mặc định nhận PDF, DOC, DOCX; giới hạn 10 MB/file.
- Trình duyệt mã hóa file thành Base64 và gửi bằng form POST đến Apps Script trong iframe ẩn. Không cần CORS và không gửi nội dung file qua Vercel Function.
- Apps Script lưu file vào thư mục Drive và thêm một dòng vào Sheets.

## 5. Cấu trúc Google Sheets

Các cột được sử dụng: `STT | TÊN VĂN BẢN | LOẠI VĂN BẢN | TRÍCH YẾU NỘI DUNG | NGÀY PHÁT HÀNH | LINK ĐÍNH KÈM | FILE_ID`.

`FILE_ID` nằm ở cột G để website nhận diện file. Nếu bảng tính đã có các cột A:F, script chỉ bổ sung tiêu đề G1 nếu cần; không tạo bảng tính mới.

## 6. Quan trọng: phần nào còn cần Service Account?

Phương án B chỉ thay thế cơ chế **tải file và ghi dòng mới vào Sheets** bằng Apps Script. Các API hiện tại `/api/search`, `/api/preview` và `/api/export` vẫn dùng `GOOGLE_SERVICE_ACCOUNT_BASE64` trong `lib/google.js`.

Vì vậy:
- Nếu chỉ kiểm tra chức năng tải file, có thể thử sau khi cấu hình `GOOGLE_APPS_SCRIPT_URL`.
- Muốn tìm kiếm, xem trước PDF và xuất Excel tiếp tục hoạt động trên website, vẫn phải cấu hình Service Account hợp lệ trên Vercel và chia sẻ Drive/Sheets cho email Service Account.
- Nếu muốn bỏ hẳn Service Account khỏi toàn bộ ứng dụng, cần làm thêm một đợt chuyển các API tìm kiếm, xem trước và xuất dữ liệu sang Apps Script; đó là phạm vi rộng hơn phương án B hiện tại.

## 7. Bảo mật và giới hạn

- Upload đang công khai cho bất kỳ ai truy cập website. Không đưa tài liệu mật/nội bộ lên thư mục này nếu chưa có xác thực.
- Web App chạy bằng quyền của chủ sở hữu; người dùng website có thể yêu cầu tạo file trong thư mục. Chỉ triển khai `Anyone` nếu bạn chấp nhận rủi ro upload công khai.
- Giới hạn mặc định 10 MB/file. Apps Script có giới hạn quota/thời gian thực thi; không coi đây là giải pháp tải file dung lượng lớn hoặc tải hàng loạt không giới hạn.
- Nên giới hạn quyền truy cập website, bổ sung xác thực/chống spam hoặc quy trình duyệt file nếu dùng chính thức.
- Không đưa khóa JSON, private key hoặc Base64 Service Account lên GitHub.
