package com.klu.sdp.controller;

import com.klu.sdp.dto.LoginRequest;
import com.klu.sdp.dto.LoginResponse;
import com.klu.sdp.dto.RegisterRequest;
import com.klu.sdp.jwt.JwtService;
import com.klu.sdp.model.User;
import com.klu.sdp.repository.UserRepository;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthController(
            JwtService jwtService,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
            @RequestBody LoginRequest request) {

        if (request.getUsername() == null || request.getPassword() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        return userRepository.findByUsername(request.getUsername().trim())
                .filter(User::isEnabled)
                .filter(user -> passwordEncoder.matches(request.getPassword(), user.getPassword()))
                .map(user -> {
                    Long studentId = "STUDENT".equalsIgnoreCase(user.getRole()) ? user.getId() : null;
                    String token = jwtService.generateToken(user.getUsername(), user.getRole(), studentId);
                    return ResponseEntity.ok(new LoginResponse(token));
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED).build());
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(
            @Valid @RequestBody RegisterRequest request) {

        String username = request.getUsername().trim();
        if (userRepository.existsByUsername(username)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Username already exists"));
        }

        User user = new User(
                username,
                passwordEncoder.encode(request.getPassword()),
                "STUDENT",
                request.getFullName(),
                request.getEmail()
        );
        User saved = userRepository.save(user);
        String token = jwtService.generateToken(saved.getUsername(), saved.getRole(), saved.getId());

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of(
                        "token", token,
                        "id", saved.getId(),
                        "username", saved.getUsername(),
                        "role", saved.getRole()
                ));
    }
}
