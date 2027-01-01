package org.example.ecommerceapp.service;

import org.example.ecommerceapp.dto.AdminDashboardSummaryDto;
import org.example.ecommerceapp.dto.CartDto;
import org.example.ecommerceapp.dto.InventoryDto;
import org.example.ecommerceapp.dto.ProductDto;
import org.example.ecommerceapp.entity.Cart;
import org.example.ecommerceapp.entity.CartItem;
import org.example.ecommerceapp.entity.Category;
import org.example.ecommerceapp.entity.Inventory;
import org.example.ecommerceapp.entity.Product;
import org.example.ecommerceapp.entity.User;
import org.example.ecommerceapp.exception.BadRequestException;
import org.example.ecommerceapp.exception.ResourceNotFoundException;
import org.example.ecommerceapp.repository.CartItemRepository;
import org.example.ecommerceapp.repository.CartRepository;
import org.example.ecommerceapp.repository.CategoryRepository;
import org.example.ecommerceapp.repository.InventoryMovementRepository;
import org.example.ecommerceapp.repository.InventoryRepository;
import org.example.ecommerceapp.repository.OrderItemRepository;
import org.example.ecommerceapp.repository.OrderRepository;
import org.example.ecommerceapp.repository.ProductRepository;
import org.example.ecommerceapp.repository.UserRepository;
import org.example.ecommerceapp.serviceIMPL.CartServiceImpl;
import org.example.ecommerceapp.serviceIMPL.DashboardServiceImpl;
import org.example.ecommerceapp.serviceIMPL.InventoryMovementServiceImpl;
import org.example.ecommerceapp.serviceIMPL.InventoryServiceImpl;
import org.example.ecommerceapp.serviceIMPL.ProductServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MissingFeaturesServiceTest {

    @Mock
    private CartRepository cartRepository;
    @Mock
    private CartItemRepository cartItemRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private InventoryRepository inventoryRepository;
    @Mock
    private CategoryRepository categoryRepository;
    @Mock
    private OrderItemRepository orderItemRepository;
    @Mock
    private InventoryMovementRepository movementRepository;
    @Mock
    private InventoryMovementServiceImpl movementService;
    @Mock
    private OrderRepository orderRepository;

    private CartServiceImpl cartService;
    private ProductServiceImpl productService;
    private InventoryServiceImpl inventoryService;
    private DashboardServiceImpl dashboardService;

    @BeforeEach
    void setUp() {
        cartService = new CartServiceImpl(
                cartRepository, cartItemRepository, userRepository, productRepository, inventoryRepository
        );
        productService = new ProductServiceImpl(
                productRepository, categoryRepository, inventoryRepository,
                cartItemRepository, orderItemRepository, movementRepository, movementService
        );
        inventoryService = new InventoryServiceImpl(
                inventoryRepository, movementService, movementRepository, 5
        );
        dashboardService = new DashboardServiceImpl(
                productRepository, orderRepository, userRepository, inventoryRepository, 5
        );
    }

    @Test
    void updateCartItemQuantitySupportsIncrementDecrementZeroRemovalOwnershipAndStockGuard() {
        User buyer = new User();
        buyer.setId(1L);
        buyer.setName("Buyer");
        buyer.setEmail("buyer@example.com");

        Product keyboard = new Product();
        keyboard.setId(10L);
        keyboard.setName("Keyboard");
        keyboard.setPrice(new BigDecimal("500.00"));

        Inventory inventory = new Inventory();
        inventory.setProduct(keyboard);
        inventory.setQuantityOnHand(5);
        inventory.setReservedQuantity(1); // available = 4

        Cart cart = new Cart();
        cart.setId(100L);
        cart.setUser(buyer);
        cart.setItems(new ArrayList<>());

        CartItem item = new CartItem();
        item.setId(77L);
        item.setCart(cart);
        item.setProduct(keyboard);
        item.setQuantity(2);
        item.setSubtotal(new BigDecimal("1000.00"));
        cart.getItems().add(item);
        cart.setTotalAmount(new BigDecimal("1000.00"));

        when(cartRepository.findByUserEmailWithLock("buyer@example.com")).thenReturn(Optional.of(cart));
        when(inventoryRepository.findByProductId(10L)).thenReturn(Optional.of(inventory));
        when(cartRepository.save(any(Cart.class))).thenAnswer(inv -> inv.getArgument(0));

        // Increment within available stock (2 -> 4)
        CartDto incremented = cartService.updateCartItemQuantity("buyer@example.com", 77L, 4);
        assertEquals(4, incremented.getItems().get(0).getQuantity());
        assertEquals(0, new BigDecimal("2000.00").compareTo(incremented.getTotalAmount()));

        // Decrement (4 -> 1)
        CartDto decremented = cartService.updateCartItemQuantity("buyer@example.com", 77L, 1);
        assertEquals(1, decremented.getItems().get(0).getQuantity());
        assertEquals(0, new BigDecimal("500.00").compareTo(decremented.getTotalAmount()));

        // Exceed available stock (1 -> 5 > 4)
        assertThrows(BadRequestException.class,
                () -> cartService.updateCartItemQuantity("buyer@example.com", 77L, 5));

        // Negative quantity rejected
        assertThrows(BadRequestException.class,
                () -> cartService.updateCartItemQuantity("buyer@example.com", 77L, -1));

        // Ownership check: cart item belonging to someone else
        assertThrows(ResourceNotFoundException.class,
                () -> cartService.updateCartItemQuantity("buyer@example.com", 999L, 2));

        // Quantity 0 removes item and zeros cart total
        CartDto emptied = cartService.updateCartItemQuantity("buyer@example.com", 77L, 0);
        assertTrue(emptied.getItems().isEmpty());
        assertEquals(0, BigDecimal.ZERO.setScale(2).compareTo(emptied.getTotalAmount()));
    }

    @Test
    void productCategoryFilterAndSearchSortingWorkAndRejectInvalidSort() {
        Category cat = new Category(2L, "Accessories", List.of());
        Product hub = new Product(2L, "USB-C Hub", "Adapter", new BigDecimal("1299.00"), cat);
        Inventory inv = new Inventory();
        inv.setProduct(hub);
        inv.setQuantityOnHand(8);
        inv.setReservedQuantity(2);

        when(productRepository.findByCategoryId(eq(2L), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(hub)));
        when(productRepository.findByNameContainingIgnoreCaseAndCategoryId(eq("usb"), eq(2L), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(hub)));
        when(inventoryRepository.findByProductIdIn(List.of(2L))).thenReturn(List.of(inv));

        Page<ProductDto> byCat = productService.getAllProducts(0, 8, "price", "desc", 2L);
        assertEquals(1, byCat.getContent().size());
        assertEquals(6, byCat.getContent().get(0).getStock());

        Page<ProductDto> searched = productService.searchProducts("usb", 0, 8, "name", "asc", 2L);
        assertEquals(1, searched.getContent().size());
        assertEquals("USB-C Hub", searched.getContent().get(0).getName());

        assertThrows(BadRequestException.class,
                () -> productService.searchProducts("usb", 0, 8, "stock", "asc", null));
        assertThrows(BadRequestException.class,
                () -> productService.getAllProducts(0, 8, "price", "sideways", 2L));
    }

    @Test
    void globalInventoryListingSupportsPaginationLowStockFilterAndSortValidation() {
        Category cat = new Category(1L, "Electronics", List.of());
        Product p1 = new Product(1L, "Keyboard", "Desc", new BigDecimal("1500.00"), cat);
        Product p2 = new Product(2L, "Mouse", "Desc", new BigDecimal("500.00"), cat);

        Inventory healthyInv = new Inventory();
        healthyInv.setId(1L);
        healthyInv.setProduct(p1);
        healthyInv.setQuantityOnHand(15);
        healthyInv.setReservedQuantity(2); // avail 13 (> 5)
        healthyInv.setUpdatedAt(LocalDateTime.now());

        Inventory lowInv = new Inventory();
        lowInv.setId(2L);
        lowInv.setProduct(p2);
        lowInv.setQuantityOnHand(5);
        lowInv.setReservedQuantity(2); // avail 3 (<= 5)
        lowInv.setUpdatedAt(LocalDateTime.now());

        Pageable pageable = PageRequest.of(0, 10, Sort.by("id").ascending());
        when(inventoryRepository.findAllWithProduct(pageable))
                .thenReturn(new PageImpl<>(List.of(healthyInv, lowInv), pageable, 2));
        when(inventoryRepository.findLowStockWithProduct(5, pageable))
                .thenReturn(new PageImpl<>(List.of(lowInv), pageable, 1));

        Page<InventoryDto> allPage = inventoryService.getAllInventory(false, pageable);
        assertEquals(2, allPage.getTotalElements());
        assertFalse(allPage.getContent().get(0).isLowStock());
        assertTrue(allPage.getContent().get(1).isLowStock());

        Page<InventoryDto> lowPage = inventoryService.getAllInventory(true, pageable);
        assertEquals(1, lowPage.getTotalElements());
        assertTrue(lowPage.getContent().get(0).isLowStock());

        Pageable badSortPageable = PageRequest.of(0, 10, Sort.by("unknownField"));
        assertThrows(BadRequestException.class,
                () -> inventoryService.getAllInventory(false, badSortPageable));
    }

    @Test
    void dashboardSummaryAggregatesCountsAndExcludesCancelledRevenue() {
        when(productRepository.count()).thenReturn(24L);
        when(orderRepository.count()).thenReturn(12L);
        when(userRepository.countByRoleIgnoreCase("USER")).thenReturn(18L);
        when(orderRepository.sumRevenueExcludingCancelled()).thenReturn(new BigDecimal("45990.5"));
        when(inventoryRepository.countLowStock(5)).thenReturn(3L);

        AdminDashboardSummaryDto summary = dashboardService.getSummary();

        assertEquals(24L, summary.getTotalProducts());
        assertEquals(12L, summary.getTotalOrders());
        assertEquals(18L, summary.getTotalCustomers());
        assertEquals(0, new BigDecimal("45990.50").compareTo(summary.getTotalRevenue()));
        assertEquals(3L, summary.getLowStockProducts());
        assertEquals(5, summary.getLowStockThreshold());

        verify(orderRepository).sumRevenueExcludingCancelled();
        verify(inventoryRepository).countLowStock(5);
    }
}
