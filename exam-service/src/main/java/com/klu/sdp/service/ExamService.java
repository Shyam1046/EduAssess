package com.klu.sdp.service;

import com.klu.sdp.model.Exam;
import com.klu.sdp.repository.ExamRepository;
import com.klu.sdp.repository.QuestionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class ExamService {

    private final ExamRepository examRepository;
    private final QuestionRepository questionRepository;

    public ExamService(ExamRepository examRepository, QuestionRepository questionRepository) {
        this.examRepository = examRepository;
        this.questionRepository = questionRepository;
    }

    public Exam createExam(Exam exam) {
        return examRepository.save(exam);
    }

    public List<Exam> getAllExams() {
        return examRepository.findAll();
    }

    public Exam getExamById(Long id) {
        return examRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Exam not found"));
    }

    public Exam updateExam(Long id, Exam exam) {
        Exam existing = getExamById(id);

        existing.setTitle(exam.getTitle());
        existing.setDuration(exam.getDuration());
        existing.setTotalMarks(exam.getTotalMarks());

        return examRepository.save(existing);
    }

    @Transactional
    public void deleteExam(Long id) {
        if (!examRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Exam not found");
        }
        // Delete child questions first to satisfy the question.exam_id foreign key constraint.
        questionRepository.deleteByExamId(id);
        examRepository.deleteById(id);
    }
}
