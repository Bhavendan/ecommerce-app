package org.example.ecommerceapp.service;

import org.example.ecommerceapp.dto.ProductDto;
import org.example.ecommerceapp.dto.UserDto;
import org.example.ecommerceapp.entity.Category;
import org.example.ecommerceapp.entity.Inventory;
import org.example.ecommerceapp.entity.Product;
import org.example.ecommerceapp.entity.User;
import org.example.ecommerceapp.exception.BadRequestException;
import org.example.ecommerceapp.exception.ConflictException;
import org.example.ecommerceapp.repository.CartItemRepository;
import org.example.ecommerceapp.repository.CategoryRepository;
import org.example.ecommerceapp.repository.InventoryMovementRepository;
import org.example.ecommerceapp.repository.InventoryRepository;
import org.example.ecommerceapp.repository.OrderItemRepository;
import org.example.ecommerceapp.repository.OrderRepository;
import org.example.ecommerceapp.repository.ProductRepository;
import org.example.ecommerceapp.repository.UserRepository;
import org.example.ecommerceapp.serviceIMPL.InventoryMovementServiceImpl;
import org.example.ecommerceapp.serviceIMPL.JWTService;
import org.example.ecommerceapp.serviceIMPL.ProductServiceImpl;
import org.example.ecommerceapp.serviceIMPL.UserServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductAndUserServiceTest {

    @Mock
    private ProductRepository productRepo;
    @Mock
    private CategoryRepository categoryRepo;
    @Mock
    private InventoryRepository inventoryRepo;
    @Mock
    private CartItemRepository cartItemRepo;
    @Mock
    private OrderItemRepository orderItemRepo;
    @Mock
    private InventoryMovementRepository movementRepo;
    @Mock
    private InventoryMovementServiceImpl movementService;

    @Mock
    private UserRepository userRepo;
    @Mock
    private OrderRepository orderRepo;
    @Mock
    private AuthenticationManager authManager;

    private ProductServiceImpl productService;
    private UserServiceImpl userService;

    @BeforeEach
    void setUp() {
        productService = new ProductServiceImpl(
                productRepo, categoryRepo, inventoryRepo, cartItemRepo,
                orderItemRepo, movementRepo, movementService
        );
        JWTService jwtService = new JWTService("test-secret-minimum-32-bytes-long-key", 3600000);
        userService = new UserServiceImpl(
                userRepo, orderRepo, new BCryptPasswordEncoder(), authManager, jwtService
        );
    }

    @Test
    void productSortingAllowlistAndBulkInventoryFetchPreventNPlusOne() {
        Category cat = new Category(1L, "Electronics", List.of());
        Product p1 = new Product(1L, "Keyboard", "Mechanical", new BigDecimal("2500.00"), cat);
        Product p2 = new Product(2L, "Mouse", "Wireless", new BigDecimal("999.50"), cat);

        Inventory inv1 = new Inventory();
        inv1.setProduct(p1);
        inv1.setQuantityOnHand(10);
        inv1.setReservedQuantity(2);

        Inventory inv2 = new Inventory();
        inv2.setProduct(p2);
        inv2.setQuantityOnHand(5);
        inv2.setReservedQuantity(0);

        when(productRepo.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of(p1, p2)));
        when(inventoryRepo.findByProductIdIn(List.of(1L, 2L))).thenReturn(List.of(inv1, inv2));

        Page<ProductDto> page = productService.getAllProducts(0, 8, "price", "desc");

        assertEquals(2, page.getContent().size());
        assertEquals(8, page.getContent().get(0).getStock());
        assertEquals(5, page.getContent().get(1).getStock());
        assertEquals(0, new BigDecimal("2500.00").compareTo(page.getContent().get(0).getPrice()));

        verify(inventoryRepo, times(1)).findByProductIdIn(List.of(1L, 2L));
        verify(inventoryRepo, never()).findByProductId(any());

        assertThrows(BadRequestException.class,
                () -> productService.getAllProducts(0, 8, "stock", "asc"));
        assertThrows(BadRequestException.class,
                () -> productService.getAllProducts(0, 8, "id", "invalid"));
    }

    @Test
    void userDuplicateEmailProtectedDeleteAndSortAllowlistAreEnforced() {
        UserDto duplicateDto = new UserDto();
        duplicateDto.setName("Bob");
        duplicateDto.setEmail("existing@example.com");
        duplicateDto.setPassword("Secret123!");

        when(userRepo.existsByEmail("existing@example.com")).thenReturn(true);
        assertThrows(ConflictException.class, () -> userService.createUser(duplicateDto));

        User existing = new User();
        existing.setId(7L);
        existing.setEmail("bob@example.com");
        when(userRepo.findById(7L)).thenReturn(Optional.of(existing));
        when(orderRepo.existsByUserId(7L)).thenReturn(true);

        assertThrows(ConflictException.class, () -> userService.deleteUser(7L));
        verify(userRepo, never()).delete(any());

        when(userRepo.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of(existing)));
        assertEquals(1, userService.getAllUsers(0, 10, "email", "asc").getContent().size());
        assertThrows(BadRequestException.class,
                () -> userService.getAllUsers(0, 10, "password", "asc"));
    }
}
