package org.example.ecommerceapp.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.example.ecommerceapp.dto.CartDto;
import org.example.ecommerceapp.dto.CartItemUpdateDto;
import org.example.ecommerceapp.service.CartService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/cart")
@Tag(
        name = "Cart Management",
        description = "APIs for managing the authenticated user's shopping cart"
)
public class CartController {

    private final CartService service;

    public CartController(CartService service) {
        this.service = service;
    }

    // GET USER CART

    @GetMapping
    @Operation(
            summary = "Get current user's cart",
            description = "Returns all cart items and total amount for the authenticated user"
    )
    public ResponseEntity<CartDto> getCart() {

        Authentication auth =
                SecurityContextHolder
                        .getContext()
                        .getAuthentication();

        String email = auth.getName();

        return ResponseEntity.ok(
                service.getCart(email)
        );
    }

    // ADD TO CART

    @PostMapping("/add")
    @Operation(
            summary = "Add product to cart",
            description = "Adds a product to the user's cart with the specified quantity"
    )
    public ResponseEntity<CartDto> addToCart(
            @RequestParam Long productId,
            @RequestParam int quantity) {

        String email = SecurityContextHolder.getContext()
                .getAuthentication()
                .getName();

        return ResponseEntity.ok(
                service.addToCart(email, productId, quantity)
        );
    }

    // UPDATE ITEM QUANTITY

    @PutMapping("/items/{cartItemId}")
    @Operation(
            summary = "Update cart item quantity",
            description = "Updates quantity for a specific cart item or removes it when quantity is 0"
    )
    public ResponseEntity<CartDto> updateCartItemQuantity(
            @PathVariable Long cartItemId,
            @Valid @RequestBody CartItemUpdateDto dto) {

        String email = SecurityContextHolder.getContext()
                .getAuthentication()
                .getName();

        return ResponseEntity.ok(
                service.updateCartItemQuantity(email, cartItemId, dto.getQuantity())
        );
    }

    // REMOVE ITEM

    @DeleteMapping("/remove/{cartItemId}")
    @Operation(
            summary = "Remove item from cart",
            description = "Removes a specific cart item from the user's cart"
    )

    public ResponseEntity<Void> removeFromCart(
            @PathVariable Long cartItemId) {

        String email = SecurityContextHolder.getContext()
                .getAuthentication()
                .getName();

        service.removeFromCart(cartItemId, email);

        return ResponseEntity.noContent().build();
    }

    // CLEAR CART

    @DeleteMapping("/clear")
    @Operation(
            summary = "Clear cart",
            description = "Removes all items from the specified user's cart"
    )
    public ResponseEntity<Void> clearCart() {

        String email = SecurityContextHolder.getContext()
                .getAuthentication()
                .getName();

        service.clearCart(email);

        return ResponseEntity.noContent().build();
    }
}