package org.abes.hrmsdatabase.service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.NoSuchElementException;

import org.abes.hrmsdatabase.dto.MonthlyAttendanceResponse;
import org.abes.hrmsdatabase.model.Attendance;
import org.abes.hrmsdatabase.model.Employee;
import org.abes.hrmsdatabase.repository.AttendanceRepository;
import org.abes.hrmsdatabase.repository.EmployeeRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class AttendanceService {

    @Autowired
    private AttendanceRepository attendanceRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    public String markAttendance(Attendance attendance) {
        if (attendance.getEmployee() == null) {
            throw new IllegalArgumentException("Employee is required");
        }
        long empId = attendance.getEmployee().getEmpId();

        // FIX: earlier it said "success" even when the employee did not exist
        Employee employee = employeeRepository.findById(empId)
                .orElseThrow(() -> new NoSuchElementException("Employee " + empId + " not found"));

        if (attendance.getAttendancedate() == null) {
            attendance.setAttendancedate(LocalDate.now());
        }
        if (attendance.getInTime() != null && attendance.getOutTime() != null
                && attendance.getOutTime().isBefore(attendance.getInTime())) {
            throw new IllegalArgumentException("Out time cannot be before in time");
        }
        // FIX: block marking the same day twice (this check was commented out before)
        if (attendanceRepository.existsByEmployeeEmpIdAndAttendancedate(empId, attendance.getAttendancedate())) {
            throw new IllegalArgumentException("Attendance already marked for " + attendance.getAttendancedate());
        }

        attendance.setEmployee(employee); // attach the managed entity, not the partial JSON one
        attendanceRepository.save(attendance);
        return "Attendance marked successfully!!!";
    }

    public MonthlyAttendanceResponse getMonthlyAttendance(long empId, int month, int year) {
        if (month < 1 || month > 12) {
            throw new IllegalArgumentException("Invalid month");
        }

        YearMonth yearMonth = YearMonth.of(year, month);
        LocalDate startDate = yearMonth.atDay(1);
        LocalDate endDate = yearMonth.atEndOfMonth();

        Employee employee = employeeRepository.findById(empId)
                .orElseThrow(() -> new NoSuchElementException("Employee " + empId + " not found"));

        long presentDays = attendanceRepository.countPresentDays(empId, startDate, endDate);

        return new MonthlyAttendanceResponse(
                employee.getEmpId(),
                employee.getEmpName(),
                employee.getDesignation(),
                month,
                year,
                Math.toIntExact(presentDays));
    }
}
