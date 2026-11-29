package com.klu.sdp.repository;

import com.klu.sdp.model.Question;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {

    List<Question> findByExamId(Long examId);

    void deleteByExamId(Long examId);
}
