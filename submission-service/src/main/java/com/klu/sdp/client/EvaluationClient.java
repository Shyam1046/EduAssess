package com.klu.sdp.client;

import com.klu.sdp.model.EvaluationRequest;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

@FeignClient(name = "EVALUATION-SERVICE")
public interface EvaluationClient {

    @PostMapping("/evaluations")
    Object evaluate(@RequestBody EvaluationRequest request);
}