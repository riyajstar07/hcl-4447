package org.abes.hrmsdatabase.controller;

import java.util.NoSuchElementException;

import org.abes.hrmsdatabase.model.Employee;
import org.abes.hrmsdatabase.service.EmployeeService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

@RestController
@CrossOrigin("http://localhost:5173") // FIX: trailing "/" never matches a browser Origin
@RequestMapping("/v1/user/api")
public class EmployeeController {

    @Autowired
    private EmployeeService employeeService;

    @GetMapping("/")
    public String msg() {
        return "<h2>Welcome to Sptinboot App development</h2>";
    }

    @PostMapping("/addemp")
    public String addnewEmployee(@RequestBody Employee emp) {
        return employeeService.createNewEmployee(emp);
    }

    // FIX: was an empty stub that always returned ""
    @PostMapping("/login")
    public String login(@RequestParam long empid, @RequestParam String password) {
        return employeeService.loginById(empid, password);
    }

    @GetMapping("/findbyid/{empid}") // FIX: missing leading "/"
    public Employee getEmpById(@PathVariable long empid) {
        Employee emp = employeeService.getEmployeeById(empid);
        if (emp == null) {
            throw new NoSuchElementException("Employee " + empid + " not found");
        }
        return emp;
    }
}
