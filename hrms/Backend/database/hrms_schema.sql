-- =====================================================================
--  HRMS databases for MySQL Workbench
--  Open in Workbench -> File > Open SQL Script -> run with ⚡ (Ctrl/Cmd+Shift+Enter)
--
--  Safe to re-run: uses IF NOT EXISTS / INSERT IGNORE, so existing data is kept.
--  Table and column names match what Spring/Hibernate expects, so the
--  services work with these tables as-is (ddl-auto=update changes nothing).
-- =====================================================================


-- ---------------------------------------------------------------------
--  1) abeshclhrms  — used by hrmsAttendance (port 8081)
-- ---------------------------------------------------------------------
CREATE DATABASE IF NOT EXISTS abeshclhrms
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE abeshclhrms;

-- Employee.java
CREATE TABLE IF NOT EXISTS employee (
  emp_id       BIGINT       NOT NULL,             -- manual ID (no auto increment in the entity)
  emp_name     VARCHAR(255),
  email        VARCHAR(255),
  password     VARCHAR(255),
  designation  VARCHAR(255),
  stack        VARCHAR(255),
  PRIMARY KEY (emp_id),
  UNIQUE KEY uk_employee_email (email)
) ENGINE = InnoDB;

-- Attendance.java  (@Entity(name="attendance"))
CREATE TABLE IF NOT EXISTS attendance (
  attendanceid    BIGINT      NOT NULL AUTO_INCREMENT,
  empid           BIGINT,                          -- @JoinColumn(name="empid")
  attendancedate  DATE        NOT NULL,
  in_time         DATETIME(6),
  out_time        DATETIME(6),
  comment         VARCHAR(255),
  PRIMARY KEY (attendanceid),
  UNIQUE KEY uk_attendance_emp_day (empid, attendancedate),   -- one punch per employee per day
  CONSTRAINT fk_attendance_employee
    FOREIGN KEY (empid) REFERENCES employee (emp_id)
    ON DELETE CASCADE
) ENGINE = InnoDB;

-- Sample data (test values)
INSERT IGNORE INTO employee (emp_id, emp_name, email, password, designation, stack) VALUES
  (101, 'Aarav Sharma', 'aarav@hcl.com', 'pass123', 'Software Engineer', 'Java'),
  (102, 'Diya Verma',   'diya@hcl.com',  'pass123', 'Frontend Developer', 'React'),
  (103, 'Kabir Singh',  'kabir@hcl.com', 'pass123', 'QA Engineer', 'Selenium');

INSERT IGNORE INTO attendance (empid, attendancedate, in_time, out_time, comment) VALUES
  (101, '2026-12-01', '2026-12-01 09:30:00', '2026-12-01 18:00:00', NULL),
  (101, '2026-12-02', '2026-12-02 09:25:00', '2026-12-02 18:10:00', NULL),
  (101, '2026-12-03', '2026-12-03 09:40:00', '2026-12-03 17:55:00', 'Late start'),
  (102, '2026-12-01', '2026-12-01 10:00:00', '2026-12-01 19:00:00', NULL),
  (102, '2026-12-02', '2026-12-02 09:50:00', '2026-12-02 18:30:00', NULL);

-- Handy view: present days per employee per month (same count the API returns)
CREATE OR REPLACE VIEW v_monthly_attendance AS
SELECT e.emp_id,
       e.emp_name,
       e.designation,
       YEAR(a.attendancedate)  AS year,
       MONTH(a.attendancedate) AS month,
       COUNT(DISTINCT a.attendancedate) AS present_days
FROM employee e
JOIN attendance a ON a.empid = e.emp_id
GROUP BY e.emp_id, e.emp_name, e.designation, YEAR(a.attendancedate), MONTH(a.attendancedate);


-- ---------------------------------------------------------------------
--  2) hrms_payroll  — used by hrmsPayroll (port 8082)
-- ---------------------------------------------------------------------
CREATE DATABASE IF NOT EXISTS hrms_payroll
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE hrms_payroll;

-- SalaryStructure.java  (@Table(name="salary_structure"))
CREATE TABLE IF NOT EXISTS salary_structure (
  id               BIGINT         NOT NULL AUTO_INCREMENT,
  employee_id      BIGINT         NOT NULL,
  basic_salary     DECIMAL(12,2)  NOT NULL,
  hra              DECIMAL(12,2),
  other_allowance  DECIMAL(12,2),
  pf               DECIMAL(12,2),
  esi              DECIMAL(12,2),
  PRIMARY KEY (id),
  UNIQUE KEY uk_salary_structure_employee (employee_id)
) ENGINE = InnoDB;

-- Payroll.java  (@Table(name="payroll"), unique employee_id+month+year)
CREATE TABLE IF NOT EXISTS payroll (
  id                  BIGINT         NOT NULL AUTO_INCREMENT,
  employee_id         BIGINT         NOT NULL,
  `month`             INT            NOT NULL,
  `year`              INT            NOT NULL,
  total_working_days  INT            NOT NULL,
  present_days        INT            NOT NULL,
  absent_days         INT            NOT NULL,
  gross_salary        DECIMAL(12,2),
  absent_deduction    DECIMAL(12,2),
  pf                  DECIMAL(12,2),
  esi                 DECIMAL(12,2),
  net_salary          DECIMAL(12,2),
  calculated_at       DATETIME(6),
  PRIMARY KEY (id),
  UNIQUE KEY uk_payroll_emp_month_year (employee_id, `month`, `year`)
) ENGINE = InnoDB;
-- Note: no foreign key to employee — it lives in the other database (separate microservice).

-- Sample salary structures (match employees 101–103 above)
INSERT IGNORE INTO salary_structure (employee_id, basic_salary, hra, other_allowance, pf, esi) VALUES
  (101, 30000.00, 12000.00, 5000.00, 1800.00, 400.00),
  (102, 28000.00, 11200.00, 4000.00, 1680.00, 350.00),
  (103, 25000.00, 10000.00, 3000.00, 1500.00, 300.00);


-- ---------------------------------------------------------------------
--  Quick checks
-- ---------------------------------------------------------------------
SELECT * FROM abeshclhrms.employee;
SELECT * FROM abeshclhrms.v_monthly_attendance;
SELECT * FROM hrms_payroll.salary_structure;
