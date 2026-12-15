package org.example.ecommerceapp.security;

import org.example.ecommerceapp.dto.LoginRequest;
import org.example.ecommerceapp.dto.UserDto;
import org.example.ecommerceapp.entity.User;
import org.example.ecommerceapp.repository.UserRepository;
import org.example.ecommerceapp.serviceIMPL.JWTService;
import org.example.ecommerceapp.serviceIMPL.UserServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceSecurityTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private AuthenticationManager authenticationManager;

    private PasswordEncoder passwordEncoder;
    private JWTService jwtService;
    private UserServiceImpl userService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        jwtService = new JWTService("phase1-unit-test-secret-key-at-least-32-bytes", 3600000);
        userService = new UserServiceImpl(userRepository, passwordEncoder, authenticationManager, jwtService);
    }

    @Test
    void createUserAlwaysAssignsUserRoleAndIgnoresClientRole() {
        UserDto dto = new UserDto();
        dto.setName("Attacker");
        dto.setEmail("attacker@example.com");
        dto.setPassword("PlainPass123!");
        dto.setRole("ADMIN");

        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            saved.setId(42L);
            return saved;
        });

        UserDto result = userService.createUser(dto);

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User persisted = captor.getValue();

        assertEquals("USER", persisted.getRole());
        assertEquals("USER", result.getRole());
        assertNull(result.getPassword());
        assertTrue(passwordEncoder.matches("PlainPass123!", persisted.getPassword()));
    }

    @Test
    void verifyUserEmbedsActualDatabaseRoleInJwt() {
        User admin = new User();
        admin.setId(1L);
        admin.setEmail("admin@example.com");
        admin.setPassword("hashed");
        admin.setRole("ADMIN");

        LoginRequest request = new LoginRequest();
        request.setEmail("admin@example.com");
        request.setPassword("Secret123!");

        Authentication auth = new UsernamePasswordAuthenticationToken("admin@example.com", null);
        when(authenticationManager.authenticate(any())).thenReturn(auth);
        when(userRepository.findByEmail("admin@example.com")).thenReturn(Optional.of(admin));

        String token = userService.verifyUser(request);

        assertTrue(jwtService.validateToken(token));
        assertEquals("admin@example.com", jwtService.extractUsername(token));
        assertEquals("ADMIN", jwtService.extractRole(token));
    }
}
