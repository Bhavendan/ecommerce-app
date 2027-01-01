package org.example.ecommerceapp.config;

import org.example.ecommerceapp.entity.User;
import org.example.ecommerceapp.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdminSeederTest {

    @Mock
    private UserRepository userRepository;

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    @Test
    void skipsSeedingWhenEmailOrPasswordIsBlank() throws Exception {
        AdminSeeder blankEmailSeeder = new AdminSeeder(
                userRepository, passwordEncoder, "   ", "StrongPass123!", "Admin"
        );
        blankEmailSeeder.createDefaultAdmin().run();

        AdminSeeder blankPassSeeder = new AdminSeeder(
                userRepository, passwordEncoder, "admin@example.com", "", "Admin"
        );
        blankPassSeeder.createDefaultAdmin().run();

        verifyNoInteractions(userRepository);
    }

    @Test
    void createsEncodedAdminWhenConfiguredAndMissing() throws Exception {
        when(userRepository.findByEmail("admin@example.com")).thenReturn(Optional.empty());

        AdminSeeder seeder = new AdminSeeder(
                userRepository, passwordEncoder, "  admin@example.com  ", "AdminPass123!", "   "
        );
        seeder.createDefaultAdmin().run();

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());

        User saved = captor.getValue();
        assertEquals("admin@example.com", saved.getEmail());
        assertEquals("Admin", saved.getName());
        assertEquals("ADMIN", saved.getRole());
        assertTrue(passwordEncoder.matches("AdminPass123!", saved.getPassword()));
    }

    @Test
    void doesNotDuplicateOrPromoteExistingAccounts() throws Exception {
        User existingAdmin = new User();
        existingAdmin.setEmail("admin@example.com");
        existingAdmin.setRole("ADMIN");
        when(userRepository.findByEmail("admin@example.com")).thenReturn(Optional.of(existingAdmin));

        AdminSeeder seeder = new AdminSeeder(
                userRepository, passwordEncoder, "admin@example.com", "AdminPass123!", "Store Admin"
        );
        seeder.createDefaultAdmin().run();
        verify(userRepository, never()).save(any());

        User existingCustomer = new User();
        existingCustomer.setEmail("user@example.com");
        existingCustomer.setRole("USER");
        when(userRepository.findByEmail("user@example.com")).thenReturn(Optional.of(existingCustomer));

        AdminSeeder nonAdminSeeder = new AdminSeeder(
                userRepository, passwordEncoder, "user@example.com", "AdminPass123!", "Store Admin"
        );
        nonAdminSeeder.createDefaultAdmin().run();
        verify(userRepository, never()).save(any());
        assertEquals("USER", existingCustomer.getRole());
    }
}
