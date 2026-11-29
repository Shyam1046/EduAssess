package com.klu.sdp.repository;

import com.klu.sdp.model.Submission;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SubmissionRepository extends JpaRepository<Submission, Long> {

    List<Submission> findByExamId(Long examId);

    List<Submission> findByStudentId(Long studentId);

    Optional<Submission> findByExamIdAndStudentId(Long examId, Long studentId);
}
