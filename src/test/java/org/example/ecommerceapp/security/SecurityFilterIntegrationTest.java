package org.example.ecommerceapp.security;

import org.example.ecommerceapp.entity.User;
import org.example.ecommerceapp.repository.InventoryRepository;
import org.example.ecommerceapp.repository.OrderRepository;
import org.example.ecommerceapp.repository.ProductRepository;
import org.example.ecommerceapp.repository.UserRepository;
import org.example.ecommerceapp.serviceIMPL.JWTService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Optional;

import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "jwt.secret=phase1-integration-test-secret-minimum-32-bytes!")
@AutoConfigureMockMvc
class SecurityFilterIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JWTService jwtService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private OrderRepository orderRepository;

    @MockitoBean
    private ProductRepository productRepository;

    @MockitoBean
    private InventoryRepository inventoryRepository;

    @Test
    void publicRegisterIgnoresAdminRoleAndAssignsUser() throws Exception {
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User u = invocation.getArgument(0);
            u.setId(10L);
            return u;
        });

        mockMvc.perform(post("/api/public/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "name": "Test User",
                                  "email": "testuser@example.com",
                                  "password": "Password123!",
                                  "role": "ADMIN"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role", is("USER")));
    }

    @Test
    void loginReturnsJwtContainingDatabaseRole() throws Exception {
        User admin = new User();
        admin.setId(1L);
        admin.setName("Admin");
        admin.setEmail("admin@example.com");
        admin.setPassword(passwordEncoder.encode("AdminPass123!"));
        admin.setRole("ADMIN");

        when(userRepository.findByEmail("admin@example.com")).thenReturn(Optional.of(admin));

        String token = mockMvc.perform(post("/api/public/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "email": "admin@example.com",
                                  "password": "AdminPass123!"
                                }
                                """))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        org.junit.jupiter.api.Assertions.assertEquals("ADMIN", jwtService.extractRole(token));
    }

    @Test
    void invalidExpiredMalformedAndMissingTokensReturn401() throws Exception {
        mockMvc.perform(get("/api/orders"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/orders")
                        .header("Authorization", "Bearer malformed-token"))
                .andExpect(status().isUnauthorized());

        String valid = jwtService.generateToken("user@example.com", "USER");
        String tampered = valid.substring(0, valid.length() - 4) + "xxxx";
        mockMvc.perform(get("/api/orders")
                        .header("Authorization", "Bearer " + tampered))
                .andExpect(status().isUnauthorized());

        JWTService expiredJwtService = new JWTService(
                "phase1-integration-test-secret-minimum-32-bytes!", -5000
        );
        String expired = expiredJwtService.generateToken("user@example.com", "USER");
        mockMvc.perform(get("/api/orders")
                        .header("Authorization", "Bearer " + expired))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void roleBasedAuthorizationEnforcesAdminVsUserOnBackend() throws Exception {
        User regularUser = new User();
        regularUser.setId(2L);
        regularUser.setEmail("user@example.com");
        regularUser.setPassword("encoded");
        regularUser.setRole("USER");

        User adminUser = new User();
        adminUser.setId(1L);
        adminUser.setEmail("admin@example.com");
        adminUser.setPassword("encoded");
        adminUser.setRole("ADMIN");

        when(userRepository.findByEmail("user@example.com")).thenReturn(Optional.of(regularUser));
        when(userRepository.findByEmail("admin@example.com")).thenReturn(Optional.of(adminUser));
        when(orderRepository.findByUserEmail("user@example.com")).thenReturn(List.of());
        when(orderRepository.findAll()).thenReturn(List.of());
        when(productRepository.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of()));
        when(inventoryRepository.findAllWithProduct(any(Pageable.class))).thenReturn(new PageImpl<>(List.of()));
        when(userRepository.countByRoleIgnoreCase("USER")).thenReturn(1L);
        when(inventoryRepository.countLowStock(5)).thenReturn(0L);

        String userToken = jwtService.generateToken("user@example.com", "USER");
        String adminToken = jwtService.generateToken("admin@example.com", "ADMIN");

        // Customer allowed on /api/orders, forbidden on /api/admin/orders, /api/admin/inventory, /api/admin/dashboard/summary
        mockMvc.perform(get("/api/orders")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/orders")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/inventory")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/dashboard/summary")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        // Admin allowed on /api/admin/orders, /api/admin/inventory, /api/admin/dashboard/summary
        mockMvc.perform(get("/api/admin/orders")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/inventory")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/dashboard/summary")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Public endpoint still works without token
        mockMvc.perform(get("/api/products"))
                .andExpect(status().isOk());
    }
}
