// In-memory stand-in for the Spring services (used only when MOCK=1).
// It mirrors the real endpoints and their rules so the UI behaves the same.

const employees = new Map([
  [101, { empId: 101, empName: "Aarav Sharma", email: "aarav@hcl.com", password: "x", designation: "Software Engineer", stack: "Java" }],
]);
const attendance = []; // { empId, date }
const structures = new Map([[101, { employeeId: 101, basicSalary: 30000, hra: 12000, otherAllowance: 5000, pf: 1800, esi: 400 }]]);
const payrolls = [];

const send = (res, code, body) => {
  res.writeHead(code, { "Content-Type": typeof body === "string" ? "text/plain" : "application/json" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
};
const fail = (res, msg, code = 400) => send(res, code, { status: code, error: code === 404 ? "Not Found" : "Bad Request", message: msg });

function presentDays(empId, month, year) {
  const days = new Set(
    attendance
      .filter((a) => a.empId === empId)
      .map((a) => a.date)
      .filter((d) => { const [y, m] = d.split("-").map(Number); return y === year && m === month; })
  );
  return days.size;
}

function calculate(res, empId, month, year, total, present) {
  if (month < 1 || month > 12) return fail(res, "Invalid month");
  if (total <= 0 || present < 0 || present > total) return fail(res, "Invalid attendance details");
  if (payrolls.some((p) => p.employeeId === empId && p.month === month && p.year === year))
    return fail(res, "Payroll already calculated for this month");
  const s = structures.get(empId);
  if (!s) return fail(res, `Salary structure not found for employee ${empId}`, 404);
  const gross = s.basicSalary + s.hra + s.otherAllowance;
  const perDay = Math.round((gross / total) * 100) / 100;
  const absent = total - present;
  const deduction = perDay * absent;
  const net = gross - deduction - s.pf - s.esi;
  const p = {
    id: payrolls.length + 1, employeeId: empId, month, year, totalWorkingDays: total, presentDays: present,
    absentDays: absent, grossSalary: gross, absentDeduction: deduction, pf: s.pf, esi: s.esi, netSalary: net,
    calculatedAt: new Date().toISOString(),
  };
  payrolls.push(p);
  send(res, 200, p);
}

module.exports = function mock(req, res) {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const url = new URL(req.url, "http://x");
    const q = Object.fromEntries(url.searchParams);
    const body = raw ? JSON.parse(raw) : {};
    const p = url.pathname;
    let m;

    if (p === "/v1/user/api/") return send(res, 200, "<h2>Welcome to Sptinboot App development</h2>");
    if (req.method === "POST" && p === "/v1/user/api/addemp") {
      if (employees.has(Number(body.empId))) return fail(res, `Employee ID ${body.empId} already exists`);
      employees.set(Number(body.empId), { ...body, empId: Number(body.empId) });
      return send(res, 200, "Employee is addedd successfully");
    }
    if ((m = p.match(/^\/v1\/user\/api\/findbyid\/(\d+)$/))) {
      const e = employees.get(Number(m[1]));
      return e ? send(res, 200, e) : fail(res, `Employee ${m[1]} not found`, 404);
    }
    if (req.method === "POST" && p === "/v1/user/api/attendance/markattendance") {
      const id = Number(body.employee?.empId);
      if (!employees.has(id)) return fail(res, `Employee ${id} not found`, 404);
      if (attendance.some((a) => a.empId === id && a.date === body.attendancedate))
        return fail(res, `Attendance already marked for ${body.attendancedate}`);
      attendance.push({ empId: id, date: body.attendancedate });
      return send(res, 200, "Attendance marked successfully!!!");
    }
    if ((m = p.match(/^\/v1\/user\/api\/attendance\/employee\/(\d+)\/monthly$/))) {
      const e = employees.get(Number(m[1]));
      if (!e) return fail(res, `Employee ${m[1]} not found`, 404);
      const month = Number(q.month), year = Number(q.year);
      return send(res, 200, { empId: e.empId, empName: e.empName, designation: e.designation, month, year, presentDays: presentDays(e.empId, month, year) });
    }
    if (req.method === "POST" && p === "/api/payroll/structure") {
      const id = Number(body.employeeId);
      if (structures.has(id)) return fail(res, "Salary structure already exists");
      const s = { employeeId: id, ...Object.fromEntries(["basicSalary", "hra", "otherAllowance", "pf", "esi"].map((k) => [k, Number(body[k]) || 0])) };
      structures.set(id, s);
      return send(res, 200, s);
    }
    if ((m = p.match(/^\/api\/payroll\/structure\/(\d+)$/))) {
      const s = structures.get(Number(m[1]));
      return s ? send(res, 200, s) : fail(res, `Salary structure not found for employee ${m[1]}`, 404);
    }
    if ((m = p.match(/^\/api\/payroll\/history\/(\d+)$/)))
      return send(res, 200, payrolls.filter((x) => x.employeeId === Number(m[1])));
    if (req.method === "POST" && p === "/api/payroll/calculate")
      return calculate(res, Number(q.employeeId), Number(q.month), Number(q.year), Number(q.totalWorkingDays), Number(q.presentDays));
    if (req.method === "POST" && p === "/api/payroll/calculate-from-attendance") {
      const id = Number(q.empId), month = Number(q.month), year = Number(q.year);
      if (!employees.has(id)) return fail(res, "Employee not found in attendance service", 404);
      return calculate(res, id, month, year, Number(q.totalWorkingDays), presentDays(id, month, year));
    }
    send(res, 404, { error: "No mock for " + p });
  });
};
