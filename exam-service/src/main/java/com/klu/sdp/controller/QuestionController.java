package com.klu.sdp.controller;

import com.klu.sdp.model.Question;
import com.klu.sdp.service.QuestionService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/exams/{examId}/questions")
public class QuestionController {

    private final QuestionService questionService;

    public QuestionController(QuestionService questionService) {
        this.questionService = questionService;
    }

    @PostMapping
    public ResponseEntity<Question> addQuestion(
            @PathVariable Long examId,
            @RequestBody Question question) {

        question.setExamId(examId);

        return ResponseEntity.ok(
                questionService.addQuestion(question)
        );
    }

    @GetMapping
    public ResponseEntity<List<Question>> getQuestions(
            @PathVariable Long examId) {

        return ResponseEntity.ok(
                questionService.getQuestionsByExam(examId)
        );
    }
}