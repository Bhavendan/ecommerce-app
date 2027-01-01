package org.example.ecommerceapp.config;

import org.example.ecommerceapp.entity.User;
import org.example.ecommerceapp.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

@Configuration
public class AdminSeeder {

    private static final Logger log = LoggerFactory.getLogger(AdminSeeder.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String adminEmail;
    private final String adminPassword;
    private final String adminName;

    @Autowired
    public AdminSeeder(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${ADMIN_EMAIL:}") String adminEmail,
            @Value("${ADMIN_PASSWORD:}") String adminPassword,
            @Value("${ADMIN_NAME:Admin}") String adminName) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
        this.adminName = adminName;
    }

    @Bean
    public CommandLineRunner createDefaultAdmin() {
        return args -> {
            String email = adminEmail == null ? "" : adminEmail.trim();
            String password = adminPassword == null ? "" : adminPassword;
            String name = (adminName == null || adminName.isBlank()) ? "Admin" : adminName.trim();

            if (email.isBlank() || password.isBlank()) {
                log.info("Default admin seeding skipped: set ADMIN_EMAIL and ADMIN_PASSWORD environment variables (e.g. in .env) to seed an initial ADMIN account.");
                return;
            }

            Optional<User> existingOpt = userRepository.findByEmail(email);
            if (existingOpt.isPresent()) {
                User existing = existingOpt.get();
                String existingRole = existing.getRole() == null ? "" : existing.getRole().trim().toUpperCase();
                if ("ADMIN".equals(existingRole) || "ROLE_ADMIN".equals(existingRole)) {
                    log.info("Default admin already exists for {}.", email);
                } else {
                    log.warn(
                            "Admin seeding skipped: user '{}' already exists with role '{}'.",
                            email,
                            existing.getRole()
                    );
                }
                return;
            }

            User admin = new User();
            admin.setName(name);
            admin.setEmail(email);
            admin.setPassword(passwordEncoder.encode(password));
            admin.setRole("ADMIN");

            userRepository.save(admin);
            log.info("Default admin '{}' created successfully.", email);
        };
    }
}
