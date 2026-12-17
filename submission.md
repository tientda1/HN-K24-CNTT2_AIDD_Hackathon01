# PHIẾU NỘP BÀI – HACKATHON 01 (150 PHÚT)

- **Mã đề:** 01
- **Họ và tên:** (cập nhật)
- **Lớp:** (cập nhật – dùng để đặt tên repository GitHub)
- **Link repository GitHub:** (cập nhật sau khi tạo repository)
- **Hệ điều hành:** Windows 11
- **Phiên bản Java, Gradle, Node:** Java 17 toolchain (Gradle auto-provisioned Eclipse Temurin 17; JDK hệ thống 21.0.13 LTS), Gradle 8.14.3, Node 26.8.1, MySQL 8.0 (Docker cho kiểm chứng)

---

## 1. Tóm tắt quy trình AI-Driven & Tài liệu trong repository

```text
AGENTS.md                          Quy ước bắt buộc cho AI agent: bất biến nghiệp vụ,
                                   quy ước API/DB/mã nguồn, quy trình kiểm chứng, điều cấm.
docs/requirements-analysis.md      Đặc tả yêu cầu, API contract, mô hình dữ liệu,
                                   ma trận edge case Vấn đề 1-3, phạm vi không làm.
docs/implementation-plan.md        Kế hoạch chia mốc, tiêu chí kiểm chứng từng mốc,
                                   rủi ro và truy vết tiêu chí chấm điểm.
docs/evidence/                     Log chạy thật, kết quả MySQL, ảnh UI, log console,
                                   log build/compile, git review.
scripts/verify-api.mjs             Script kiểm chứng end-to-end 80 ca, in request +
                                   HTTP status + JSON response, exit code khác 0 nếu sai.
README.md                          Hướng dẫn chạy nhanh và cấu trúc repository.
```

Quy trình đã thực hiện:

1. Đọc đề, viết `AGENTS.md` + phân tích yêu cầu/edge case + kế hoạch trước khi viết mã.
2. Chia mốc: schema/core API → đổi lịch + lịch sử → hoàn tất + báo cáo → React → kiểm chứng → submission.
3. Sau mỗi mốc chạy compile/build/API thật; không dùng lời báo cáo của agent thay cho kết quả chạy.
4. Kiểm chứng bằng script gọi API thật, `SELECT` MySQL thật, thao tác React thật và đọc console trình duyệt.
5. Trước khi commit: xem `git diff --stat`, `git status`; `.env` bị ignore; không commit build/node_modules.
6. Không sửa `sample-agent.diff`; không mở/đọc `.env`.

---

## 2. Bằng chứng chạy thật – Vấn đề 1 (Danh sách, Lọc, Tạo đơn, Huỷ đơn)

Nguồn đầy đủ: `docs/evidence/api-run.txt` (80 kiểm tra, kết thúc `ALL CHECKS PASSED`).
DB được nạp lại `database/init.sql` trước khi chạy. Dưới đây là trích dẫn nguyên văn các ca chính.

```text
[P1-01] GET /api/stays
STATUS 200
-> 9 đơn mẫu, id 1..9 tăng dần (JSON đầy đủ trong docs/evidence/api-run.txt)

[P1-02] GET /api/stays?petName=%20milo%20
STATUS 200
[{"id":1,"petName":"Milo","ownerName":"Nguyen Minh Anh","kennelType":"SMALL","checkInDate":"2026-12-25","nights":2,"totalPrice":400000,"status":"BOOKED","rescheduleCount":0,"totalFee":0,"discount":0,"finalAmount":null}]

[P1-04] GET /api/stays?status=BOOKED
STATUS 200
-> 7 đơn, tất cả status BOOKED

[P1-07] GET /api/stays?status=PAID
STATUS 400
{"error":"status must be one of BOOKED, CANCELLED, COMPLETED"}

[P1-11] POST /api/stays {"petName":"Pet","ownerName":"Owner","kennelType":"SMALL","checkInDate":"2026-02-31","nights":2}
STATUS 400
{"error":"checkInDate must be a valid date in YYYY-MM-DD format"}

[P1-13] POST /api/stays {"checkInDate":"2026-12-19", ...}
STATUS 400
{"error":"checkInDate must not be before 2026-12-20"}

[P1-14] POST /api/stays {..., "nights":0}
STATUS 400
{"error":"nights must be an integer between 1 and 30"}

[P1-15] POST /api/stays {..., "nights":31}
STATUS 400
{"error":"nights must be an integer between 1 and 30"}

[P1-16] POST /api/stays {..., "nights":"abc"}
STATUS 400
{"error":"Request body is missing or malformed"}

[P1-16b] POST /api/stays {..., "nights":2.5}
STATUS 400
{"error":"Request body is missing or malformed"}

[P1-17] POST /api/stays {"petName":"Luna","ownerName":"Nguyen Van A","kennelType":"SMALL","checkInDate":"2026-12-24","nights":3}
STATUS 201
{"id":10,"petName":"Luna","ownerName":"Nguyen Van A","kennelType":"SMALL","checkInDate":"2026-12-24","nights":3,"totalPrice":600000,"status":"BOOKED","rescheduleCount":0,"totalFee":0,"discount":0,"finalAmount":null}

[P1-18] POST /api/stays {"petName":"Rocky","ownerName":"Tran Van B","kennelType":"LARGE","checkInDate":"2026-12-24","nights":2}
STATUS 201
{"id":11,"petName":"Rocky","ownerName":"Tran Van B","kennelType":"LARGE","checkInDate":"2026-12-24","nights":2,"totalPrice":500000,"status":"BOOKED","rescheduleCount":0,"totalFee":0,"discount":0,"finalAmount":null}

[P1-19] POST /api/stays {"petName":"FifthSmall","ownerName":"Owner","kennelType":"SMALL","checkInDate":"2026-12-26","nights":1}
STATUS 409
{"error":"Kennel type SMALL is fully booked on 2026-12-26 (max 4 BOOKED stays per type per day)"}

[P1-20] POST /api/stays {"petName":"LargeOn26","ownerName":"Owner","kennelType":"LARGE","checkInDate":"2026-12-26","nights":1}
STATUS 201
{"id":12,"petName":"LargeOn26","ownerName":"Owner","kennelType":"LARGE","checkInDate":"2026-12-26","nights":1,"totalPrice":250000,"status":"BOOKED","rescheduleCount":0,"totalFee":0,"discount":0,"finalAmount":null}

[P1-21-1..4] POST /api/stays 4 đơn SMALL ngày 2026-12-23
STATUS 201 (cả 4 đơn, mỗi đơn totalPrice 200000)
[P1-22] POST thêm SMALL thứ 5 cùng ngày
STATUS 409
{"error":"Kennel type SMALL is fully booked on 2026-12-23 (max 4 BOOKED stays per type per day)"}

[P1-23] POST /api/stays/4/cancel
STATUS 409
{"error":"Only BOOKED stays can be cancelled"}

[P1-24] POST /api/stays/5/cancel
STATUS 409
{"error":"Only BOOKED stays can be cancelled"}

[P1-25] POST /api/stays/99999/cancel
STATUS 404
{"error":"Stay not found"}

[P1-26] POST /api/stays/10/cancel
STATUS 200
{"id":10,"petName":"Luna","ownerName":"Nguyen Van A","kennelType":"SMALL","checkInDate":"2026-12-24","nights":3,"totalPrice":600000,"status":"CANCELLED","rescheduleCount":0,"totalFee":0,"discount":0,"finalAmount":null}

[P1-27] POST /api/stays/10/cancel (lần 2)
STATUS 409
{"error":"Only BOOKED stays can be cancelled"}

[P1-28] GET /api/stays?status=CANCELLED
STATUS 200
-> có cả id 4 (Kiki) và id 10 (Luna) với status CANCELLED
   => huỷ mềm, dòng dữ liệu vẫn tồn tại trong MySQL
```

Ảnh UI tương ứng: `docs/evidence/ui-overview.png` (9 đơn mẫu), `docs/evidence/ui-after-reload.png`
(danh sách sau thao tác, reload vẫn còn dữ liệu). Kịch bản thao tác UI thật: `docs/evidence/ui-flow.txt`.

---

## 3. Bằng chứng chạy thật – Vấn đề 2 (Đổi ngày nhận chuồng & Lịch sử)

Nguồn đầy đủ: `docs/evidence/api-run.txt`. Dữ liệu lịch sử lấy trực tiếp từ MySQL:
`docs/evidence/mysql-state.txt`.

```text
[P2-01] PUT /api/stays/9/reschedule {"newDate":"2026-02-31"}
STATUS 400
{"error":"newDate must be a valid date in YYYY-MM-DD format"}

[P2-02] PUT /api/stays/9/reschedule {"newDate":"20-12-2026"}
STATUS 400
{"error":"newDate must be a valid date in YYYY-MM-DD format"}

[P2-03] PUT /api/stays/9/reschedule {"newDate":"2026-12-19"}
STATUS 400
{"error":"newDate must not be before 2026-12-20"}

[P2-04] PUT /api/stays/9/reschedule {"newDate":"2026-12-26"}  (trùng ngày cũ)
STATUS 400
{"error":"newDate must be different from the current check-in date"}

[P2-05] PUT /api/stays/4/reschedule  (đơn CANCELLED)
STATUS 409
{"error":"Only BOOKED stays can be rescheduled"}

[P2-06] PUT /api/stays/5/reschedule  (đơn COMPLETED)
STATUS 409
{"error":"Only BOOKED stays can be rescheduled"}

[P2-07] PUT /api/stays/99999/reschedule
STATUS 404
{"error":"Stay not found"}

[P2-08] PUT /api/stays/2/reschedule {"newDate":"2026-12-23"}  (ngày đã đủ 4 SMALL)
STATUS 409
{"error":"Kennel type SMALL is fully booked on 2026-12-23 (max 4 BOOKED stays per type per day)"}

[P2-09] PUT /api/stays/2/reschedule {"newDate":"2026-12-29"}
STATUS 200
{"stay":{"id":2,"petName":"Bong","ownerName":"Tran Quoc Bao","kennelType":"SMALL","checkInDate":"2026-12-29","nights":3,"totalPrice":600000,"status":"BOOKED","rescheduleCount":1,"totalFee":90000,"discount":0,"finalAmount":null},"fee":90000,"history":[{"id":1,"oldCheckInDate":"2026-12-22","newCheckInDate":"2026-12-29","daysBefore":2,"fee":90000,"performedDate":"2026-12-20"}]}
   => báo trước 2 ngày: phí 15% * 600000 = 90000

[P2-10] PUT /api/stays/3/reschedule {"newDate":"2026-12-23"}
STATUS 200
{"stay":{"id":3,"petName":"Lucky","ownerName":"Le Thu Ha","kennelType":"LARGE","checkInDate":"2026-12-23","nights":2,"totalPrice":500000,"status":"BOOKED","rescheduleCount":1,"totalFee":150000,"discount":0,"finalAmount":null},"fee":150000,"history":[{"id":2,"oldCheckInDate":"2026-12-20","newCheckInDate":"2026-12-23","daysBefore":0,"fee":150000,"performedDate":"2026-12-20"}]}
   => đổi trong ngày nhận chuồng: phí 30% * 500000 = 150000
   => ngày 2026-12-23 đã đủ 4 SMALL nhưng đơn LARGE vẫn đổi được (sức chứa tách biệt)

[P2-11] PUT /api/stays/9/reschedule {"newDate":"2026-12-23"}  (SMALL, ngày đầy)
STATUS 409
{"error":"Kennel type SMALL is fully booked on 2026-12-23 (max 4 BOOKED stays per type per day)"}

[P2-12] PUT /api/stays/1/reschedule {"newDate":"2026-12-27"}
STATUS 200
{"stay":{"id":1,"petName":"Milo","ownerName":"Nguyen Minh Anh","kennelType":"SMALL","checkInDate":"2026-12-27","nights":2,"totalPrice":400000,"status":"BOOKED","rescheduleCount":1,"totalFee":0,"discount":0,"finalAmount":null},"fee":0,"history":[{"id":3,"oldCheckInDate":"2026-12-25","newCheckInDate":"2026-12-27","daysBefore":5,"fee":0,"performedDate":"2026-12-20"}]}
   => báo trước 5 ngày: phí 0

[P2-13] PUT /api/stays/1/reschedule {"newDate":"2026-12-28"}
STATUS 200
{"stay":{"id":1,...,"checkInDate":"2026-12-28","rescheduleCount":2,"totalFee":0,...},"fee":0,"history":[{"id":3,"oldCheckInDate":"2026-12-25","newCheckInDate":"2026-12-27","daysBefore":5,"fee":0,"performedDate":"2026-12-20"},{"id":4,"oldCheckInDate":"2026-12-27","newCheckInDate":"2026-12-28","daysBefore":7,"fee":0,"performedDate":"2026-12-20"}]}

[P2-14] PUT /api/stays/1/reschedule {"newDate":"2026-12-29"}  (lần thứ 3)
STATUS 409
{"error":"A stay can be rescheduled at most 2 times"}

[P2-15] GET /api/stays/1/reschedule-history
STATUS 200
[{"id":3,"oldCheckInDate":"2026-12-25","newCheckInDate":"2026-12-27","daysBefore":5,"fee":0,"performedDate":"2026-12-20"},{"id":4,"oldCheckInDate":"2026-12-27","newCheckInDate":"2026-12-28","daysBefore":7,"fee":0,"performedDate":"2026-12-20"}]
```

Kết quả MySQL thật (`docs/evidence/mysql-state.txt`):

```text
mysql> SELECT id, stay_id, old_check_in_date, new_check_in_date, days_before, fee, performed_date FROM reschedule_logs ORDER BY id;
id  stay_id  old_check_in_date  new_check_in_date  days_before  fee     performed_date
1   2        2026-12-22         2026-12-29         2            90000   2026-12-20
2   3        2026-12-20         2026-12-23         0            150000  2026-12-20
3   1        2026-12-25         2026-12-27         5            0       2026-12-20
4   1        2026-12-27         2026-12-28         7            0       2026-12-20
```

Sau khi dừng/khởi động lại backend, gọi lại API vẫn thấy dữ liệu (`docs/evidence/restart-persistence.txt`):

```text
GET /api/health -> {"ok":true,"today":"2026-12-20"}
GET /api/stays?petName=Bong
[{"id":2,"petName":"Bong",...,"checkInDate":"2026-12-29",...,"status":"COMPLETED","rescheduleCount":1,"totalFee":90000,"discount":60000,"finalAmount":630000}]
GET /api/stays/1/reschedule-history
[{"id":3,...},{"id":4,...}]
GET /api/stays/2/reschedule-history
[{"id":1,"oldCheckInDate":"2026-12-22","newCheckInDate":"2026-12-29","daysBefore":2,"fee":90000,"performedDate":"2026-12-20"}]
```

UI: modal lịch sử `docs/evidence/ui-history.png`; luồng thao tác `docs/evidence/ui-flow.txt`.

---

## 4. Bằng chứng chạy thật – Vấn đề 3 (Hoàn tất PAW10 & Báo cáo ngày)

Nguồn đầy đủ: `docs/evidence/api-run.txt`, `docs/evidence/mysql-state.txt`,
`docs/evidence/mysql-ui-state.txt`.

```text
[P3-01] POST /api/stays/2/complete {"loyaltyCode":"PAW10"}
STATUS 200
{"id":2,"petName":"Bong","ownerName":"Tran Quoc Bao","kennelType":"SMALL","checkInDate":"2026-12-29","nights":3,"totalPrice":600000,"status":"COMPLETED","rescheduleCount":1,"totalFee":90000,"discount":60000,"finalAmount":630000}
   => totalPrice 600000 + totalFee 90000 - discount 60000 = finalAmount 630000

[P3-02] POST /api/stays/2/complete (lần 2)
STATUS 409
{"error":"Only BOOKED stays can be completed"}

[P3-03] POST /api/stays/2/cancel (sau COMPLETED)
STATUS 409
{"error":"Only BOOKED stays can be cancelled"}

[P3-04] PUT /api/stays/2/reschedule (sau COMPLETED)
STATUS 409
{"error":"Only BOOKED stays can be rescheduled"}

[P3-05] POST /api/stays/4/complete  (CANCELLED)
STATUS 409
{"error":"Only BOOKED stays can be completed"}

[P3-06] POST /api/stays/5/complete  (COMPLETED)
STATUS 409
{"error":"Only BOOKED stays can be completed"}

[P3-07] POST /api/stays/99999/complete
STATUS 404
{"error":"Stay not found"}

[P3-08] POST /api/stays/3/complete {"loyaltyCode":"PAW20"}
STATUS 400
{"error":"Invalid loyalty code"}

[P3-09] POST /api/stays/3/complete {"loyaltyCode":"PAW10"}
STATUS 200
{"id":3,...,"nights":2,"totalPrice":500000,"status":"COMPLETED","rescheduleCount":1,"totalFee":150000,"discount":50000,"finalAmount":600000}

[P3-11] POST /api/stays/17/complete {"loyaltyCode":"PAW10"}  (đơn 1 đêm)
STATUS 400
{"error":"PAW10 requires a stay of at least 2 nights"}

[P3-12] POST /api/stays/17/complete  (không gửi body)
STATUS 200
{"id":17,...,"nights":1,"totalPrice":200000,"status":"COMPLETED","rescheduleCount":0,"totalFee":0,"discount":0,"finalAmount":200000}
   => không nhập mã: discount = 0

[P3-14] POST /api/stays/18/complete {"loyaltyCode":"PAW10"}  (LARGE 30 đêm)
STATUS 200
{"id":18,...,"totalPrice":7500000,"status":"COMPLETED","discount":100000,"finalAmount":7400000}
   => 10% của 7.500.000 là 750.000 nhưng bị chặn trần 100.000

[P3-15] GET /api/reports/daily?date=2026-12-29
STATUS 200
{"date":"2026-12-29","capacity":{"small":{"used":0,"available":4,"total":4},"large":{"used":0,"available":4,"total":4}},"revenue":{"completedStays":1,"totalPrice":600000,"totalFee":90000,"totalDiscount":60000,"finalAmount":630000}}

[P3-16] GET /api/reports/daily?date=2026-12-26
STATUS 200
{"date":"2026-12-26","capacity":{"small":{"used":4,"available":0,"total":4},"large":{"used":1,"available":3,"total":4}},"revenue":{"completedStays":0,"totalPrice":0,"totalFee":0,"totalDiscount":0,"finalAmount":0}}
   => SMALL đầy 4/4; LARGE vẫn còn 3 chỗ (đơn LARGE #12 BOOKED cùng ngày)

[P3-17] GET /api/reports/daily?date=2026-12-23
STATUS 200
{"date":"2026-12-23","capacity":{"small":{"used":4,"available":0,"total":4},"large":{"used":0,"available":4,"total":4}},"revenue":{"completedStays":1,"totalPrice":500000,"totalFee":150000,"totalDiscount":50000,"finalAmount":600000}}

[P3-18] GET /api/reports/daily?date=2026-12-15
STATUS 200
{"date":"2026-12-15","capacity":{"small":{"used":0,"available":4,"total":4},"large":{"used":0,"available":4,"total":4}},"revenue":{"completedStays":1,"totalPrice":500000,"totalFee":0,"totalDiscount":0,"finalAmount":500000}}
   => đơn Max COMPLETED seed sẵn vẫn có doanh thu thực thu 500000

[P3-19] GET /api/reports/daily        (thiếu date)
STATUS 400
{"error":"date is required"}

[P3-20] GET /api/reports/daily?date=2026-02-31
STATUS 400
{"error":"date must be a valid date in YYYY-MM-DD format"}
```

MySQL sau kịch bản UI (`docs/evidence/mysql-ui-state.txt`):

```text
id  pet_name  kennel_type  check_in_date  nights  total_price  status      reschedule_count  total_fee  discount  final_amount
2   Bong      SMALL        2026-12-29     3       600000       COMPLETED   1                 90000      60000     630000
10  UIBella   LARGE        2026-12-24     2       500000       CANCELLED   0                 0          0         NULL

reschedule_logs:
id  stay_id  old_check_in_date  new_check_in_date  days_before  fee    performed_date
1   2        2026-12-22         2026-12-29         2            90000  2026-12-20
```

UI: `docs/evidence/ui-overview.png`, `docs/evidence/ui-report-2026-12-26.png`,
`docs/evidence/ui-report-2026-12-29.png`, `docs/evidence/ui-after-reload.png`;
luồng thao tác và console sạch: `docs/evidence/ui-flow.txt`, `docs/evidence/ui-console.txt`.

---

## 5. Phản biện mã agent – Vấn đề 4 (`sample-agent.diff`)

| STT | Vị trí / Đoạn mã lỗi | Hậu quả khi chạy thực tế | Cách sửa đúng |
|---|---|---|---|
| 1 | `StayService.cancelStay`, hunk `@@ -86,10 +86,7 @@`: diff **xoá** khối kiểm tra `if (stay.getStatus() != StayStatus.BOOKED) throw new ApiException(CONFLICT, ...)` trước khi `stay.setStatus(CANCELLED)`. | Huỷ được cả đơn `COMPLETED` và `CANCELLED`. Đơn `COMPLETED` bị đổi thành `CANCELLED` nhưng vẫn giữ `discount`/`finalAmount`, khiến báo cáo doanh thu loại bỏ đơn đó và mất doanh thu; huỷ lặp không còn bị chặn 409; vi phạm quy tắc chỉ `BOOKED` mới được huỷ. | Khôi phục guard trước khi đổi trạng thái: `if (stay.getStatus() != StayStatus.BOOKED) throw new ApiException(HttpStatus.CONFLICT, "Only BOOKED stays can be cancelled");` |
| 2 | `StayService.rescheduleStay`, dòng `long usedCapacity = stayRepository.countByCheckInDateAndStatus(newDate, StayStatus.BOOKED);` — truy vấn **không lọc `kennelType`**. | Sức chứa SMALL và LARGE bị gộp làm một. Ví dụ ngày có 2 SMALL + 2 LARGE bị coi là đầy 4 chỗ, nên đơn SMALL thứ 3 bị trả 409 oan dù SMALL mới dùng 2/4; ngược lại không bao giờ cho vượt quá 4 vì tổng bị chặn. Vi phạm yêu cầu tách riêng sức chứa SMALL/LARGE và làm sai kết quả đổi lịch. | Đếm theo đúng loại chuồng của đơn: `countByCheckInDateAndKennelTypeAndStatus(newDate, stay.getKennelType(), StayStatus.BOOKED)` rồi mới so với `MAX_CAPACITY_PER_TYPE`. |
| 3 | `StayService.rescheduleStay`, dòng `long daysBefore = ChronoUnit.DAYS.between(stay.getCheckInDate(), newDate);` — tính khoảng cách **ngày cũ → ngày mới**, không phải `TODAY → ngày nhận cũ`; đồng thời không chặn `daysBefore < 0` và không kiểm tra `newDate` trước `TODAY`/trùng ngày cũ. | Phí sai bản chất: đơn nhận sau 1 ngày nhưng dời xa 10 ngày bị tính 0% (đáng 15%); đơn nhận sau 10 ngày nhưng dời thêm 2 ngày bị tính 15% (đáng 0%); dời lùi ngày làm `daysBefore` âm nên rơi vào nhánh 0% thay vì 15%/30%; đơn đã quá ngày nhận cũ vẫn được đổi thay vì 409. Đây là lỗi tính tiền trực tiếp. | Tính `daysBefore = ChronoUnit.DAYS.between(TODAY, stay.getCheckInDate())`; nếu `< 0` trả 409; kiểm tra `newDate` không trước `TODAY` và khác ngày cũ (400); sau đó mới áp `>=3 → 0`, `1..2 → round(15%)`, `0 → round(30%)`. |

Ghi chú bổ sung ngoài 3 lỗi trên: diff trả `new RescheduleResponse(stay, fee, List.of())` và **không ghi
`reschedule_logs`**, nên lịch sử đổi lịch không được lưu bền vững; đồng thời thiếu kiểm tra
`newDate` trước `TODAY`/trùng ngày cũ. Đây là các thiếu sót so với yêu cầu Vấn đề 2, cần bổ sung
khi đưa vào sử dụng.

---

## 6. Rà soát thay đổi, Build React & Lịch sử Git

Nguồn đầy đủ: `docs/evidence/git-review.txt`, `docs/evidence/frontend-build.txt`,
`docs/evidence/backend-compile.txt`, `docs/evidence/ui-console.txt`.

```text
$ git log --oneline
fd03d85 test: add end-to-end verification script and runtime evidence
a5f6d94 feat(frontend): wire React UI to stay, reschedule and report APIs
9f59911 feat(backend): implement stay lifecycle, rescheduling and daily reports
39c5272 docs: add agent conventions, requirements and delivery plan
d301cc9 chore: initial PawCare starter kit

$ git diff --stat d301cc9..HEAD
45 files changed, 3970 insertions(+), 139 deletions(-)
 (chi tiết từng tệp trong docs/evidence/git-review.txt)

$ git status --short
(không có output – working tree sạch)

$ git ls-files | findstr /i "env"
pawcare-clinic/.env.example
 (không có .env)

$ git ls-files | findstr /i "backend/build/ backend/.gradle/ frontend/node_modules/ frontend/dist/"
NO_BUILD_ARTIFACTS_TRACKED

$ npm run build
> pawcare-frontend@1.0.0 build
> vite build
vite v5.4.21 building for production...
✓ 31 modules transformed.
dist/index.html                  0.42 kB │ gzip:  0.28 kB
dist/assets/index-uiBaqpCb.css   4.05 kB │ gzip:  1.40 kB
dist/assets/index-Bn1eBDCp.js  156.11 kB │ gzip: 49.86 kB
✓ built in 419ms

$ gradle compileJava --no-daemon --console=plain
> Task :compileJava UP-TO-DATE
BUILD SUCCESSFUL

Console trình duyệt sau toàn bộ thao tác (docs/evidence/ui-console.txt):
CONSOLE
[debug] [vite] connecting...
[debug] [vite] connected.
[info] React DevTools...
ERRORS
(không có page error)
```

Ghi chú: commit `docs: complete hackathon submission report` được tạo sau cùng để lưu phiếu nộp này;
lịch sử trên là 5 commit tiến độ trước phiếu nộp, đã có commit gốc `d301cc9` trước khi sửa mã.
