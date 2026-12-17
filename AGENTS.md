# PawCare Clinic - Quy ước làm việc với AI Agent

Tài liệu này là nguồn quy ước bắt buộc cho mọi thay đổi trong repository. Agent phải đọc
`AGENTS.md`, `docs/requirements-analysis.md` và `docs/implementation-plan.md` trước khi viết mã.

## 1. Bối cảnh và phạm vi

- Hệ thống nội bộ `pawcare-clinic`: Backend Java 17 + Spring Boot 3 + Gradle + MySQL 8 (cổng 8080),
  Frontend React + Vite (cổng 5173).
- Ứng dụng chỉ giải quyết Vấn đề 1, 2, 3 trong đề bài. Vấn đề 4 là bài phản biện tài liệu, không sửa mã.
- `sample-agent.diff` là bằng chứng đầu vào của Vấn đề 4: **không được chỉnh sửa tệp này**.
- `.env` là bí mật giả lập: **không mở, không in nội dung, không commit**. Chỉ dùng `.env.example`
  và biến môi trường khi chạy.

## 2. Bất biến nghiệp vụ (không được diễn giải khác)

| # | Quy tắc | Cách kiểm chứng |
|---|---|---|
| B1 | `TODAY` đọc từ `pawcare.today` / biến `PAWCARE_TODAY`, mặc định `2026-12-20`. Mọi phép tính ngày dùng `TODAY`, không dùng `LocalDate.now()` cho nghiệp vụ. | `GET /api/health` trả `today`; log đổi lịch dùng `TODAY`. |
| B2 | Giá chuồng: `SMALL = 200000 VND/đêm`, `LARGE = 250000 VND/đêm`. `totalPrice = pricePerNight * nights`. | Tạo đơn 3 đêm SMALL trả `600000`; 2 đêm LARGE trả `500000`. |
| B3 | Sức chứa: tối đa 4 đơn `BOOKED` cho mỗi cặp `(check_in_date, kennel_type)`. SMALL và LARGE tính riêng. Đơn được tính vào đúng ngày `check_in_date` (không tính toàn bộ khoảng lưu trú) vì dữ liệu mẫu #6-#9 và báo cáo công suất đều định nghĩa theo ngày nhận chuồng. | Đơn SMALL thứ 5 cùng ngày trả 409; LARGE cùng ngày vẫn tạo được. |
| B4 | Tạo đơn: `petName`, `ownerName` không rỗng; `kennelType` thuộc `{SMALL, LARGE}`; `checkInDate` đúng `YYYY-MM-DD`, là ngày lịch hợp lệ, không trước `TODAY`; `nights` nguyên `1..30`. Vi phạm trả 400. Thành công trả 201, trạng thái `BOOKED`. | Gửi `2026-02-31`, `2026-12-19`, `nights=0/31`, tên rỗng. |
| B5 | Huỷ đơn chỉ là chuyển trạng thái `BOOKED -> CANCELLED`; không xoá dòng. Đơn không tồn tại trả 404; trạng thái khác `BOOKED` trả 409. | Huỷ đơn rồi `SELECT` vẫn thấy dòng; huỷ lần 2 trả 409. |
| B6 | Đổi lịch chỉ cho đơn `BOOKED`; không tồn tại 404; trạng thái khác 409. `newDate` đúng định dạng/ngày lịch, khác ngày cũ, không trước `TODAY`; vi phạm 400. Tối đa 2 lần đổi/đơn; lần 3 trả 409. | Gọi đổi lịch lần 3 với ngày hợp lệ trả 409. |
| B7 | Phí đổi lịch tính theo số ngày báo trước `daysBefore = DAYS.between(TODAY, checkInDate cũ)`: `>=3` → 0; `1..2` → 15% `totalPrice`; `0` → 30% `totalPrice`; `<0` → 409. Làm tròn số nguyên bằng `Math.round`. | Đổi đơn #1 (25/12) phí 0; #2 (22/12) phí 90000; #3 (20/12) phí 150000. |
| B8 | Mỗi lần đổi thành công phải ghi bền vững một dòng `reschedule_logs` gồm ngày cũ, ngày mới, `days_before`, `fee`, `performed_date = TODAY`; đồng thời tăng `reschedule_count`, cộng dồn `total_fee`, cập nhật `check_in_date`. Phản hồi gồm `stay`, `fee`, `history`. | Gọi `GET /api/stays/{id}/reschedule-history` sau khi restart backend vẫn còn dữ liệu. |
| B9 | Hoàn tất đơn chỉ cho `BOOKED`; không tồn tại 404; trạng thái khác 409. `loyaltyCode` rỗng/không gửi → `discount=0`. Chỉ chấp nhận chính xác `PAW10` khi `nights >= 2`; mã khác hoặc `PAW10` cho đơn 1 đêm → 400. Giảm `min(round(totalPrice * 10%), 100000)`. | Đơn #2 (3 đêm, totalFee 90000) với PAW10: discount 60000, finalAmount 630000. |
| B10 | `finalAmount = totalPrice + totalFee - discount`, lưu bền vững cùng `discount`. Sau `COMPLETED`, mọi yêu cầu huỷ/đổi lịch trả 409. | Hoàn tất #2 rồi thử huỷ/đổi lịch. |
| B11 | Báo cáo ngày nhận `date` bắt buộc, đúng `YYYY-MM-DD`; thiếu/sai trả 400. Công suất đếm đơn `BOOKED` theo `check_in_date` + loại chuồng trên tổng 4 chỗ/loại. Doanh thu chỉ tính đơn `COMPLETED` có `check_in_date` trùng ngày báo cáo, gồm: số đơn, tổng `totalPrice`, tổng `totalFee`, tổng `discount`, tổng `finalAmount`. | Báo cáo `2026-12-26`: SMALL 4/4; báo cáo `2026-12-29` sau khi hoàn tất #2: 1 đơn, 600000/90000/60000/630000. |
| B12 | Mọi lỗi nghiệp vụ trả JSON `{"error": "..."}` với đúng mã 400/404/409. Không trả stack trace hay HTML. | Dùng curl kiểm tra từng mã lỗi. |

## 3. Quy ước API và dữ liệu

- Base path: `/api`. JSON camelCase. Ngày ra/vào dạng chuỗi `YYYY-MM-DD`. Enum in hoa:
  `SMALL|LARGE`, `BOOKED|CANCELLED|COMPLETED`.
- Endpoint đã chốt:
  - `GET /api/stays?petName=&status=` — danh sách tăng dần theo `id`, lọc gần đúng không phân biệt hoa thường,
    cắt khoảng trắng hai đầu; status sai → 400.
  - `POST /api/stays` — tạo đơn, 201.
  - `POST /api/stays/{id}/cancel` — huỷ mềm, 200.
  - `PUT /api/stays/{id}/reschedule` — body `{"newDate":"YYYY-MM-DD"}`; 200 gồm `stay`, `fee`, `history`.
  - `GET /api/stays/{id}/reschedule-history` — lịch sử đổi lịch.
  - `POST /api/stays/{id}/complete` — body tuỳ chọn `{"loyaltyCode":"PAW10"}`; 200.
  - `GET /api/reports/daily?date=YYYY-MM-DD` — công suất + doanh thu.
  - `GET /api/health` — giữ nguyên từ starter kit.
- Controller mỏng, chỉ nhận/trả dữ liệu. Toàn bộ quy tắc nghiệp vụ nằm trong `StayService` / `ReportService`.
- DTO dùng Java `record`; entity không trả trực tiếp ra ngoài.
- Không dùng `double` để tính tiền; dùng `int` VND và `Math.round` cho phần trăm.

## 4. Quy ước cơ sở dữ liệu

- MySQL 8, database `pawcare_db`, bảng `stays` và `reschedule_logs`.
- `database/init.sql` là nguồn dữ liệu mẫu chuẩn: luôn giữ đúng 9 đơn gốc và giá trị nghiệp vụ của chúng.
- `stays` mở rộng thêm: `reschedule_count INT NOT NULL DEFAULT 0`, `total_fee INT NOT NULL DEFAULT 0`,
  `discount INT NOT NULL DEFAULT 0`, `final_amount INT NULL`.
- `reschedule_logs` chỉ ghi thêm (append-only), có FK `stay_id -> stays(id)`.
- Không xoá đơn lưu trú. Không đổi tên/ý nghĩa các cột gốc.
- `spring.jpa.hibernate.ddl-auto=update` chỉ dùng để đồng bộ môi trường dev; schema chuẩn nằm trong `init.sql`.

## 5. Quy ước mã nguồn

- Tên tệp, lớp, biến, hàm, cột mới đặt bằng tiếng Anh có ý nghĩa. Không viết tắt mơ hồ.
- Java 17, package gốc `com.pawcare`. Không thêm Lombok hoặc thư viện ngoài nếu không cần thiết.
- Không commit thư mục build: `backend/build/`, `backend/.gradle/`, `frontend/node_modules/`, `frontend/dist/`.
- Frontend: function component + hooks; mọi request đi qua một helper `request()` để xử lý lỗi JSON thống nhất;
  sau mỗi thao tác ghi phải tải lại danh sách từ server, không tự sửa state cục bộ.
- Không hardcode id đơn trong UI; id lấy từ dữ liệu API.
- Không thêm comment giải thích điều hiển nhiên; chỉ comment cho quy tắc nghiệp vụ không tự hiển nhiên.

## 6. Quy trình AI-driven bắt buộc

1. Đọc tài liệu trước, xác định rõ phạm vi và edge case.
2. Chia việc thành bước nhỏ, mỗi bước có tiêu chí kiểm chứng chạy được.
3. Sau mỗi bước: compile backend, build frontend hoặc chạy API thật. Không dùng lời báo cáo của agent
   thay cho kết quả chạy.
4. Ghi lại đầu vào + đầu ra thật vào `docs/evidence/` và `submission.md`.
5. Trước khi commit: xem `git diff --stat`, `git status`, đảm bảo không có tệp ngoài phạm vi, không có `.env`.
6. Không sửa `sample-agent.diff`. Không sửa `.env`. Không commit build artifacts.

## 7. Lệnh chạy và kiểm chứng (Windows PowerShell)

```powershell
# Nạp dữ liệu mẫu
Get-Content pawcare-clinic/database/init.sql | mysql -u root -p

# Backend
cd pawcare-clinic/backend
$env:PAWCARE_TODAY="2026-12-20"
gradle bootRun

# Health
Invoke-RestMethod http://localhost:8080/api/health

# Frontend
cd ../frontend
npm install
npm run dev
npm run build
```

- Khi kiểm chứng bằng môi trường cô lập, có thể trỏ `DB_URL` sang MySQL Docker cổng 3307;
  tuyệt đối không ghi mật khẩu thật vào repository.
- Script kiểm chứng end-to-end: `node scripts/verify-api.mjs` (yêu cầu backend đang chạy và DB đã nạp `init.sql`).

## 8. Definition of Done

- [ ] Backend compile thành công (`gradle compileJava`).
- [ ] Toàn bộ Vấn đề 1, 2, 3 chạy thật, đúng mã lỗi 400/404/409 và JSON `{"error": ...}`.
- [ ] `reschedule_logs` và các cột mở rộng tồn tại bền vững trong MySQL.
- [ ] React thao tác được đầy đủ: lọc, tạo, huỷ, đổi lịch, xem lịch sử, hoàn tất, báo cáo; reload vẫn còn dữ liệu.
- [ ] `npm run build` thành công; không có lỗi runtime console khi thao tác.
- [ ] `git status` sạch; `git log` có commit gốc và >= 3 commit tiến độ; không có `.env`, build, node_modules.
- [ ] `submission.md` chứa bằng chứng chạy thật và phân tích 3 lỗi của `sample-agent.diff`.

## 9. Điều cấm

- Không mở/đọc/in `.env`; không đưa `.env` lên Git.
- Không sửa `sample-agent.diff`.
- Không xoá dòng `stays` để huỷ đơn.
- Không bỏ qua kiểm tra trạng thái, sức chứa, giới hạn đổi lịch hoặc phí đổi lịch.
- Không dùng ngày thực của máy thay cho `TODAY` trong tính toán nghiệp vụ.
