# Bằng chứng kiểm chứng

| Tệp | Nội dung |
|---|---|
| `api-run.txt` | Log đầy đủ 80 kiểm tra end-to-end trên MySQL sạch (Vấn đề 1-3), in request, HTTP status, JSON response và PASS/FAIL. Kết thúc `ALL CHECKS PASSED`. |
| `mysql-state.txt` | `SHOW COLUMNS` của `stays`/`reschedule_logs`, dữ liệu lịch sử đổi và trạng thái các đơn sau lần chạy API. |
| `restart-persistence.txt` | Gọi lại health, danh sách đơn và lịch sử sau khi dừng/khởi động lại backend; dữ liệu vẫn còn. |
| `mysql-ui-state.txt` | Trạng thái MySQL sau kịch bản thao tác trên React: đơn #2 hoàn tất với PAW10, đơn #10 do UI tạo bị huỷ, log đổi lịch còn nguyên. |
| `ui-flow.txt` | Tóm tắt các thao tác thật trên React và kết quả quan sát được. |
| `ui-console.txt` | Console/errors của trình duyệt sau toàn bộ thao tác; chỉ có log debug của Vite/React DevTools, không có lỗi. |
| `frontend-build.txt` | Kết quả `npm run build` thành công. |
| `backend-compile.txt` | Kết quả `gradle compileJava` thành công. |
| `ui-overview.png` | Màn hình ban đầu với 9 đơn mẫu, báo cáo ngày 2026-12-26 (SMALL 4/4). |
| `ui-history.png` | Modal lịch sử đổi lịch của đơn #2. |
| `ui-report-2026-12-29.png` | Báo cáo ngày 2026-12-29 sau khi hoàn tất đơn #2. |
| `ui-report-2026-12-26.png` | Báo cáo ngày 2026-12-26 với SMALL 4/4. |
| `ui-after-reload.png` | Toàn trang sau khi reload: dữ liệu MySQL vẫn còn. |

## Cách tái lập

```powershell
# 1. Nạp dữ liệu mẫu
Get-Content pawcare-clinic/database/init.sql | mysql -u root -p

# 2. Chạy backend với PAWCARE_TODAY=2026-12-20
cd pawcare-clinic/backend
gradle bootRun

# 3. Chạy kiểm chứng (terminal khác)
cd ../..
node scripts/verify-api.mjs > docs/evidence/api-run-recheck.txt
```

`api-run.txt` được tạo bằng chính script trên; không chỉnh sửa nội dung JSON.
