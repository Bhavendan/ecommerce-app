package org.example.ecommerceapp.security;

import org.example.ecommerceapp.serviceIMPL.JWTService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class JWTServiceTest {

    private static final String TEST_SECRET = "phase1-unit-test-secret-key-at-least-32-bytes";

    @Test
    void constructorRejectsMissingOrShortSecret() {
        assertThrows(IllegalStateException.class, () -> new JWTService("", 3600000));
        assertThrows(IllegalStateException.class, () -> new JWTService("too-short", 3600000));
    }

    @Test
    void generateTokenIncludesSubjectAndNormalizedRole() {
        JWTService jwtService = new JWTService(TEST_SECRET, 3600000);

        String adminToken = jwtService.generateToken("admin@example.com", "ROLE_ADMIN");
        assertTrue(jwtService.validateToken(adminToken));
        assertEquals("admin@example.com", jwtService.extractUsername(adminToken));
        assertEquals("ADMIN", jwtService.extractRole(adminToken));

        String userToken = jwtService.generateToken("user@example.com", "user");
        assertTrue(jwtService.validateToken(userToken));
        assertEquals("user@example.com", jwtService.extractUsername(userToken));
        assertEquals("USER", jwtService.extractRole(userToken));
    }

    @Test
    void validateTokenRejectsExpiredMalformedAndTamperedTokens() {
        JWTService expiredService = new JWTService(TEST_SECRET, -1000);
        String expiredToken = expiredService.generateToken("user@example.com", "USER");

        JWTService jwtService = new JWTService(TEST_SECRET, 3600000);
        assertFalse(jwtService.validateToken(expiredToken));
        assertNull(jwtService.extractUsername(expiredToken));

        assertFalse(jwtService.validateToken("not.a.valid.jwt"));
        assertFalse(jwtService.validateToken(""));
        assertFalse(jwtService.validateToken(null));

        String validToken = jwtService.generateToken("user@example.com", "USER");
        String[] parts = validToken.split("\\.");
        String tamperedToken = parts[0] + "." + parts[1] + ".tamperedsignature";
        assertFalse(jwtService.validateToken(tamperedToken));
        assertNull(jwtService.extractUsername(tamperedToken));
    }
}
