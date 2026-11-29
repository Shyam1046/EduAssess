package com.klu.sdp.service;

import com.klu.sdp.model.Question;
import com.klu.sdp.repository.ExamRepository;
import com.klu.sdp.repository.QuestionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class QuestionService {

    private final QuestionRepository questionRepository;
    private final ExamRepository examRepository;

    public QuestionService(QuestionRepository questionRepository, ExamRepository examRepository) {
        this.questionRepository = questionRepository;
        this.examRepository = examRepository;
    }

    public Question addQuestion(Question question) {
        if (question.getExamId() == null || !examRepository.existsById(question.getExamId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Exam not found");
        }
        if (question.getCorrectAnswer() != null) {
            question.setCorrectAnswer(question.getCorrectAnswer().trim().toUpperCase());
        }
        return questionRepository.save(question);
    }

    public List<Question> getQuestionsByExam(Long examId) {
        return questionRepository.findByExamId(examId);
    }
}
