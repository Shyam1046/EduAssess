package com.klu.sdp.client;

import com.klu.sdp.model.ExamQuestionDto;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

import java.util.List;

@FeignClient(name = "EXAM-SERVICE")
public interface ExamClient {

    @GetMapping("/exams/{examId}/questions")
    List<ExamQuestionDto> getQuestions(@PathVariable("examId") Long examId);
}
