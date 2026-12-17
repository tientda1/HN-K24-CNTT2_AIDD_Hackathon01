# Kế hoạch triển khai - PawCare Clinic

## 1. Nguyên tắc

- Chia việc theo lát cắt nghiệp vụ, mỗi lát cắt kết thúc bằng kiểm chứng chạy thật.
- Không chuyển bước nếu bước hiện tại chưa compile/chạy được.
- Mỗi bước có commit riêng, thông điệp rõ ràng; không gộp build artifact hoặc tệp ngoài phạm vi.
- Tài liệu và bằng chứng được cập nhật cùng lúc với mã, không viết lại sau khi quên.

## 2. Các mốc công việc

### Mốc 0 - Khởi tạo và kiểm soát ngữ cảnh

**Việc làm**

- Khởi tạo Git, commit gốc nguyên trạng starter kit.
- Viết `AGENTS.md`, `docs/requirements-analysis.md`, `docs/implementation-plan.md`.

**Kiểm chứng**

- `git log --oneline` có commit gốc trước mọi thay đổi.
- `git status` không có `.env`, `backend/build/`, `backend/.gradle/`, `frontend/node_modules/`.

**Commit dự kiến:** `docs: add agent conventions, requirements and delivery plan`

### Mốc 1 - Vấn đề 1: schema, entity, danh sách, tạo, huỷ

**Việc làm**

- Mở rộng `database/init.sql`: cột `reschedule_count`, `total_fee`, `discount`, `final_amount`; bảng
  `reschedule_logs`; index cho truy vấn sức chứa.
- Tạo `Stay`, `KennelType`, `StayStatus`, repository, DTO, `ApiException`, `GlobalExceptionHandler`.
- `StayService`: lọc danh sách, validate tạo đơn, tính `totalPrice`, kiểm tra sức chứa, huỷ mềm.
- `StayController`: GET/POST/cancel.

**Kiểm chứng**

- `gradle compileJava`.
- Nạp `init.sql` vào MySQL; `GET /api/stays` trả 9 đơn tăng dần.
- `petName=" milo "` trả Milo; `status=PAID` trả 400.
- Tạo đơn đúng giá; ngày sai/trước TODAY/nights sai trả 400; SMALL thứ 5 ngày 26/12 trả 409.
- Huỷ đơn BOOKED trả 200 và dòng vẫn còn; huỷ lại trả 409; id sai trả 404.

**Commit dự kiến:** `feat(backend): implement core stay management APIs`

### Mốc 2 - Vấn đề 2: đổi lịch và lịch sử bền vững

**Việc làm**

- Thêm `RescheduleLog`, repository, DTO response.
- `StayService.rescheduleStay`: kiểm tra trạng thái/ngày/giới hạn/sức chứa, tính phí 0/15/30,
  cập nhật đơn, ghi log, trả `stay + fee + history`.
- Endpoint `PUT /api/stays/{id}/reschedule` và `GET /api/stays/{id}/reschedule-history`.

**Kiểm chứng**

- Đổi #1 phí 0; #2 phí 90000; #3 phí 150000.
- Đổi lần 3 trả 409; ngày đầy 4 SMALL trả 409; LARGE cùng ngày vẫn đổi được.
- Ngày sai/trước TODAY/trùng ngày cũ trả 400; trạng thái sai 409; id sai 404.
- `SELECT * FROM reschedule_logs` có đủ dòng; restart backend rồi xem history vẫn còn.

**Commit dự kiến:** `feat(backend): add paid rescheduling with persistent history`

### Mốc 3 - Vấn đề 3: hoàn tất đơn và báo cáo ngày

**Việc làm**

- `StayService.completeStay`: kiểm tra trạng thái, xử lý PAW10/không mã, lưu discount/finalAmount.
- `ReportService` + `ReportController`: công suất SMALL/LARGE, doanh thu 5 chỉ số.
- Chặn huỷ/đổi lịch sau COMPLETED (đã có kiểm tra trạng thái từ mốc 1-2, bổ sung test).

**Kiểm chứng**

- Hoàn tất #2 với PAW10: discount 60000, finalAmount 630000.
- Mã sai và PAW10 cho đơn 1 đêm trả 400; không mã discount 0; PAW10 trần 100000.
- Hoàn tất đơn COMPLETED/CANCELLED trả 409; id sai 404; sau COMPLETED huỷ/đổi lịch trả 409.
- Báo cáo 26/12: SMALL 4/4, LARGE 0/4. Báo cáo 29/12: 1 đơn, 600000/90000/60000/630000.
- Báo cáo thiếu/sai ngày trả 400.

**Commit dự kiến:** `feat(backend): add checkout, loyalty discount and daily reports`

### Mốc 4 - Frontend React ghép nối toàn diện

**Việc làm**

- Viết lại `App.jsx`: tải health + danh sách + báo cáo khi mount.
- Lọc danh sách, tạo đơn, huỷ, đổi ngày, nhập PAW10 hoàn tất, modal lịch sử, báo cáo ngày.
- Hiển thị lỗi từ `{"error": ...}`; sau mỗi thao tác ghi tải lại từ server.
- Bổ sung CSS cho bảng rộng, badge trạng thái, modal, thanh công suất.

**Kiểm chứng**

- `npm install`, `npm run build` thành công.
- Trình duyệt: thực hiện đủ luồng; reload trang dữ liệu vẫn còn; console không có lỗi runtime.

**Commit dự kiến:** `feat(frontend): wire React UI to stay, reschedule and report APIs`

### Mốc 5 - Kiểm chứng end-to-end và bằng chứng

**Việc làm**

- Viết `scripts/verify-api.mjs`: chạy tuần tự các ca thành công/lỗi biên, in request + HTTP status + JSON,
  assert kết quả và exit code khác 0 nếu sai.
- Chạy trên MySQL sạch, lưu log vào `docs/evidence/api-run.txt`.
- Chụp màn hình UI và lưu `docs/evidence/*.png` (nếu môi trường cho phép).
- Ghi kết quả `SELECT` cho `stays` và `reschedule_logs`.

**Kiểm chứng**

- Script in `ALL CHECKS PASSED`.
- Log khớp dữ liệu MySQL thực tế.

**Commit dự kiến:** `test: add end-to-end API verification evidence`

### Mốc 6 - Phản biện, submission và rà soát cuối

**Việc làm**

- Điền `submission.md`: quy trình AI, bằng chứng P1-P3, 3 lỗi `sample-agent.diff`, git log/build.
- Chạy lại `gradle compileJava`, `npm run build`, `git status`, `git diff --stat`.
- Kiểm tra không có `.env`, build, node_modules trong Git.

**Commit dự kiến:** `docs: complete hackathon submission report`

## 3. Rủi ro và cách xử lý

| Rủi ro | Cách xử lý |
|---|---|
| MySQL local có mật khẩu không biết | Dùng MySQL 8 Docker cổng 3307 cho kiểm chứng; không đọc `.env`; cấu hình qua biến môi trường. |
| Cổng 8080 bị chiếm | Tạm dừng tiến trình/container đang chiếm, chạy backend, sau đó khôi phục. |
| Sai lệch múi giờ/ngày | Không dùng `LocalDate.now()`; mọi nghiệp vụ dùng `ClinicClock` đọc `PAWCARE_TODAY`. |
| Hibernate tự đổi schema | `init.sql` là nguồn chuẩn; `ddl-auto=update` chỉ đồng bộ cột ở dev. |
| Quên kiểm tra sức chứa khi đổi lịch | Tập trung vào `ensureCapacity(date, kennelType)` dùng chung cho tạo/đổi. |
| Bằng chứng không khớp mã | Sinh log bằng script chạy thật, không chỉnh sửa tay nội dung JSON. |
| Vô tình commit `.env`/build | `.gitignore` chặn; kiểm tra `git status --short` và `git ls-files` trước mỗi commit. |

## 4. Truy vết tiêu chí chấm điểm

| Hạng mục | Bằng chứng tương ứng |
|---|---|
| A1 - Vấn đề 1 | `docs/evidence/api-run.txt` mục P1; UI danh sách/lọc/tạo/huỷ |
| A2 - Vấn đề 2 | Mục P2; bảng `reschedule_logs`; modal lịch sử trên UI |
| A3 - Vấn đề 3 | Mục P3; báo cáo trên UI; `final_amount` trong MySQL |
| A4 - Ghép nối & build | `npm run build`, ảnh UI, console sạch |
| B - Phản biện diff | Mục 5 `submission.md` |
| C - Quy trình & Git | `AGENTS.md`, `docs/*`, `git log --oneline`, `git status` |
