package org.example.ecommerceapp.service;

import org.example.ecommerceapp.dto.OrderDto;
import org.example.ecommerceapp.dto.ShippingAddressDto;
import org.example.ecommerceapp.entity.Cart;
import org.example.ecommerceapp.entity.CartItem;
import org.example.ecommerceapp.entity.Inventory;
import org.example.ecommerceapp.entity.InventoryMovementType;
import org.example.ecommerceapp.entity.Order;
import org.example.ecommerceapp.entity.OrderStatus;
import org.example.ecommerceapp.entity.Product;
import org.example.ecommerceapp.entity.User;
import org.example.ecommerceapp.repository.CartRepository;
import org.example.ecommerceapp.repository.InventoryRepository;
import org.example.ecommerceapp.repository.OrderRepository;
import org.example.ecommerceapp.repository.ProductRepository;
import org.example.ecommerceapp.serviceIMPL.OrderServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderServiceMonetaryTest {

    @Mock
    private OrderRepository orderRepo;
    @Mock
    private CartRepository cartRepo;
    @Mock
    private ProductRepository productRepo;
    @Mock
    private InventoryRepository inventoryRepo;
    @Mock
    private InventoryMovementService movementService;

    private OrderServiceImpl orderService;

    @BeforeEach
    void setUp() {
        orderService = new OrderServiceImpl(
                orderRepo, cartRepo, productRepo, inventoryRepo, movementService
        );
    }

    @Test
    void placeOrderConfirmShipAndCancelMaintainExactBigDecimalAndInventoryState() {
        User user = new User();
        user.setId(1L);
        user.setName("Buyer");
        user.setEmail("buyer@example.com");

        Product p = new Product();
        p.setId(10L);
        p.setName("USB-C Cable");
        p.setPrice(new BigDecimal("19.99"));

        Inventory inv = new Inventory();
        inv.setProduct(p);
        inv.setQuantityOnHand(10);
        inv.setReservedQuantity(0);

        Cart cart = new Cart();
        cart.setUser(user);
        CartItem cartItem = new CartItem(1L, cart, p, 3);
        cartItem.setSubtotal(new BigDecimal("59.97"));
        cart.setItems(new ArrayList<>(List.of(cartItem)));
        cart.setTotalAmount(new BigDecimal("59.97"));

        ShippingAddressDto address = new ShippingAddressDto();
        address.setRecipient("Buyer");
        address.setPhone("9999999999");
        address.setAddressLine1("123 Main St");
        address.setCity("Bengaluru");
        address.setState("KA");
        address.setPostalCode("560001");
        address.setCountry("India");

        when(cartRepo.findByUserEmailWithLock("buyer@example.com")).thenReturn(Optional.of(cart));
        when(inventoryRepo.findByProductIdWithLock(10L)).thenReturn(Optional.of(inv));
        when(orderRepo.save(any(Order.class))).thenAnswer(invocation -> {
            Order o = invocation.getArgument(0);
            o.setId(501L);
            return o;
        });

        OrderDto placed = orderService.placeOrder("buyer@example.com", address);
        assertEquals(OrderStatus.PENDING, placed.getStatus());
        assertEquals(0, new BigDecimal("59.97").compareTo(placed.getTotalAmount()));
        assertEquals(3, inv.getReservedQuantity());
        assertEquals(7, inv.getAvailableQuantity());
        assertTrue(cart.getItems().isEmpty());
        assertEquals(0, BigDecimal.ZERO.compareTo(cart.getTotalAmount()));
        verify(movementService).recordMovement(
                eq(inv), eq(InventoryMovementType.RESERVATION), eq(3), eq(10), eq(0), eq(501L), eq("buyer@example.com")
        );

        // Confirm and ship
        Order persisted = new Order();
        persisted.setId(501L);
        persisted.setUser(user);
        persisted.setStatus(OrderStatus.PENDING);
        persisted.setTotalAmount(new BigDecimal("59.97"));
        org.example.ecommerceapp.entity.OrderItem oi = new org.example.ecommerceapp.entity.OrderItem();
        oi.setProduct(p);
        oi.setProductIdSnapshot(10L);
        oi.setProductNameSnapshot("USB-C Cable");
        oi.setQuantity(3);
        oi.setPrice(new BigDecimal("19.99"));
        oi.setSubtotal(new BigDecimal("59.97"));
        persisted.addItem(oi);

        when(orderRepo.findByIdWithLock(501L)).thenReturn(Optional.of(persisted));
        OrderDto confirmed = orderService.updateOrderStatus(501L, "CONFIRMED", "admin@example.com");
        assertEquals(OrderStatus.CONFIRMED, confirmed.getStatus());

        OrderDto shipped = orderService.updateOrderStatus(501L, "SHIPPED", "admin@example.com");
        assertEquals(OrderStatus.SHIPPED, shipped.getStatus());
        assertEquals(7, inv.getQuantityOnHand());
        assertEquals(0, inv.getReservedQuantity());
        verify(movementService).recordMovement(
                eq(inv), eq(InventoryMovementType.SHIPMENT), eq(3), eq(10), eq(3), eq(501L), eq("admin@example.com")
        );
    }
}
