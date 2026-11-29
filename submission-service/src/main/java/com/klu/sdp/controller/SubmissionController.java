package com.klu.sdp.controller;

import com.klu.sdp.model.Submission;
import com.klu.sdp.service.SubmissionService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/submissions")
public class SubmissionController {

    private final SubmissionService submissionService;

    public SubmissionController(SubmissionService submissionService) {
        this.submissionService = submissionService;
    }

    @PostMapping
    public ResponseEntity<Submission> createSubmission(
            @RequestBody Submission submission) {

        return ResponseEntity.ok(
                submissionService.createSubmission(submission)
        );
    }

    @GetMapping
    public ResponseEntity<List<Submission>> getAllSubmissions() {

        return ResponseEntity.ok(
                submissionService.getAllSubmissions()
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<Submission> getSubmission(
            @PathVariable Long id) {

        return ResponseEntity.ok(
                submissionService.getSubmissionById(id)
        );
    }

    @GetMapping("/exam/{examId}")
    public ResponseEntity<List<Submission>> getByExam(
            @PathVariable Long examId) {

        return ResponseEntity.ok(
                submissionService.getSubmissionsByExam(examId)
        );
    }

    @GetMapping("/student/{studentId}")
    public ResponseEntity<List<Submission>> getByStudent(
            @PathVariable Long studentId) {

        return ResponseEntity.ok(
                submissionService.getSubmissionsByStudent(studentId)
        );
    }
}