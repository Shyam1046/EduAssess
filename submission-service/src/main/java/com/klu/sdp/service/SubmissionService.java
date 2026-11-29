package com.klu.sdp.service;

import com.klu.sdp.client.EvaluationClient;
import com.klu.sdp.client.ExamClient;
import com.klu.sdp.model.EvaluationRequest;
import com.klu.sdp.model.ExamQuestionDto;
import com.klu.sdp.model.Submission;
import com.klu.sdp.repository.SubmissionRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.json.JsonParserFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class SubmissionService {

    private static final Logger log = LoggerFactory.getLogger(SubmissionService.class);

    private final SubmissionRepository submissionRepository;
    private final EvaluationClient evaluationClient;
    private final ExamClient examClient;

    public SubmissionService(
            SubmissionRepository submissionRepository,
            EvaluationClient evaluationClient,
            ExamClient examClient) {
        this.submissionRepository = submissionRepository;
        this.evaluationClient = evaluationClient;
        this.examClient = examClient;
    }

    public Submission createSubmission(Submission submission) {
        if (submission.getExamId() == null || submission.getStudentId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "examId and studentId are required");
        }

        if (submissionRepository.findByExamIdAndStudentId(submission.getExamId(), submission.getStudentId()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You have already submitted this examination.");
        }

        submission.setSubmissionId(null);
        submission.setVersion(0L);
        submission.setStatus("SUBMITTED");
        submission.setSubmittedAt(LocalDateTime.now());

        Submission savedSubmission = submissionRepository.save(submission);

        EvaluationRequest request = buildEvaluationRequest(savedSubmission);
        try {
            evaluationClient.evaluate(request);
            savedSubmission.setStatus("EVALUATED");
            savedSubmission = submissionRepository.save(savedSubmission);
        } catch (Exception ex) {
            // Keep the saved submission intact if evaluation-service is temporarily unavailable.
            log.warn("Evaluation service call failed for submission {}: {}", savedSubmission.getSubmissionId(), ex.getMessage());
            savedSubmission.setStatus("PENDING_EVALUATION");
            savedSubmission = submissionRepository.save(savedSubmission);
        }

        return savedSubmission;
    }

    private EvaluationRequest buildEvaluationRequest(Submission submission) {
        EvaluationRequest request = new EvaluationRequest();
        request.setSubmissionId(submission.getSubmissionId());
        request.setExamId(submission.getExamId());
        request.setStudentId(submission.getStudentId());

        List<ExamQuestionDto> questions;
        try {
            questions = examClient.getQuestions(submission.getExamId());
        } catch (Exception ex) {
            log.warn("Could not fetch questions for exam {} during grading: {}", submission.getExamId(), ex.getMessage());
            questions = Collections.emptyList();
        }

        Map<String, String> submittedAnswers = parseSubmittedAnswers(submission.getAnswers());

        int earned = 0;
        int totalMarks = 0;
        int correct = 0;
        int wrong = 0;
        int unanswered = 0;

        for (ExamQuestionDto q : questions) {
            int marks = q.getMarks() != null ? q.getMarks() : 0;
            totalMarks += marks;

            String given = q.getQuestionId() != null ? submittedAnswers.get(String.valueOf(q.getQuestionId())) : null;
            if (given == null || given.isBlank()) {
                unanswered++;
                continue;
            }

            String expected = q.getCorrectAnswer() != null ? q.getCorrectAnswer().trim() : "";
            if (!expected.isEmpty() && given.trim().equalsIgnoreCase(expected)) {
                correct++;
                earned += marks;
            } else {
                wrong++;
            }
        }

        request.setScore(earned);
        if (!questions.isEmpty()) {
            request.setTotalMarks(totalMarks);
            request.setCorrectCount(correct);
            request.setWrongCount(wrong);
            request.setUnansweredCount(unanswered);
            if (totalMarks > 0) {
                request.setPercentage(Math.round((earned * 10000.0) / totalMarks) / 100.0);
            }
        }
        return request;
    }

    private Map<String, String> parseSubmittedAnswers(String raw) {
        if (raw == null || raw.isBlank()) {
            return Collections.emptyMap();
        }
        try {
            Map<String, Object> parsed = JsonParserFactory.getJsonParser().parseMap(raw);
            Object nested = parsed.get("answers");
            Map<?, ?> source = (nested instanceof Map<?, ?> m) ? m : parsed;

            Map<String, String> result = new HashMap<>();
            for (Map.Entry<?, ?> entry : source.entrySet()) {
                if (entry.getKey() != null && entry.getValue() != null) {
                    result.put(String.valueOf(entry.getKey()), String.valueOf(entry.getValue()));
                }
            }
            return result;
        } catch (Exception ex) {
            log.warn("Could not parse submission answers JSON: {}", ex.getMessage());
            return Collections.emptyMap();
        }
    }

    public List<Submission> getAllSubmissions() {
        return submissionRepository.findAll();
    }

    public Submission getSubmissionById(Long id) {
        return submissionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Submission not found"));
    }

    public List<Submission> getSubmissionsByExam(Long examId) {
        return submissionRepository.findByExamId(examId);
    }

    public List<Submission> getSubmissionsByStudent(Long studentId) {
        return submissionRepository.findByStudentId(studentId);
    }
}
