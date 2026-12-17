# PawCare Clinic - AIDD Hackathon 01

Ứng dụng nội bộ quản lý lịch lưu trú thú cưng, gồm Backend Java 17 + Spring Boot 3 + MySQL 8
và Frontend React + Vite.

## Cấu trúc repository

```text
AGENTS.md                         Quy ước bắt buộc cho AI agent
docs/requirements-analysis.md     Đặc tả yêu cầu, API, edge case, phạm vi không làm
docs/implementation-plan.md       Kế hoạch chia mốc và tiêu chí kiểm chứng
docs/evidence/                    Log chạy thật, ảnh UI, kết quả MySQL
scripts/verify-api.mjs            Script kiểm chứng end-to-end (Node >= 18)
pawcare-clinic/backend/           Spring Boot + JPA + MySQL
pawcare-clinic/frontend/          React + Vite
pawcare-clinic/database/init.sql  Schema và 9 đơn mẫu
submission.md                     Phiếu nộp bài và bằng chứng
sample-agent.diff                 Đầu vào Vấn đề 4 (không chỉnh sửa)
```

## Chạy nhanh

### 1. MySQL

```powershell
Get-Content pawcare-clinic/database/init.sql | mysql -u root -p
```

Hoặc dùng MySQL 8 trong Docker cho môi trường cô lập:

```powershell
docker run -d --name pawcare-mysql -e MYSQL_ROOT_PASSWORD=pawcare123 -e MYSQL_DATABASE=pawcare_db -p 3307:3306 mysql:8.0
docker exec -i pawcare-mysql mysql -uroot -ppawcare123 < pawcare-clinic/database/init.sql
```

### 2. Backend

```powershell
cd pawcare-clinic/backend
$env:PAWCARE_TODAY = "2026-12-20"
$env:DB_URL = "jdbc:mysql://localhost:3306/pawcare_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
$env:DB_USERNAME = "root"
$env:DB_PASSWORD = "your_password"
gradle bootRun
```

Nếu dùng Docker cổng 3307, đổi `DB_URL` thành `localhost:3307`.

Kiểm tra:

```powershell
Invoke-RestMethod http://localhost:8080/api/health
# {"ok": true, "today": "2026-12-20"}
```

### 3. Frontend

```powershell
cd pawcare-clinic/frontend
npm install
npm run dev
# http://localhost:5173
npm run build
```

### 4. Kiểm chứng end-to-end

Yêu cầu backend đang chạy trên 8080 và database đã nạp `init.sql`:

```powershell
node scripts/verify-api.mjs
```

Script chạy 80 kiểm tra cho Vấn đề 1-3 và in `ALL CHECKS PASSED`.

## API chính

| Method | Endpoint |
|---|---|
| GET | `/api/health` |
| GET | `/api/stays?petName=&status=` |
| POST | `/api/stays` |
| POST | `/api/stays/{id}/cancel` |
| PUT | `/api/stays/{id}/reschedule` |
| GET | `/api/stays/{id}/reschedule-history` |
| POST | `/api/stays/{id}/complete` |
| GET | `/api/reports/daily?date=YYYY-MM-DD` |

Mọi lỗi nghiệp vụ trả `{"error": "..."}` với HTTP 400/404/409.

## Lưu ý an toàn

- Không mở, không đọc, không commit `.env`.
- Không chỉnh sửa `sample-agent.diff`.
- Không commit `backend/build/`, `backend/.gradle/`, `frontend/node_modules/`, `frontend/dist/`.
