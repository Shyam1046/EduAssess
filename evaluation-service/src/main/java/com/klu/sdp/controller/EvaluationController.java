package com.klu.sdp.controller;

import com.klu.sdp.model.Evaluation;
import com.klu.sdp.service.EvaluationService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/evaluations")
public class EvaluationController {

    private final EvaluationService evaluationService;

    public EvaluationController(EvaluationService evaluationService) {
        this.evaluationService = evaluationService;
    }

    @PostMapping
    public ResponseEntity<Evaluation> evaluate(
            @RequestBody Evaluation evaluation) {

        return ResponseEntity.ok(
                evaluationService.evaluateSubmission(evaluation)
        );
    }

    @GetMapping
    public ResponseEntity<List<Evaluation>> getAllEvaluations() {

        return ResponseEntity.ok(
                evaluationService.getAllEvaluations()
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<Evaluation> getEvaluation(
            @PathVariable Long id) {

        return ResponseEntity.ok(
                evaluationService.getEvaluationById(id)
        );
    }

    @GetMapping("/submission/{submissionId}")
    public ResponseEntity<Evaluation> getBySubmission(
            @PathVariable Long submissionId) {

        return ResponseEntity.ok(
                evaluationService
                        .getEvaluationBySubmissionId(submissionId)
        );
    }
}