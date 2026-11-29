package com.klu.sdp.config;

import com.klu.sdp.model.User;
import com.klu.sdp.repository.UserRepository;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;

@Configuration
public class DataInitializer {

    private record SeedUser(String username, String rawPassword, String role, String fullName, String email) {}

    @Bean
    public CommandLineRunner seedUsers(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        return args -> {
            List<SeedUser> defaults = List.of(
                    new SeedUser("admin", "admin123", "ADMIN", "System Admin", "admin@eduassess.local"),
                    new SeedUser("student", "student123", "STUDENT", "Demo Student", "student@eduassess.local"),
                    new SeedUser("student1", "pass123", "STUDENT", "Aarav Sharma", "student1@eduassess.local"),
                    new SeedUser("student2", "pass123", "STUDENT", "Priya Patel", "student2@eduassess.local"),
                    new SeedUser("student3", "pass123", "STUDENT", "Rohan Verma", "student3@eduassess.local"),
                    new SeedUser("alice", "alice123", "STUDENT", "Alice Johnson", "alice@eduassess.local"),
                    new SeedUser("bob", "bob123", "STUDENT", "Bob Williams", "bob@eduassess.local")
            );

            for (SeedUser seed : defaults) {
                if (!userRepository.existsByUsername(seed.username())) {
                    userRepository.save(new User(
                            seed.username(),
                            passwordEncoder.encode(seed.rawPassword()),
                            seed.role(),
                            seed.fullName(),
                            seed.email()
                    ));
                }
            }
        };
    }
}
