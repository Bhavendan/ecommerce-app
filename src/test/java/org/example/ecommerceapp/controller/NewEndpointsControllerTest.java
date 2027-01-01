package org.example.ecommerceapp.controller;

import org.example.ecommerceapp.dto.AdminDashboardSummaryDto;
import org.example.ecommerceapp.dto.CartDto;
import org.example.ecommerceapp.dto.CartItemDto;
import org.example.ecommerceapp.dto.InventoryDto;
import org.example.ecommerceapp.dto.ProductDto;
import org.example.ecommerceapp.exception.BadRequestException;
import org.example.ecommerceapp.exception.GlobalExceptionHandler;
import org.example.ecommerceapp.service.CartService;
import org.example.ecommerceapp.service.DashboardService;
import org.example.ecommerceapp.service.InventoryService;
import org.example.ecommerceapp.service.ProductService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableHandlerMethodArgumentResolver;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class NewEndpointsControllerTest {

    @Mock
    private CartService cartService;
    @Mock
    private ProductService productService;
    @Mock
    private InventoryService inventoryService;
    @Mock
    private DashboardService dashboardService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(
                        new CartController(cartService),
                        new ProductController(productService),
                        new InventoryController(inventoryService),
                        new AdminDashboardController(dashboardService)
                )
                .setCustomArgumentResolvers(new PageableHandlerMethodArgumentResolver())
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void updateCartItemQuantityReturnsUpdatedCartAndRejectsNegativeInput() throws Exception {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("buyer@example.com", null, List.of())
        );

        CartDto updated = new CartDto(
                1L, 2L, "Buyer",
                List.of(new CartItemDto(77L, 10L, "Keyboard", 4, new BigDecimal("500.00"), new BigDecimal("2000.00"))),
                new BigDecimal("2000.00")
        );
        when(cartService.updateCartItemQuantity("buyer@example.com", 77L, 4)).thenReturn(updated);

        mockMvc.perform(put("/api/cart/items/77")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantity\": 4}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].cartItemId", is(77)))
                .andExpect(jsonPath("$.items[0].quantity", is(4)))
                .andExpect(jsonPath("$.totalAmount", is(2000.0)));

        mockMvc.perform(put("/api/cart/items/77")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantity\": -1}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void productCategoryFilteringAndSearchSortingEndpoints() throws Exception {
        ProductDto product = new ProductDto(2L, "USB-C Hub", "Adapter", new BigDecimal("1299.00"), 3, 2L, "Accessories");
        when(productService.getAllProducts(0, 8, "price", "desc", 2L))
                .thenReturn(new PageImpl<>(List.of(product), PageRequest.of(0, 8), 1));
        when(productService.searchProducts("usb", 0, 8, "price", "desc", 2L))
                .thenReturn(new PageImpl<>(List.of(product), PageRequest.of(0, 8), 1));
        when(productService.searchProducts("usb", 0, 5, "badField", "asc", null))
                .thenThrow(new BadRequestException("Invalid sort field: badField"));

        mockMvc.perform(get("/api/products")
                        .param("page", "0")
                        .param("size", "8")
                        .param("sortBy", "price")
                        .param("direction", "desc")
                        .param("categoryId", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id", is(2)));

        mockMvc.perform(get("/api/products/search")
                        .param("keyword", "usb")
                        .param("page", "0")
                        .param("size", "8")
                        .param("sortBy", "price")
                        .param("direction", "desc")
                        .param("categoryId", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].name", is("USB-C Hub")));

        mockMvc.perform(get("/api/products/search")
                        .param("keyword", "usb")
                        .param("sortBy", "badField"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void adminGlobalInventoryEndpointSupportsPaginationAndLowStockFilter() throws Exception {
        InventoryDto lowInv = new InventoryDto(
                5L, 2L, "USB-C Hub", 5, 2, 3, LocalDateTime.now(), true
        );
        when(inventoryService.getAllInventory(eq(true), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(lowInv), PageRequest.of(0, 10), 1));

        mockMvc.perform(get("/api/admin/inventory")
                        .param("lowStock", "true")
                        .param("page", "0")
                        .param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].productId", is(2)))
                .andExpect(jsonPath("$.content[0].lowStock", is(true)))
                .andExpect(jsonPath("$.content[0].availableQuantity", is(3)));

        verify(inventoryService).getAllInventory(eq(true), any(Pageable.class));
    }

    @Test
    void adminDashboardSummaryEndpointReturnsAggregatedMetrics() throws Exception {
        AdminDashboardSummaryDto summary = new AdminDashboardSummaryDto(
                24L, 12L, 18L, new BigDecimal("45990.50"), 3L, 5
        );
        when(dashboardService.getSummary()).thenReturn(summary);

        mockMvc.perform(get("/api/admin/dashboard/summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalProducts", is(24)))
                .andExpect(jsonPath("$.totalOrders", is(12)))
                .andExpect(jsonPath("$.totalCustomers", is(18)))
                .andExpect(jsonPath("$.totalRevenue", is(45990.5)))
                .andExpect(jsonPath("$.lowStockProducts", is(3)))
                .andExpect(jsonPath("$.lowStockThreshold", is(5)));
    }
}
