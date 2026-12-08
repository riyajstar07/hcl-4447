# HRMS Frontend: "Time Clock"

A small, framework-free frontend for the HRMS microservices. It's styled like an old office time clock: a glowing digital clock, ID badges, a punch card for attendance, and payslips that print like till receipts.

## Run it

```bash
# Demo mode: no MySQL, Eureka or Spring needed (in-memory fake data, employee 101 pre-seeded)
MOCK=1 node server.js

# Real mode: start Eureka (8761), attendance (8081), payroll (8082), gateway (8080), then
node server.js
```

Open http://localhost:5173. No `npm install` is needed because the server uses only built-in Node modules.
Environment variables: `PORT` (default 5173), `GATEWAY` (default `http://localhost:8080`).

## Files

```
hrmsFrontend/
├── server.js        static file server + proxy to the API gateway (+ MOCK switch)
├── mock.js          in-memory copy of the backend endpoints for demos
└── public/
    ├── index.html   three screens: People, Attendance, Payroll
    ├── styles.css   the "time clock" theme
    └── app.js       fetch calls + rendering (badge, punch card, payslip, history)
```

## How it was built

### 1. Reading the backend first
I went through every controller, entity and the gateway's `application.properties` to list what the UI could call. Everything goes through the **gateway on :8080**:

| Screen | Endpoint | Service |
|---|---|---|
| People: add | `POST /v1/user/api/addemp` | attendance |
| People: find | `GET /v1/user/api/findbyid/{id}` | attendance |
| Attendance: punch | `POST /v1/user/api/attendance/markattendance` | attendance |
| Attendance: month | `GET /v1/user/api/attendance/employee/{id}/monthly?month&year` | attendance |
| Payroll: structure | `POST/GET /api/payroll/structure[/{id}]` | payroll |
| Payroll: run | `POST /api/payroll/calculate` or `/calculate-from-attendance` | payroll (→ attendance via Feign) |
| Payroll: history | `GET /api/payroll/history/{id}` | payroll |

The form fields match the Java entities exactly. For example, the punch form sends
`{ employee: { empId }, attendancedate, inTime: "2026-12-07T09:30:00", ... }` because `Attendance` has a nested `Employee` and `LocalDateTime` fields.

### 2. Avoiding CORS with a tiny proxy
A browser page on :5173 calling :8080 directly would be blocked by CORS, because the gateway has no CORS config. Rather than change the Spring code, `server.js` serves the page **and** forwards any `/v1/**` or `/api/**` request to the gateway. To the browser, everything comes from one origin, so CORS never applies. The page's own code only uses relative URLs like `fetch("/api/payroll/history/101")`.

### 3. Plain HTML/CSS/JS
There's no React or build step. Each screen is a `<section>`, and the side tabs toggle which one is visible. `app.js` has:
- one `api()` helper that wraps `fetch`, parses JSON or plain text (some endpoints return strings), and turns errors into readable messages;
- one `onSubmit()` helper so every form gets `preventDefault` and error toasts for free;
- small `render…()` functions that return HTML strings. User data is passed through `esc()` so names can't inject HTML.

### 4. What makes it different
- **Live clock** in the sidebar, styled like an amber LED display.
- **ID badge**: the employee lookup renders a tilted lanyard badge with initials and a decorative barcode generated from the ID digits. The password field returned by the API is never shown.
- **Punch card**: monthly attendance shows one hole per day of the month, and the punched holes animate in. The API returns only a *count*, so holes are filled in order as a tally, not on the actual dates.
- **Receipt payslip**: payroll results "print" downward on a receipt with a zig-zag torn edge (a CSS `mask`), with deductions in red.
- **Gateway light**: a status dot pings the gateway every 15 s.

### 5. Demo mode
`mock.js` copies the backend's rules, including "already calculated for this month", "structure already exists" and the same salary formula. That lets you show the UI without starting MySQL and four Spring apps. Delete it if you don't need it.

## Backend fixes made

| # | Service | Problem | Fix |
|---|---|---|---|
| 1 | attendance | `markattendance` said "success" for an unknown employee | Returns **404 "Employee X not found"** |
| 2 | attendance | The same day could be punched many times (check was commented out) | Enabled the check as `existsByEmployeeEmpIdAndAttendancedate` → **400** |
| 3 | attendance | `addemp` with an existing ID silently **overwrote** that employee | **400 "already exists"**; also checks name, positive ID and duplicate email |
| 4 | attendance | `findbyid` returned an empty 200 when not found | **404** with a message |
| 5 | attendance | `/login` was an empty stub returning `""` | Checks ID + password via `EmployeeService.loginById` |
| 6 | attendance | `@CrossOrigin("http://localhost:5173/")` had a trailing slash, so it never matched | Trailing slash removed |
| 7 | attendance | `Attendance.getAttendanceId()` returned `long`, which throws a NullPointerException on unsaved rows | Changed to `Long` |
| 8 | payroll | Config typo `euruka.client...` | `eureka.client...` |
| 9 | payroll | A NULL HRA/PF/ESI caused a NullPointerException during calculation | Treated as 0 |
| 10 | payroll | A structure could be saved without a basic salary | **400 "Basic salary must be greater than 0"** |
| 11 | payroll | Attendance-service errors through Feign became a 500 | 404 → "Employee not found…", otherwise **502** |
| 12 | both | Every error was a 500 with a stack trace | New `ApiExceptionHandler` returns JSON `{status, error, message}` with 400/404 |
| 13 | all | Spring hid error messages | `server.error.include-message=always` |
| 14 | gateway | `spring-cloud-starter-loadbalancer` was inside `<dependencyManagement>`, so it was never added | Moved to `<dependencies>`; also removed a duplicate `defaultZone` line |

All four services compile with `./mvnw compile`.

### ⚠️ Port 8080 clash
An **old Eureka server** from the deleted `hrms_microservices/hrmsEurekaServer` folder was running on **port 8080** from IntelliJ. That blocks the API gateway from starting. Stop it before running.

### Start order
1. `hrmsEurekaServer` (8761)
2. `hrmsAttendance` (8081)
3. `hrmsPayroll` (8082), which needs MySQL running
4. `hrmsapigateway` (8080)
5. `node hrmsFrontend/server.js` → http://localhost:5173
