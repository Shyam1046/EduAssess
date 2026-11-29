package com.klu.sdp.controller;

import com.klu.sdp.model.Exam;
import com.klu.sdp.service.ExamService;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/exams")
public class ExamController {

    private final ExamService examService;

    @Value("${local.server.port:${server.port}}")
    private String port;

    public ExamController(ExamService examService) {
        this.examService = examService;
    }

    @PostMapping
    public ResponseEntity<Exam> createExam(@RequestBody Exam exam) {
        return ResponseEntity.ok(
                examService.createExam(exam)
        );
    }

    @GetMapping
    public ResponseEntity<List<Exam>> getAllExams() {
        return ResponseEntity.ok(
                examService.getAllExams()
        );
    }

    // PUT THIS BEFORE /{id}
    @GetMapping("/instance")
    public ResponseEntity<String> getInstance() {
        return ResponseEntity.ok(
                "Request handled by Exam Service instance on port: "
                        + port
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<Exam> getExam(
            @PathVariable Long id) {
        return ResponseEntity.ok(
                examService.getExamById(id)
        );
    }

    @PutMapping("/{id}")
    public ResponseEntity<Exam> updateExam(
            @PathVariable Long id,
            @RequestBody Exam exam) {
        return ResponseEntity.ok(
                examService.updateExam(id, exam)
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<String> deleteExam(
            @PathVariable Long id) {

        examService.deleteExam(id);

        return ResponseEntity.ok(
                "Exam deleted successfully"
        );
    }
}