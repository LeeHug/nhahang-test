# Le Gourmet Bistro — Standalone Playwright Automation & STLC Runner (TypeScript)

Dự án kiểm thử tự động độc lập cho hệ thống đặt bàn nhà hàng **Le Gourmet Bistro**, viết hoàn toàn bằng **Playwright + TypeScript** theo mô hình **Page Object Model (POM)**, tách thành một Git repository riêng biệt hoàn toàn với mã nguồn web sản phẩm.

---

## 1. Kiến trúc Tách Biệt Web (SUT) & Dự án Kiểm Thử

- **Website Nhà Hàng (`BASE_URL`, mặc định `http://localhost:3000`):** Đóng vai trò là đối tượng được kiểm thử (*System Under Test*).
- **Dự án Kiểm Thử (`legourmet-bistro-automation`, Tester Runner tại cổng `4100`):** Khởi động hoàn toàn độc lập. Tester không cần bật cùng tiến trình hay sửa mã nguồn web; chỉ cần website đích đang chạy tại `BASE_URL` (Local, Staging hoặc Preview URL) tại thời điểm bấm chạy test.

---

## 2. Cấu trúc & Phân tầng Bộ Kiểm Thử

- `tests/01-register.spec.ts` (`TC_REG_001 .. TC_REG_052` — 52 test case)
- `tests/02-login.spec.ts` (`TC_LOG_001 .. TC_LOG_033` — 33 test case)
- `tests/03-booking-3steps.spec.ts` (`TC_BKG_001 .. TC_BKG_117` — 117 test case đầy đủ Đặt bàn 3 bước)
- `tests/04-conflict-concurrency.spec.ts` (`TC_CNF_001 .. TC_CNF_017` — 17 test case Chống trùng lịch 120p & Slot Mutex)
- `tests/05-lookup-cancel.spec.ts` (`TC_MGT_001 .. TC_MGT_039` — 39 test case Tra cứu & Tự hủy đơn)
- `tests/07-demo-selected.spec.ts` (**Demo Chọn Lọc — 7 kịch bản cốt lõi `@demo-core`**, chạy ~45 giây cho thuyết trình khóa luận)
- `tests/06-live-demo.spec.ts` (14 cảnh Live Demo chi tiết)
- `src/reporters/stlcReporter.ts` — Custom STLC Reporter xuất `reports/stlc-summary.json`, tách bạch **193 ca Confirmed Baseline** (đo ngưỡng `Go / No-Go >= 90%`) với **65 ca Q&A Pending (`QA-01..QA-23`) & Known Bugs**.
- `runner/server.mjs` & `runner/public/index.html` — Giao diện **Tester Runner Portal** (cổng `4100`) gọn nhẹ cho tester bấm chạy, kiểm tra `BASE_URL`, xem log live, lọc bảng kết quả STLC và tra cứu cẩm nang kiến thức.

---

## 3. Cài đặt và Khởi động trên Máy Local

1. Di chuyển vào thư mục dự án kiểm thử:
   ```bash
   cd legourmet-bistro-automation
   cp .env.example .env
   npm install
   npx playwright install chromium
   ```

2. Khởi động Giao diện Tester Runner Portal (cổng `4100`):
   ```bash
   npm run runner
   ```
   Sau đó mở trình duyệt tại `http://localhost:4100` để:
   - Kiểm tra kết nối tới `BASE_URL` (mặc định `http://localhost:3000`).
   - Chạy **Demo Chọn Lọc (7 kịch bản)** hoặc **Full 258 Ca (5 Phân hệ)** hoặc chạy tách riêng **Confirmed (193 ca)** / **Q&A Pending (65 ca)**.
   - Mở **Playwright HTML Report** (kèm Trace Viewer, screenshot, video khi Fail) hoặc **Allure Report**.

3. Chạy nhanh qua dòng lệnh (Terminal):
   ```bash
   npm run test:demo:core   # Chạy 7 kịch bản Demo chọn lọc (~45s)
   npm test                 # Chạy Full 258 test case theo 5 phân hệ
   npm run test:ui          # Mở Playwright UI Mode trực quan trên máy local
   npm run test:reg         # Chạy riêng Đăng ký (52 ca)
   npm run test:log         # Chạy riêng Đăng nhập (33 ca)
   npm run test:bkg         # Chạy riêng Đặt bàn 3 bước (117 ca)
   npm run test:cnf         # Chạy riêng Chống trùng lịch & Mutex (17 ca)
   npm run test:mgt         # Chạy riêng Tra cứu & Tự hủy (39 ca)
   npm run report           # Mở Playwright HTML Report
   npm run allure:generate && npm run allure:open
   ```

---

## 4. Kiến thức STLC & Thực hành Khóa luận

1. **Tách 65 ca Q&A khỏi Pass/Fail chính:** Theo quy trình STLC 5 giai đoạn, 65 ca gắn mã `QA-01..QA-23` (chưa chốt BA) và các *Known Issues* (`BUG-N03`, `QA-10`) được phân vào rổ đối chiếu riêng trong báo cáo để không làm sai lệch chỉ số *Exit Criteria (`>= 90%`)* của 193 ca *Confirmed*.
2. **Bảo vệ dữ liệu mẫu (`PRESERVE_DB_STATE=true`):** Các bước đọc, kiểm tra trùng lịch và validation gọi thẳng server thật; các bước tạo đơn/đăng ký thử nghiệm được chặn an toàn bằng `page.route` để giữ nguyên trạng dữ liệu mẫu.
3. **Đọc Trace khi Fail để lập Defect Report:** Mở **Playwright HTML Report** → chọn ca Fail → mở **Trace** để lấy ảnh chụp DOM từng bước, HTTP Status & JSON Payload trong tab **Network** và log trong tab **Console**.
4. **Đẩy lên Git Repository riêng:**
   Thư mục này đã được khởi tạo một `.git` repository độc lập để tách hoàn toàn với mã nguồn web:
   ```bash
   git remote add origin <URL_REPO_KIEM_THU_MOI>
   git branch -M main
   git push -u origin main
   ```
