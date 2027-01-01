package org.example.ecommerceapp.controller;

import org.example.ecommerceapp.dto.CartDto;
import org.example.ecommerceapp.dto.CartItemDto;
import org.example.ecommerceapp.exception.BadRequestException;
import org.example.ecommerceapp.exception.ConflictException;
import org.example.ecommerceapp.exception.GlobalExceptionHandler;
import org.example.ecommerceapp.service.CartService;
import org.example.ecommerceapp.service.ProductService;
import org.example.ecommerceapp.service.UserService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.sql.SQLException;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class ExceptionAndAuthHandlerTest {

    @Mock
    private UserService userService;

    @Mock
    private CartService cartService;

    @Mock
    private ProductService productService;

    private MockMvc mockMvc;

    @RestController
    static class ProbeController {
        @GetMapping("/probe/conflict")
        public void conflict() {
            throw new ConflictException("Email is already registered");
        }

        @GetMapping("/probe/sql-leak")
        public void sqlLeak() {
            throw new DataIntegrityViolationException(
                    "could not execute statement",
                    new SQLException("Duplicate entry 'a@b.com' for key 'users.UK_email_secret_sql'")
            );
        }

        @GetMapping("/probe/denied")
        public void denied() {
            throw new AccessDeniedException("Denied");
        }

        @GetMapping("/probe/internal")
        public void internal() {
            throw new RuntimeException("jdbc:mysql://secret-host password=12345");
        }
    }

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(
                        new AuthController(userService),
                        new CartController(cartService),
                        new ProductController(productService),
                        new ProbeController()
                )
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void cartResponseIncludesCartItemIdAndDeleteEndpointWorks() throws Exception {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("buyer@example.com", null, List.of())
        );

        CartDto dto = new CartDto(
                1L,
                2L,
                "Buyer",
                List.of(new CartItemDto(77L, 10L, "Keyboard", 2, new BigDecimal("500.00"), new BigDecimal("1000.00"))),
                new BigDecimal("1000.00")
        );
        when(cartService.getCart("buyer@example.com")).thenReturn(dto);

        mockMvc.perform(get("/api/cart"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].cartItemId", is(77)))
                .andExpect(jsonPath("$.items[0].price", is(500.0)))
                .andExpect(jsonPath("$.totalAmount", is(1000.0)));

        mockMvc.perform(delete("/api/cart/remove/77"))
                .andExpect(status().isNoContent());
        verify(cartService).removeFromCart(77L, "buyer@example.com");
    }

    @Test
    void invalidProductSortReturns400() throws Exception {
        when(productService.getAllProducts(0, 5, "invalidField", "asc"))
                .thenThrow(new BadRequestException("Invalid sort field: invalidField"));

        mockMvc.perform(get("/api/products")
                        .param("sortBy", "invalidField"))
                .andExpect(status().isBadRequest())
                .andExpect(content().string(containsString("Invalid sort field")));
    }

    @Test
    void loginSeparatesBadCredentialsFromUnexpectedInternalFailures() throws Exception {
        when(userService.verifyUser(any()))
                .thenThrow(new BadCredentialsException("Bad credentials"))
                .thenThrow(new RuntimeException("Database connection pool exhausted"));

        mockMvc.perform(post("/api/public/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"u@e.com\",\"password\":\"wrong\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().string("Invalid email or password"));

        mockMvc.perform(post("/api/public/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"u@e.com\",\"password\":\"pass\"}"))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(not(containsString("Invalid email or password"))))
                .andExpect(content().string(not(containsString("Database connection pool"))));
    }

    @Test
    void globalExceptionHandlerSanitizesErrorsAndMaps403And409() throws Exception {
        mockMvc.perform(get("/probe/conflict"))
                .andExpect(status().isConflict())
                .andExpect(content().string("Email is already registered"));

        mockMvc.perform(get("/probe/sql-leak"))
                .andExpect(status().isConflict())
                .andExpect(content().string(not(containsString("Duplicate entry"))))
                .andExpect(content().string(not(containsString("UK_email_secret_sql"))));

        mockMvc.perform(get("/probe/denied"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/probe/internal"))
                .andExpect(status().isInternalServerError())
                .andExpect(content().string(not(containsString("secret-host"))))
                .andExpect(content().string(not(containsString("12345"))));
    }
}
