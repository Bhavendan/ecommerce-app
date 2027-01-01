package org.example.ecommerceapp.service;

import org.example.ecommerceapp.dto.CartDto;
import org.example.ecommerceapp.entity.Cart;
import org.example.ecommerceapp.entity.CartItem;
import org.example.ecommerceapp.entity.Inventory;
import org.example.ecommerceapp.entity.Product;
import org.example.ecommerceapp.entity.User;
import org.example.ecommerceapp.repository.CartItemRepository;
import org.example.ecommerceapp.repository.CartRepository;
import org.example.ecommerceapp.repository.InventoryRepository;
import org.example.ecommerceapp.repository.ProductRepository;
import org.example.ecommerceapp.repository.UserRepository;
import org.example.ecommerceapp.serviceIMPL.CartServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CartServiceBigDecimalAndRemovalTest {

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

    private CartServiceImpl cartService;

    @BeforeEach
    void setUp() {
        cartService = new CartServiceImpl(
                cartRepository,
                cartItemRepository,
                userRepository,
                productRepository,
                inventoryRepository
        );
    }

    @Test
    void addToCartExposesCartItemIdAndUsesExactBigDecimalCalculations() {
        User user = new User();
        user.setId(1L);
        user.setName("Alice");
        user.setEmail("alice@example.com");

        Product product = new Product();
        product.setId(10L);
        product.setName("Precision Mouse");
        product.setPrice(new BigDecimal("19.99"));

        Inventory inventory = new Inventory();
        inventory.setProduct(product);
        inventory.setQuantityOnHand(20);
        inventory.setReservedQuantity(0);

        Cart cart = new Cart();
        cart.setId(5L);
        cart.setUser(user);
        cart.setItems(new ArrayList<>());
        cart.setTotalAmount(BigDecimal.ZERO);

        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(user));
        when(productRepository.findById(10L)).thenReturn(Optional.of(product));
        when(cartRepository.findByUserEmailWithLock("alice@example.com")).thenReturn(Optional.of(cart));
        when(inventoryRepository.findByProductId(10L)).thenReturn(Optional.of(inventory));
        when(cartRepository.save(any(Cart.class))).thenAnswer(inv -> {
            Cart saved = inv.getArgument(0);
            if (!saved.getItems().isEmpty() && saved.getItems().get(0).getId() == null) {
                saved.getItems().get(0).setId(99L);
            }
            return saved;
        });

        CartDto firstAdd = cartService.addToCart("alice@example.com", 10L, 3);
        assertEquals(1, firstAdd.getItems().size());
        assertEquals(99L, firstAdd.getItems().get(0).getCartItemId());
        assertEquals(0, new BigDecimal("59.97").compareTo(firstAdd.getItems().get(0).getSubtotal()));
        assertEquals(0, new BigDecimal("59.97").compareTo(firstAdd.getTotalAmount()));

        CartDto secondAdd = cartService.addToCart("alice@example.com", 10L, 2);
        assertEquals(5, secondAdd.getItems().get(0).getQuantity());
        assertEquals(0, new BigDecimal("99.95").compareTo(secondAdd.getTotalAmount()));

        // Remove by cartItemId and verify total resets to 0.00
        cartService.removeFromCart(99L, "alice@example.com");
        assertTrue(cart.getItems().isEmpty());
        assertEquals(0, BigDecimal.ZERO.compareTo(cart.getTotalAmount()));
    }
}
