import { Fragment, useCallback, useEffect, useState } from "react";

const API_BASE = "/api";
const EMPTY_FILTERS = { petName: "", status: "" };
const INITIAL_FORM = {
  petName: "",
  ownerName: "",
  kennelType: "SMALL",
  checkInDate: "2026-12-24",
  nights: 2,
};
const INITIAL_REPORT_DATE = "2026-12-26";

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message =
      data && data.error
        ? data.error
        : `Yêu cầu thất bại (HTTP ${response.status})`;
    throw new Error(message);
  }
  return data;
}

function formatMoney(value) {
  return `${new Intl.NumberFormat("vi-VN").format(Number(value) || 0)} VND`;
}

function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function defaultRescheduleDate(stay, today) {
  const lowerBound = today && today !== "..." ? today : stay.checkInDate;
  const nextDay = addDays(stay.checkInDate, 1);
  return nextDay >= lowerBound ? nextDay : lowerBound;
}

function CapacityBox({ label, data }) {
  const used = data?.used ?? 0;
  const total = data?.total ?? 4;
  const percent = total > 0 ? Math.min((used / total) * 100, 100) : 0;

  return (
    <div className="capacity-box">
      <div className="capacity-head">
        <strong>{label}</strong>
        <span>
          {used}/{total} chỗ
        </span>
      </div>
      <div className="capacity-bar">
        <div className="capacity-fill" style={{ width: `${percent}%` }} />
      </div>
      <div className="hint">Còn trống: {data?.available ?? 0} chỗ</div>
    </div>
  );
}

export default function App() {
  const [today, setToday] = useState("...");
  const [stays, setStays] = useState([]);
  const [loadingStays, setLoadingStays] = useState(true);
  const [form, setForm] = useState(INITIAL_FORM);
  const [creating, setCreating] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
  const [banner, setBanner] = useState(null);
  const [busyActionId, setBusyActionId] = useState(null);
  const [rescheduleEditor, setRescheduleEditor] = useState(null);
  const [completeEditor, setCompleteEditor] = useState(null);
  const [history, setHistory] = useState(null);
  const [reportDate, setReportDate] = useState(INITIAL_REPORT_DATE);
  const [report, setReport] = useState(null);
  const [reportError, setReportError] = useState("");
  const [loadingReport, setLoadingReport] = useState(false);

  const loadStays = useCallback(async (activeFilters) => {
    setLoadingStays(true);
    try {
      const params = new URLSearchParams();
      if (activeFilters.petName.trim()) {
        params.set("petName", activeFilters.petName);
      }
      if (activeFilters.status) {
        params.set("status", activeFilters.status);
      }
      const query = params.toString();
      const data = await request(`${API_BASE}/stays${query ? `?${query}` : ""}`);
      setStays(data);
    } catch (error) {
      setStays([]);
      setBanner({ type: "err", text: error.message });
    } finally {
      setLoadingStays(false);
    }
  }, []);

  const loadReport = useCallback(async (date) => {
    setLoadingReport(true);
    setReportError("");
    try {
      const data = await request(
        `${API_BASE}/reports/daily?date=${encodeURIComponent(date)}`,
      );
      setReport(data);
    } catch (error) {
      setReport(null);
      setReportError(error.message);
    } finally {
      setLoadingReport(false);
    }
  }, []);

  useEffect(() => {
    request(`${API_BASE}/health`)
      .then((data) => setToday(data.today || "2026-12-20"))
      .catch(() =>
        setBanner({
          type: "err",
          text: "Chưa kết nối được Backend tại cổng 8080.",
        }),
      );
    loadStays(EMPTY_FILTERS);
    loadReport(INITIAL_REPORT_DATE);
  }, [loadStays, loadReport]);

  async function handleCreate(event) {
    event.preventDefault();
    setCreating(true);
    try {
      const created = await request(`${API_BASE}/stays`, {
        method: "POST",
        body: JSON.stringify({
          petName: form.petName.trim(),
          ownerName: form.ownerName.trim(),
          kennelType: form.kennelType,
          checkInDate: form.checkInDate,
          nights: Number(form.nights),
        }),
      });
      setBanner({
        type: "ok",
        text: `Đã tạo đơn #${created.id} cho ${created.petName}: ${formatMoney(created.totalPrice)} (${created.nights} đêm).`,
      });
      setForm(INITIAL_FORM);
      await loadStays(appliedFilters);
    } catch (error) {
      setBanner({ type: "err", text: error.message });
    } finally {
      setCreating(false);
    }
  }

  function handleFilter(event) {
    event.preventDefault();
    const nextFilters = { ...filters };
    setAppliedFilters(nextFilters);
    loadStays(nextFilters);
  }

  function handleResetFilters() {
    setFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    loadStays(EMPTY_FILTERS);
  }

  async function handleCancel(stay) {
    setBusyActionId(`cancel-${stay.id}`);
    try {
      const updated = await request(`${API_BASE}/stays/${stay.id}/cancel`, {
        method: "POST",
      });
      setBanner({
        type: "ok",
        text: `Đã huỷ đơn #${updated.id} của ${updated.petName}. Dòng dữ liệu vẫn được giữ với trạng thái ${updated.status}.`,
      });
      await loadStays(appliedFilters);
    } catch (error) {
      setBanner({ type: "err", text: error.message });
    } finally {
      setBusyActionId(null);
    }
  }

  function beginReschedule(stay) {
    setCompleteEditor(null);
    setRescheduleEditor({
      stayId: stay.id,
      newDate: defaultRescheduleDate(stay, today),
    });
  }

  async function handleRescheduleSubmit(event, stay) {
    event.preventDefault();
    if (!rescheduleEditor?.newDate) {
      setBanner({ type: "err", text: "Vui lòng chọn ngày nhận chuồng mới." });
      return;
    }
    setBusyActionId(`reschedule-${stay.id}`);
    try {
      const result = await request(`${API_BASE}/stays/${stay.id}/reschedule`, {
        method: "PUT",
        body: JSON.stringify({ newDate: rescheduleEditor.newDate }),
      });
      setBanner({
        type: "ok",
        text: `Đã đổi đơn #${result.stay.id} sang ${result.stay.checkInDate}. Phí lần này ${formatMoney(result.fee)}; tổng phí ${formatMoney(result.stay.totalFee)}; số lần đổi ${result.stay.rescheduleCount}.`,
      });
      setRescheduleEditor(null);
      await loadStays(appliedFilters);
    } catch (error) {
      setBanner({ type: "err", text: error.message });
    } finally {
      setBusyActionId(null);
    }
  }

  function beginComplete(stay) {
    setRescheduleEditor(null);
    setCompleteEditor({ stayId: stay.id, loyaltyCode: "" });
  }

  async function handleCompleteSubmit(event, stay) {
    event.preventDefault();
    setBusyActionId(`complete-${stay.id}`);
    try {
      const loyaltyCode = completeEditor?.loyaltyCode?.trim();
      const updated = await request(`${API_BASE}/stays/${stay.id}/complete`, {
        method: "POST",
        body: JSON.stringify(
          loyaltyCode ? { loyaltyCode } : { loyaltyCode: null },
        ),
      });
      setBanner({
        type: "ok",
        text: `Đã hoàn tất đơn #${updated.id}. Giảm giá ${formatMoney(updated.discount)}, thực thu ${formatMoney(updated.finalAmount)}.`,
      });
      setCompleteEditor(null);
      await loadStays(appliedFilters);
    } catch (error) {
      setBanner({ type: "err", text: error.message });
    } finally {
      setBusyActionId(null);
    }
  }

  async function openHistory(stayId) {
    setHistory({ stayId, logs: null, error: "" });
    try {
      const logs = await request(
        `${API_BASE}/stays/${stayId}/reschedule-history`,
      );
      setHistory({ stayId, logs, error: "" });
    } catch (error) {
      setHistory({ stayId, logs: null, error: error.message });
    }
  }

  async function handleReportSubmit(event) {
    event.preventDefault();
    await loadReport(reportDate);
  }

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>PawCare</h1>
          <p className="subtitle">Quản lý lịch lưu trú thú cưng</p>
        </div>
        <div className="today-badge">
          TODAY <strong>{today}</strong>
        </div>
      </header>

      {banner && (
        <div className={`banner ${banner.type}`}>
          <span>{banner.text}</span>
          <button
            type="button"
            className="banner-close"
            aria-label="Đóng thông báo"
            onClick={() => setBanner(null)}
          >
            ×
          </button>
        </div>
      )}

      <section className="card">
        <h3>Tạo đơn lưu trú mới</h3>
        <form className="form-grid" onSubmit={handleCreate}>
          <label>
            <span>Tên thú cưng</span>
            <input
              placeholder="Ví dụ: Milo"
              value={form.petName}
              onChange={(event) =>
                setForm({ ...form, petName: event.target.value })
              }
              required
            />
          </label>
          <label>
            <span>Tên chủ nuôi</span>
            <input
              placeholder="Ví dụ: Nguyen Minh Anh"
              value={form.ownerName}
              onChange={(event) =>
                setForm({ ...form, ownerName: event.target.value })
              }
              required
            />
          </label>
          <label>
            <span>Loại chuồng</span>
            <select
              value={form.kennelType}
              onChange={(event) =>
                setForm({ ...form, kennelType: event.target.value })
              }
            >
              <option value="SMALL">SMALL - 200.000 VND/đêm</option>
              <option value="LARGE">LARGE - 250.000 VND/đêm</option>
            </select>
          </label>
          <label>
            <span>Ngày nhận chuồng</span>
            <input
              type="date"
              min={today !== "..." ? today : undefined}
              value={form.checkInDate}
              onChange={(event) =>
                setForm({ ...form, checkInDate: event.target.value })
              }
              required
            />
          </label>
          <label>
            <span>Số đêm (1-30)</span>
            <input
              type="number"
              min="1"
              max="30"
              value={form.nights}
              onChange={(event) =>
                setForm({ ...form, nights: event.target.value })
              }
              required
            />
          </label>
          <div className="form-action">
            <button type="submit" disabled={creating}>
              {creating ? "Đang tạo..." : "Đặt lịch"}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Danh sách đơn lưu trú</h3>
          <span className="hint">{stays.length} đơn đang hiển thị</span>
        </div>
        <form className="filter-row" onSubmit={handleFilter}>
          <input
            placeholder="Tìm theo tên thú cưng..."
            value={filters.petName}
            onChange={(event) =>
              setFilters({ ...filters, petName: event.target.value })
            }
          />
          <select
            value={filters.status}
            onChange={(event) =>
              setFilters({ ...filters, status: event.target.value })
            }
          >
            <option value="">Tất cả trạng thái</option>
            <option value="BOOKED">BOOKED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
          <button type="submit">Lọc</button>
          <button
            type="button"
            className="secondary"
            onClick={handleResetFilters}
          >
            Xoá lọc
          </button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Thú cưng</th>
                <th>Chủ nuôi</th>
                <th>Chuồng</th>
                <th>Ngày nhận</th>
                <th>Số đêm</th>
                <th>Tổng tiền</th>
                <th>Phí đổi</th>
                <th>Số lần đổi</th>
                <th>Giảm giá</th>
                <th>Thực thu</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loadingStays ? (
                <tr>
                  <td className="empty-cell" colSpan={13}>
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : stays.length === 0 ? (
                <tr>
                  <td className="empty-cell" colSpan={13}>
                    Không có đơn phù hợp.
                  </td>
                </tr>
              ) : (
                stays.map((stay) => (
                  <Fragment key={stay.id}>
                    <tr>
                      <td>{stay.id}</td>
                      <td>{stay.petName}</td>
                      <td>{stay.ownerName}</td>
                      <td>{stay.kennelType}</td>
                      <td>{stay.checkInDate}</td>
                      <td>{stay.nights}</td>
                      <td className="money">
                        {formatMoney(stay.totalPrice)}
                      </td>
                      <td className="money">{formatMoney(stay.totalFee)}</td>
                      <td>{stay.rescheduleCount}</td>
                      <td className="money">{formatMoney(stay.discount)}</td>
                      <td className="money">
                        {stay.finalAmount === null
                          ? "-"
                          : formatMoney(stay.finalAmount)}
                      </td>
                      <td>
                        <span
                          className={`status ${stay.status.toLowerCase()}`}
                        >
                          {stay.status}
                        </span>
                      </td>
                      <td>
                        <div className="actions">
                          {stay.status === "BOOKED" && (
                            <>
                              <button
                                type="button"
                                className="small"
                                onClick={() => beginReschedule(stay)}
                              >
                                Đổi ngày
                              </button>
                              <button
                                type="button"
                                className="small secondary"
                                disabled={busyActionId === `cancel-${stay.id}`}
                                onClick={() => handleCancel(stay)}
                              >
                                Huỷ
                              </button>
                              <button
                                type="button"
                                className="small success"
                                onClick={() => beginComplete(stay)}
                              >
                                Hoàn tất
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            className="small secondary"
                            onClick={() => openHistory(stay.id)}
                          >
                            Lịch sử ({stay.rescheduleCount})
                          </button>
                        </div>
                      </td>
                    </tr>

                    {rescheduleEditor?.stayId === stay.id && (
                      <tr className="editor-row">
                        <td colSpan={13}>
                          <form
                            className="inline-form"
                            onSubmit={(event) =>
                              handleRescheduleSubmit(event, stay)
                            }
                          >
                            <strong>Đổi ngày đơn #{stay.id}</strong>
                            <input
                              type="date"
                              min={
                                today !== "..." ? today : undefined
                              }
                              value={rescheduleEditor.newDate}
                              onChange={(event) =>
                                setRescheduleEditor({
                                  ...rescheduleEditor,
                                  newDate: event.target.value,
                                })
                              }
                              required
                            />
                            <button
                              type="submit"
                              disabled={
                                busyActionId === `reschedule-${stay.id}`
                              }
                            >
                              Xác nhận đổi
                            </button>
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => setRescheduleEditor(null)}
                            >
                              Đóng
                            </button>
                            <span className="hint">
                              Phí 0% nếu báo trước từ 3 ngày; 15% nếu báo
                              trước 1-2 ngày; 30% nếu đổi trong ngày nhận
                              chuồng.
                            </span>
                          </form>
                        </td>
                      </tr>
                    )}

                    {completeEditor?.stayId === stay.id && (
                      <tr className="editor-row">
                        <td colSpan={13}>
                          <form
                            className="inline-form"
                            onSubmit={(event) =>
                              handleCompleteSubmit(event, stay)
                            }
                          >
                            <strong>Hoàn tất đơn #{stay.id}</strong>
                            <input
                              placeholder="Mã ưu đãi (PAW10)"
                              value={completeEditor.loyaltyCode}
                              onChange={(event) =>
                                setCompleteEditor({
                                  ...completeEditor,
                                  loyaltyCode: event.target.value,
                                })
                              }
                            />
                            <button
                              type="submit"
                              disabled={
                                busyActionId === `complete-${stay.id}`
                              }
                            >
                              Xác nhận hoàn tất
                            </button>
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => setCompleteEditor(null)}
                            >
                              Đóng
                            </button>
                            <span className="hint">
                              PAW10 giảm 10% giá gốc cho đơn từ 2 đêm, tối đa
                              100.000 VND. Để trống nếu không có mã.
                            </span>
                          </form>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h3>Báo cáo công suất và doanh thu theo ngày</h3>
        <form className="filter-row" onSubmit={handleReportSubmit}>
          <input
            type="date"
            value={reportDate}
            onChange={(event) => setReportDate(event.target.value)}
            required
          />
          <button type="submit" disabled={loadingReport}>
            {loadingReport ? "Đang tải..." : "Xem báo cáo"}
          </button>
        </form>

        {reportError && <div className="banner err">{reportError}</div>}

        {report && (
          <>
            <div className="report-grid">
              <CapacityBox label="SMALL" data={report.capacity.small} />
              <CapacityBox label="LARGE" data={report.capacity.large} />
            </div>
            <table className="report-table">
              <tbody>
                <tr>
                  <th>Số đơn hoàn tất</th>
                  <td>{report.revenue.completedStays}</td>
                </tr>
                <tr>
                  <th>Doanh thu gốc (totalPrice)</th>
                  <td>{formatMoney(report.revenue.totalPrice)}</td>
                </tr>
                <tr>
                  <th>Tổng phí đổi lịch (totalFee)</th>
                  <td>{formatMoney(report.revenue.totalFee)}</td>
                </tr>
                <tr>
                  <th>Tổng giảm giá (discount)</th>
                  <td>{formatMoney(report.revenue.totalDiscount)}</td>
                </tr>
                <tr>
                  <th>Thực thu (finalAmount)</th>
                  <td>
                    <strong>{formatMoney(report.revenue.finalAmount)}</strong>
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="hint">
              Ngày báo cáo: {report.date}. Công suất đếm đơn BOOKED theo ngày
              nhận chuồng; doanh thu đếm đơn COMPLETED có cùng ngày nhận
              chuồng.
            </p>
          </>
        )}
      </section>

      {history && (
        <div className="modal-backdrop" onClick={() => setHistory(null)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <h3>Lịch sử đổi lịch - đơn #{history.stayId}</h3>
              <button
                type="button"
                className="banner-close"
                aria-label="Đóng lịch sử"
                onClick={() => setHistory(null)}
              >
                ×
              </button>
            </div>

            {history.error && (
              <div className="banner err">{history.error}</div>
            )}

            {!history.error && history.logs === null && (
              <p className="hint">Đang tải lịch sử...</p>
            )}

            {history.logs && history.logs.length === 0 && (
              <p className="hint">Đơn này chưa được đổi lịch lần nào.</p>
            )}

            {history.logs && history.logs.length > 0 && (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Lần</th>
                      <th>Ngày cũ</th>
                      <th>Ngày mới</th>
                      <th>Báo trước</th>
                      <th>Phí</th>
                      <th>Ngày thực hiện</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.logs.map((log, index) => (
                      <tr key={log.id}>
                        <td>{index + 1}</td>
                        <td>{log.oldCheckInDate}</td>
                        <td>{log.newCheckInDate}</td>
                        <td>{log.daysBefore} ngày</td>
                        <td className="money">{formatMoney(log.fee)}</td>
                        <td>{log.performedDate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="hint">
              Lịch sử được lưu bền vững trong MySQL, không mất khi tải lại
              trang hoặc khởi động lại backend.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
