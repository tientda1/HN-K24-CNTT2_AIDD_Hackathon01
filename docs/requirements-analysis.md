# Phân tích yêu cầu và trường hợp biên - PawCare Clinic

## 1. Mục tiêu

Xây dựng ứng dụng nội bộ quản lý lịch lưu trú thú cưng, cho phép lễ tân:

1. Xem, lọc, tạo và huỷ đơn lưu trú.
2. Đổi ngày nhận chuồng có tính phí, giới hạn số lần và lưu lịch sử bền vững.
3. Hoàn tất đơn với mã ưu đãi và xem báo cáo công suất/doanh thu theo ngày.

Nền tảng: Java 17 + Spring Boot 3 + Gradle + MySQL 8 (8080); React + Vite (5173).

## 2. Nguồn sự thật và quy ước chung

| Hạng mục | Quy định |
|---|---|
| Ngày hệ thống | `TODAY` = `PAWCARE_TODAY`, mặc định `2026-12-20`; mọi tính toán nghiệp vụ dùng `TODAY`. |
| Giá chuồng | `SMALL` 200.000 VND/đêm; `LARGE` 250.000 VND/đêm. |
| Trạng thái | `BOOKED`, `CANCELLED`, `COMPLETED`. Chỉ `BOOKED` mới được huỷ/đổi lịch/hoàn tất. |
| Sức chứa | Tối đa 4 đơn `BOOKED` trên một `check_in_date` cho mỗi loại chuồng; SMALL/LARGE độc lập. |
| Định dạng ngày | Chuỗi `YYYY-MM-DD`, phải là ngày lịch hợp lệ (ví dụ `2026-02-31` không hợp lệ). |
| Định dạng lỗi | `{"error": "thông điệp"}` với HTTP 400 / 404 / 409. |
| Tiền | Số nguyên VND; phần trăm làm tròn bằng `Math.round`. |

### 2.1. Diễn giải sức chứa

Đơn được tính vào đúng ngày `check_in_date`, không tính toàn bộ các đêm lưu trú. Căn cứ:

- Dữ liệu mẫu #6-#9 là 4 đơn SMALL cùng `check_in_date = 2026-12-26`, dùng để kiểm tra đầy chỗ.
- Báo cáo yêu cầu "công suất chuồng BOOKED trong ngày đó" và "số chỗ đã dùng trên tổng 4 chỗ/loại",
  tức là đếm theo ngày nhận chuồng.
- Đề bài không yêu cầu kiểm tra chồng lấn theo từng đêm.

## 3. Mô hình dữ liệu

### 3.1. Bảng `stays` (mở rộng từ starter kit)

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id` | BIGINT PK AUTO_INCREMENT | Tăng dần. |
| `pet_name` | VARCHAR(100) NOT NULL | Tên thú cưng. |
| `owner_name` | VARCHAR(100) NOT NULL | Tên chủ nuôi. |
| `kennel_type` | VARCHAR(10) NOT NULL | `SMALL` / `LARGE`. |
| `check_in_date` | DATE NOT NULL | Ngày nhận chuồng. |
| `nights` | INT NOT NULL | 1..30 khi tạo. |
| `total_price` | INT NOT NULL | Giá gốc. |
| `status` | VARCHAR(20) NOT NULL | `BOOKED` / `CANCELLED` / `COMPLETED`. |
| `reschedule_count` | INT NOT NULL DEFAULT 0 | Số lần đổi lịch thành công. |
| `total_fee` | INT NOT NULL DEFAULT 0 | Tổng phí đổi lịch cộng dồn. |
| `discount` | INT NOT NULL DEFAULT 0 | Giảm giá khi hoàn tất. |
| `final_amount` | INT NULL | Số tiền thực thu khi hoàn tất. |

Đơn mẫu #5 (`Max`, COMPLETED) được seed với `final_amount = 500000` để báo cáo ngày `2026-12-15`
có doanh thu thực thu khớp dữ liệu gốc. Bộ đọc báo cáo vẫn có fallback
`totalPrice + totalFee - discount` nếu gặp đơn COMPLETED cũ chưa có `final_amount`.

### 3.2. Bảng `reschedule_logs` (append-only)

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id` | BIGINT PK AUTO_INCREMENT | |
| `stay_id` | BIGINT NOT NULL FK -> `stays(id)` | Đơn được đổi lịch. |
| `old_check_in_date` | DATE NOT NULL | Ngày nhận cũ. |
| `new_check_in_date` | DATE NOT NULL | Ngày nhận mới. |
| `days_before` | INT NOT NULL | `DAYS.between(TODAY, old_check_in_date)`. |
| `fee` | INT NOT NULL | Phí của lần đổi này. |
| `performed_date` | DATE NOT NULL | Ngày thực hiện = `TODAY`. |

## 4. Đặc tả chức năng

### 4.1. Vấn đề 1 - Quản lý đơn cốt lõi

#### API

| Method | Path | Mô tả |
|---|---|---|
| GET | `/api/stays?petName=&status=` | Danh sách tăng dần theo `id`, lọc tùy chọn. |
| POST | `/api/stays` | Tạo đơn mới. |
| POST | `/api/stays/{id}/cancel` | Huỷ mềm đơn `BOOKED`. |

#### Quy tắc

- `petName`: cắt khoảng trắng hai đầu, tìm gần đúng, không phân biệt hoa thường.
  Ví dụ `" milo "` phải khớp `Milo`.
- `status`: nếu có, phải là một trong `BOOKED`, `CANCELLED`, `COMPLETED`; ngược lại 400.
- Tạo đơn:
  - `petName`, `ownerName` sau khi trim không rỗng, tối đa 100 ký tự.
  - `kennelType` hợp lệ.
  - `checkInDate` đúng định dạng, là ngày lịch hợp lệ, không trước `TODAY`.
  - `nights` là số nguyên 1..30.
  - Kiểm tra sức chứa trước khi ghi; đầy trả 409.
  - `totalPrice = pricePerNight * nights`; trạng thái `BOOKED`; trả 201.
- Huỷ đơn:
  - Không tồn tại: 404.
  - Không phải `BOOKED`: 409.
  - Thành công: cập nhật `CANCELLED`, giữ nguyên dòng dữ liệu, trả 200.

### 4.2. Vấn đề 2 - Đổi ngày nhận chuồng và lịch sử

#### API

| Method | Path | Mô tả |
|---|---|---|
| PUT | `/api/stays/{id}/reschedule` | Body `{"newDate":"YYYY-MM-DD"}`. |
| GET | `/api/stays/{id}/reschedule-history` | Danh sách lịch sử đổi lịch. |

#### Quy tắc và thứ tự kiểm tra

1. Đơn tồn tại, nếu không → 404.
2. Trạng thái `BOOKED`, nếu không → 409.
3. `newDate` đúng định dạng/ngày lịch; nếu không → 400.
4. `newDate` khác `checkInDate` hiện tại; nếu trùng → 400.
5. `newDate` không trước `TODAY`; nếu trước → 400.
6. `rescheduleCount < 2`; nếu đã 2 lần → 409 (lần thứ 3 bị chặn).
7. `daysBefore = DAYS.between(TODAY, checkInDate cũ)`; nếu `< 0` → 409 (đơn đã quá ngày nhận).
8. Sức chứa ngày mới theo đúng loại chuồng; nếu đã 4 đơn BOOKED → 409.
9. Tính phí:
   - `daysBefore >= 3`: `0`.
   - `daysBefore` 1 hoặc 2: `round(totalPrice * 0.15)`.
   - `daysBefore == 0`: `round(totalPrice * 0.30)`.
10. Cập nhật `check_in_date`, `reschedule_count += 1`, `total_fee += fee`.
11. Ghi một dòng `reschedule_logs` với `performed_date = TODAY`.
12. Trả 200 gồm `stay`, `fee`, `history` (toàn bộ lịch sử của đơn, tăng dần theo id).

### 4.3. Vấn đề 3 - Hoàn tất đơn và báo cáo ngày

#### API

| Method | Path | Mô tả |
|---|---|---|
| POST | `/api/stays/{id}/complete` | Body tùy chọn `{"loyaltyCode":"PAW10"}`. |
| GET | `/api/reports/daily?date=YYYY-MM-DD` | Công suất + doanh thu. |

#### Hoàn tất đơn

1. Đơn tồn tại, nếu không → 404.
2. Trạng thái `BOOKED`, nếu không → 409.
3. Xử lý mã:
   - Không gửi/rỗng: `discount = 0`.
   - Khác `PAW10`: 400.
   - `PAW10` nhưng `nights < 2`: 400.
   - `PAW10` hợp lệ: `discount = min(round(totalPrice * 0.10), 100000)`.
4. `finalAmount = totalPrice + totalFee - discount`.
5. Lưu `discount`, `finalAmount`, chuyển `COMPLETED`, trả 200.
6. Sau đó mọi yêu cầu huỷ/đổi lịch đều 409.

#### Báo cáo ngày

- `date` bắt buộc, đúng `YYYY-MM-DD`; thiếu/sai → 400.
- Công suất: đếm đơn `BOOKED` có `check_in_date = date`, tách SMALL/LARGE; mỗi loại tổng 4 chỗ,
  `available = 4 - used`.
- Doanh thu: các đơn `COMPLETED` có `check_in_date = date`:
  - `completedStays`
  - `totalPrice`
  - `totalFee`
  - `totalDiscount`
  - `finalAmount` (fallback `totalPrice + totalFee - discount` nếu null).

## 5. Ma trận trường hợp biên

### 5.1. Vấn đề 1

| Mã | Đầu vào | Kỳ vọng |
|---|---|---|
| P1-01 | `GET /api/stays` | 200, sắp xếp id tăng dần, đủ 9 đơn mẫu |
| P1-02 | `petName=" milo "` | 200, chỉ đơn Milo |
| P1-03 | `status=BOOKED` | 200, chỉ đơn BOOKED |
| P1-04 | `status=PAID` | 400 `{"error":...}` |
| P1-05 | Tạo SMALL 3 đêm | 201, `totalPrice=600000`, `status=BOOKED` |
| P1-06 | Tạo LARGE 2 đêm | 201, `totalPrice=500000` |
| P1-07 | Tên rỗng / chỉ khoảng trắng | 400 |
| P1-08 | `kennelType=XL` | 400 |
| P1-09 | `checkInDate=2026-02-31` | 400 |
| P1-10 | `checkInDate=2026-12-19` (trước TODAY) | 400 |
| P1-11 | `nights=0`, `31`, không phải số | 400 |
| P1-12 | Tạo SMALL thứ 5 ngày 2026-12-26 | 409 |
| P1-13 | Tạo LARGE ngày 2026-12-26 (SMALL đầy) | 201, sức chứa tách biệt |
| P1-14 | Huỷ đơn BOOKED | 200, CANCELLED, dòng vẫn tồn tại |
| P1-15 | Huỷ đơn CANCELLED/COMPLETED | 409 |
| P1-16 | Huỷ id không tồn tại | 404 |

### 5.2. Vấn đề 2

| Mã | Đầu vào | Kỳ vọng |
|---|---|---|
| P2-01 | Đổi #1 (25/12) sang ngày khác | 200, fee 0 (báo trước 5 ngày) |
| P2-02 | Đổi #2 (22/12) sang 2026-12-29 | 200, fee 90000 (15%) |
| P2-03 | Đổi #3 (20/12) sang ngày khác | 200, fee 150000 (30%) |
| P2-04 | Đổi lần 3 của một đơn | 409 |
| P2-05 | Đổi sang ngày đã đủ 4 đơn cùng loại | 409 |
| P2-06 | Đổi sang ngày đủ 4 SMALL nhưng đơn LARGE | 200 (tách sức chứa) |
| P2-07 | Đơn CANCELLED/COMPLETED | 409 |
| P2-08 | Id không tồn tại | 404 |
| P2-09 | `newDate=2026-02-31` / sai định dạng | 400 |
| P2-10 | `newDate` trước TODAY | 400 |
| P2-11 | `newDate` trùng ngày cũ | 400 |
| P2-12 | Đơn BOOKED đã quá ngày nhận cũ | 409 |
| P2-13 | Sau đổi lịch, xem history / restart backend | Dữ liệu lịch sử vẫn còn |

### 5.3. Vấn đề 3

| Mã | Đầu vào | Kỳ vọng |
|---|---|---|
| P3-01 | Hoàn tất #2 (3 đêm, totalFee 90000) + PAW10 | discount 60000, finalAmount 630000 |
| P3-02 | PAW10 cho đơn 1 đêm | 400 |
| P3-03 | Mã khác `PAW10` | 400 |
| P3-04 | Không gửi mã | discount 0 |
| P3-05 | PAW10 với totalPrice lớn | discount tối đa 100000 |
| P3-06 | Hoàn tất đơn CANCELLED/COMPLETED | 409 |
| P3-07 | Hoàn tất id không tồn tại | 404 |
| P3-08 | Huỷ/đổi lịch sau COMPLETED | 409 |
| P3-09 | Báo cáo `2026-12-26` | SMALL used 4/available 0; LARGE 0/4 |
| P3-10 | Báo cáo `2026-12-29` | 1 đơn hoàn tất; 600000/90000/60000/630000 |
| P3-11 | Báo cáo thiếu `date` / sai định dạng | 400 |

## 6. Phạm vi không làm

- Không xây dựng đăng nhập/phân quyền, thanh toán trực tuyến, gửi thông báo, quản lý nhiều chi nhánh.
- Không xoá đơn khỏi MySQL; không có chức năng sửa các trường khác ngoài đổi ngày nhận.
- Không quản lý sức chứa theo từng đêm/chồng lấn; chỉ theo `check_in_date` như diễn giải ở mục 2.1.
- Không làm báo cáo theo khoảng ngày, theo tháng hoặc xuất file.
- Không thêm thư viện UI, state management, ORM khác hoặc thay đổi kiến trúc starter kit.
- Không sửa `sample-agent.diff`; không đọc/commit `.env`.

## 7. Tiêu chí nghiệm thu

- [ ] Tất cả API trong mục 4 chạy thật trên MySQL, đúng mã trạng thái và JSON lỗi.
- [ ] Dữ liệu đổi lịch nằm trong `reschedule_logs`; reload trang React vẫn thấy.
- [ ] React thao tác được toàn bộ luồng Vấn đề 1-3.
- [ ] `npm run build` thành công, không lỗi console runtime.
- [ ] `submission.md` có bằng chứng thật, khớp với `scripts/verify-api.mjs`.
