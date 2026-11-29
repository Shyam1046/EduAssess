package com.klu.sdp.service;

import com.klu.sdp.model.Evaluation;
import com.klu.sdp.repository.EvaluationRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class EvaluationService {

    private final EvaluationRepository evaluationRepository;

    public EvaluationService(EvaluationRepository evaluationRepository) {
        this.evaluationRepository = evaluationRepository;
    }

    public Evaluation evaluateSubmission(Evaluation incoming) {
        if (incoming.getSubmissionId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "submissionId is required");
        }

        // Upsert by submissionId so retries don't violate idx_eval_submission_id.
        Evaluation target = evaluationRepository.findBySubmissionId(incoming.getSubmissionId())
                .orElseGet(Evaluation::new);

        int score = incoming.getScore() != null ? incoming.getScore() : 0;
        Integer totalMarks = incoming.getTotalMarks();

        Double percentage = incoming.getPercentage();
        if (percentage == null && totalMarks != null && totalMarks > 0) {
            percentage = Math.round((score * 10000.0) / totalMarks) / 100.0;
        }

        boolean passed = (totalMarks != null && totalMarks > 0)
                ? (percentage != null && percentage >= 40.0)
                : (score >= 40);

        target.setSubmissionId(incoming.getSubmissionId());
        target.setExamId(incoming.getExamId());
        target.setStudentId(incoming.getStudentId());
        target.setScore(score);
        target.setTotalMarks(totalMarks);
        target.setCorrectCount(incoming.getCorrectCount());
        target.setWrongCount(incoming.getWrongCount());
        target.setUnansweredCount(incoming.getUnansweredCount());
        target.setPercentage(percentage);
        target.setResultStatus(passed ? "PASS" : "FAIL");
        target.setEvaluatedAt(LocalDateTime.now());

        return evaluationRepository.save(target);
    }

    public List<Evaluation> getAllEvaluations() {
        return evaluationRepository.findAll();
    }

    public Evaluation getEvaluationById(Long id) {
        return evaluationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Evaluation not found"));
    }

    public Evaluation getEvaluationBySubmissionId(Long submissionId) {
        return evaluationRepository.findBySubmissionId(submissionId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Evaluation not found for submission"));
    }
}
