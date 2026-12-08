// HRMS frontend — plain JavaScript, no framework.
// Every call goes to the same origin; server.js forwards it to the API Gateway (:8080),
// which routes /v1/user/api/** to attendance-service and /api/payroll/** to payroll-service.

const $ = (sel, root = document) => root.querySelector(sel);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const money = (n) => "₹" + Number(n ?? 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const formData = (form) => Object.fromEntries(new FormData(form));
const splitMonth = (v) => { const [y, m] = v.split("-").map(Number); return { year: y, month: m }; };

/* ---------------- API helper ---------------- */
async function api(path, { method = "GET", body, query } = {}) {
  const url = query ? `${path}?${new URLSearchParams(query)}` : path;
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = text;
  try { data = text ? JSON.parse(text) : null; } catch { /* plain-text response */ }
  if (!res.ok) {
    // Spring hides exception messages by default, so fall back to a readable hint.
    const msg = data?.message || data?.error || `Request failed (${res.status})`;
    throw new Error(res.status === 500 && !data?.message ? `${msg} — check the service console` : msg);
  }
  return data;
}

/* ---------------- Toast ---------------- */
let toastTimer;
function toast(msg, isError = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast show" + (isError ? " err" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = "toast" + (isError ? " err" : "")), 3500);
}

// Wrap a submit handler: prevent reload, show errors as toasts.
const onSubmit = (id, fn) =>
  $(id).addEventListener("submit", async (e) => {
    e.preventDefault();
    try { await fn(e.target); } catch (err) { toast(err.message, true); }
  });

/* ---------------- Live clock + tabs ---------------- */
function tick() {
  const now = new Date();
  $("#clockTime").textContent = now.toLocaleTimeString("en-GB");
  $("#clockDate").textContent = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", year: "numeric" });
}
tick();
setInterval(tick, 1000);

document.querySelectorAll(".tab").forEach((tab) =>
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === tab));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + tab.dataset.view));
  })
);

// Sensible defaults: today's date and this month.
const today = new Date();
const isoDate = today.toISOString().slice(0, 10);
$("#punchForm [name=date]").value = isoDate;
document.querySelectorAll("input[type=month]").forEach((i) => (i.value = isoDate.slice(0, 7)));

// Gateway status light (the attendance root endpoint returns a welcome string).
async function checkGateway() {
  const ok = await fetch("/v1/user/api/").then((r) => r.ok).catch(() => false);
  $("#gwDot").className = "dot " + (ok ? "up" : "down");
  $("#gwText").textContent = ok ? "gateway online" : "gateway offline";
}
checkGateway();
setInterval(checkGateway, 15000);

/* ================= 01 PEOPLE ================= */
onSubmit("#addEmpForm", async (form) => {
  const emp = formData(form);
  emp.empId = Number(emp.empId);
  const msg = await api("/v1/user/api/addemp", { method: "POST", body: emp });
  toast(msg || "Employee added");
  form.reset();
});

onSubmit("#findEmpForm", async (form) => {
  const { empId } = formData(form);
  const slot = $("#badgeSlot");
  const emp = await api(`/v1/user/api/findbyid/${empId}`).catch((err) => {
    slot.innerHTML = `<p class="hint">${esc(err.message)}</p>`;
    return null;
  });
  if (!emp) return;
  slot.innerHTML = renderBadge(emp);
});

function renderBadge(e) {
  const initials = (e.empName || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  // A decorative "barcode" derived from the ID digits (not a real symbology).
  const bars = String(e.empId).padStart(6, "0").split("")
    .flatMap((d) => [Number(d) % 3 + 1, 1, (Number(d) + 1) % 4 + 1, 2])
    .map((w, i) => `<i style="width:${w}px;opacity:${i % 4 === 1 || i % 4 === 3 ? 0 : 1}"></i>`).join("");
  return `
    <div class="badge">
      <div class="badge-top"></div>
      <div class="avatar">${esc(initials)}</div>
      <div class="badge-name">${esc(e.empName)}</div>
      <div class="badge-role">${esc(e.designation || "—")}</div>
      <div class="badge-meta">${esc(e.email)}<br>stack · ${esc(e.stack || "—")}</div>
      <div class="barcode">${bars}</div>
      <div class="badge-id">${esc(String(e.empId).padStart(6, "0"))}</div>
    </div>`;
}

/* ================= 02 ATTENDANCE ================= */
onSubmit("#punchForm", async (form) => {
  const f = formData(form);
  // Shape matches the Attendance entity: employee is a nested object, times are LocalDateTime.
  const body = {
    employee: { empId: Number(f.empId) },
    attendancedate: f.date,
    inTime: f.inTime ? `${f.date}T${f.inTime}:00` : null,
    outTime: f.outTime ? `${f.date}T${f.outTime}:00` : null,
    comment: f.comment || null,
  };
  const msg = await api("/v1/user/api/attendance/markattendance", { method: "POST", body });
  toast(`#${f.empId} · ${f.date} — ${msg}`);
});

onSubmit("#monthForm", async (form) => {
  const f = formData(form);
  const { year, month } = splitMonth(f.month);
  const r = await api(`/v1/user/api/attendance/employee/${f.empId}/monthly`, { query: { month, year } });
  $("#punchCardSlot").innerHTML = renderPunchCard(r);
});

function renderPunchCard(r) {
  const daysInMonth = new Date(r.year, r.month, 0).getDate();
  // The API returns a count, not dates, so holes are filled in order as a tally.
  const holes = Array.from({ length: daysInMonth }, (_, i) => {
    const on = i < r.presentDays;
    return `<span class="hole ${on ? "punched" : ""}" style="animation-delay:${i * 25}ms">${on ? "●" : i + 1}</span>`;
  }).join("");
  return `
    <div class="punchcard">
      <div class="pc-head">
        <span><b>${esc(r.empName)}</b><br>${esc(r.designation || "")}</span>
        <span style="text-align:right">#${esc(r.empId)}<br>${MONTHS[r.month - 1]} ${r.year}</span>
      </div>
      <div class="holes">${holes}</div>
      <div class="pc-foot"><b>${r.presentDays}</b> / ${daysInMonth} days punched</div>
    </div>`;
}

/* ================= 03 PAYROLL ================= */
onSubmit("#structForm", async (form) => {
  const f = formData(form);
  const body = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Number(v)]));
  await api("/api/payroll/structure", { method: "POST", body });
  toast(`Salary structure saved for #${f.employeeId}`);
});

$("#loadStructBtn").addEventListener("click", async () => {
  const form = $("#structForm");
  const id = form.employeeId.value;
  if (!id) return toast("Enter an employee ID first", true);
  try {
    const s = await api(`/api/payroll/structure/${id}`);
    ["basicSalary", "hra", "otherAllowance", "pf", "esi"].forEach((k) => (form[k].value = s[k] ?? 0));
    toast(`Loaded structure for #${id}`);
  } catch (err) { toast(err.message, true); }
});

// Toggle the manual "present days" field.
document.querySelectorAll("#calcForm [name=source]").forEach((r) =>
  r.addEventListener("change", () => {
    const manual = $("#calcForm [name=source]:checked").value === "manual";
    $("#presentWrap").hidden = !manual;
    $("#calcForm [name=presentDays]").required = manual;
  })
);

onSubmit("#calcForm", async (form) => {
  const f = formData(form);
  const { year, month } = splitMonth(f.month);
  const p = f.source === "manual"
    ? await api("/api/payroll/calculate", {
        method: "POST",
        query: { employeeId: f.empId, month, year, totalWorkingDays: f.totalWorkingDays, presentDays: f.presentDays },
      })
    : await api("/api/payroll/calculate-from-attendance", {
        method: "POST",
        query: { empId: f.empId, month, year, totalWorkingDays: f.totalWorkingDays },
      });

  // Name is nice-to-have; payroll itself only knows the ID.
  const emp = await api(`/v1/user/api/findbyid/${f.empId}`).catch(() => null);
  $("#slipSlot").innerHTML = renderSlip(p, emp);
  toast("Payslip printed");
});

function renderSlip(p, emp) {
  return `
    <div class="receipt">
      <h3>PAYSLIP</h3>
      <div class="sub">${MONTHS[p.month - 1].toUpperCase()} ${p.year} · NO. ${String(p.id ?? "").padStart(5, "0")}</div>
      <hr>
      <div class="line"><span>EMP</span><span>#${esc(p.employeeId)}</span></div>
      ${emp ? `<div class="line"><span>NAME</span><span>${esc(emp.empName)}</span></div>` : ""}
      <div class="line"><span>DAYS</span><span>${p.presentDays}/${p.totalWorkingDays}</span></div>
      <hr>
      <div class="line"><span>Gross</span><span>${money(p.grossSalary)}</span></div>
      <div class="line minus"><span>Absent ×${p.absentDays}</span><span>−${money(p.absentDeduction)}</span></div>
      <div class="line minus"><span>PF</span><span>−${money(p.pf)}</span></div>
      <div class="line minus"><span>ESI</span><span>−${money(p.esi)}</span></div>
      <hr>
      <div class="line total"><span>NET</span><span>${money(p.netSalary)}</span></div>
      <hr>
      <div class="sub">${p.calculatedAt ? new Date(p.calculatedAt).toLocaleString("en-GB") : ""}</div>
      <div class="sub">*** THANK YOU ***</div>
    </div>`;
}

onSubmit("#historyForm", async (form) => {
  const { empId } = formData(form);
  const rows = await api(`/api/payroll/history/${empId}`);
  const slot = $("#historySlot");
  if (!rows?.length) { slot.innerHTML = `<p class="hint">No payroll runs yet for #${esc(empId)}.</p>`; return; }
  rows.sort((a, b) => a.year - b.year || a.month - b.month);
  slot.innerHTML = `
    <table>
      <thead><tr><th>Month</th><th>Present</th><th>Absent</th><th>Gross</th><th>Deductions</th><th>Net</th></tr></thead>
      <tbody>${rows.map((p) => `
        <tr>
          <td>${MONTHS[p.month - 1]} ${p.year}</td>
          <td>${p.presentDays}/${p.totalWorkingDays}</td>
          <td>${p.absentDays}</td>
          <td>${money(p.grossSalary)}</td>
          <td>${money(Number(p.absentDeduction) + Number(p.pf) + Number(p.esi))}</td>
          <td class="net">${money(p.netSalary)}</td>
        </tr>`).join("")}
      </tbody>
    </table>`;
});
