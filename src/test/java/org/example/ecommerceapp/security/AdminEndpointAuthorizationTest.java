package org.example.ecommerceapp.security;

import org.example.ecommerceapp.config.SecurityConfig;
import org.example.ecommerceapp.controller.AdminDashboardController;
import org.example.ecommerceapp.controller.InventoryController;
import org.example.ecommerceapp.dto.AdminDashboardSummaryDto;
import org.example.ecommerceapp.dto.JwtAuthenticationFilter;
import org.example.ecommerceapp.exception.GlobalExceptionHandler;
import org.example.ecommerceapp.service.DashboardService;
import org.example.ecommerceapp.service.InventoryService;
import org.example.ecommerceapp.serviceIMPL.CustomUserDetailsService;
import org.example.ecommerceapp.serviceIMPL.JWTService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.userdetails.User;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {InventoryController.class, AdminDashboardController.class})
@Import({SecurityConfig.class, JwtAuthenticationFilter.class, JWTService.class, GlobalExceptionHandler.class})
@TestPropertySource(properties = {
        "jwt.secret=admin-endpoint-auth-test-secret-key-min-32-bytes!",
        "jwt.expiration-ms=3600000"
})
class AdminEndpointAuthorizationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JWTService jwtService;

    @MockitoBean
    private InventoryService inventoryService;

    @MockitoBean
    private DashboardService dashboardService;

    @MockitoBean
    private CustomUserDetailsService customUserDetailsService;

    @Test
    void enforcesAdminOnlyAccessOnGlobalInventoryAndDashboardSummary() throws Exception {
        when(customUserDetailsService.loadUserByUsername("customer@example.com"))
                .thenReturn(User.withUsername("customer@example.com")
                        .password("encoded")
                        .authorities("ROLE_USER")
                        .build());
        when(customUserDetailsService.loadUserByUsername("admin@example.com"))
                .thenReturn(User.withUsername("admin@example.com")
                        .password("encoded")
                        .authorities("ROLE_ADMIN")
                        .build());

        when(inventoryService.getAllInventory(eq(false), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 20), 0));
        when(dashboardService.getSummary())
                .thenReturn(new AdminDashboardSummaryDto(10L, 4L, 6L, new BigDecimal("1999.00"), 1L, 5));

        String customerToken = jwtService.generateToken("customer@example.com", "USER");
        String adminToken = jwtService.generateToken("admin@example.com", "ADMIN");

        // Unauthenticated requests -> 401 Unauthorized
        mockMvc.perform(get("/api/admin/inventory"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/dashboard/summary"))
                .andExpect(status().isUnauthorized());

        // Customer (ROLE_USER) -> 403 Forbidden
        mockMvc.perform(get("/api/admin/inventory")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/dashboard/summary")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        // Admin (ROLE_ADMIN) -> 200 OK
        mockMvc.perform(get("/api/admin/inventory")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/dashboard/summary")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalProducts").value(10));
    }
}
