package org.example.ecommerceapp.serviceIMPL;

import org.example.ecommerceapp.dto.CartDto;
import org.example.ecommerceapp.dto.CartItemDto;
import org.example.ecommerceapp.entity.Cart;
import org.example.ecommerceapp.entity.CartItem;
import org.example.ecommerceapp.entity.Inventory;
import org.example.ecommerceapp.entity.Product;
import org.example.ecommerceapp.entity.User;
import org.example.ecommerceapp.exception.BadRequestException;
import org.example.ecommerceapp.exception.ResourceNotFoundException;
import org.example.ecommerceapp.repository.CartItemRepository;
import org.example.ecommerceapp.repository.CartRepository;
import org.example.ecommerceapp.repository.InventoryRepository;
import org.example.ecommerceapp.repository.ProductRepository;
import org.example.ecommerceapp.repository.UserRepository;
import org.example.ecommerceapp.service.CartService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

@Service
public class CartServiceImpl implements CartService {

    private final CartRepository cartRepo;
    private final CartItemRepository cartItemRepo;
    private final UserRepository userRepo;
    private final ProductRepository productRepo;
    private final InventoryRepository inventoryRepo;

    public CartServiceImpl(
            CartRepository cartRepo,
            CartItemRepository cartItemRepo,
            UserRepository userRepo,
            ProductRepository productRepo,
            InventoryRepository inventoryRepo) {
        this.cartRepo = cartRepo;
        this.cartItemRepo = cartItemRepo;
        this.userRepo = userRepo;
        this.productRepo = productRepo;
        this.inventoryRepo = inventoryRepo;
    }

    @Override
    @Transactional(readOnly = true)
    public CartDto getCart(String email) {
        Cart cart = cartRepo.findByUserEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Cart not found"));
        return mapToDto(cart);
    }

    @Override
    @Transactional
    public CartDto addToCart(
            String email,
            Long productId,
            int quantity) {
        if (quantity <= 0) {
            throw new BadRequestException("Quantity must be positive");
        }

        User user = userRepo.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Product product = productRepo.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));

        Cart cart = cartRepo.findByUserEmailWithLock(email)
                .orElseGet(() -> {
                    Cart newCart = new Cart();
                    newCart.setUser(user);
                    newCart.setItems(new ArrayList<>());
                    newCart.setTotalAmount(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                    return cartRepo.save(newCart);
                });

        CartItem existingItem = cart.getItems()
                .stream()
                .filter(item -> item.getProduct().getId().equals(productId))
                .findFirst()
                .orElse(null);

        int updatedQuantity = quantity;
        if (existingItem != null) {
            updatedQuantity += existingItem.getQuantity();
        }

        Inventory inventory = inventoryRepo.findByProductId(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory not found"));

        if (inventory.getAvailableQuantity() < updatedQuantity) {
            throw new BadRequestException("Insufficient stock");
        }

        BigDecimal unitPrice = scaleMoney(product.getPrice());
        BigDecimal itemSubtotal = unitPrice
                .multiply(BigDecimal.valueOf(updatedQuantity))
                .setScale(2, RoundingMode.HALF_UP);

        if (existingItem != null) {
            existingItem.setQuantity(updatedQuantity);
            existingItem.setSubtotal(itemSubtotal);
        } else {
            CartItem item = new CartItem();
            item.setCart(cart);
            item.setProduct(product);
            item.setQuantity(quantity);
            item.setSubtotal(itemSubtotal);
            cart.getItems().add(item);
        }

        cart.setTotalAmount(calculateCartTotal(cart.getItems()));
        Cart saved = cartRepo.save(cart);

        return mapToDto(saved);
    }

    @Override
    @Transactional
    public CartDto updateCartItemQuantity(
            String email,
            Long cartItemId,
            int quantity) {
        if (quantity < 0) {
            throw new BadRequestException("Quantity cannot be negative");
        }

        Cart cart = cartRepo.findByUserEmailWithLock(email)
                .orElseThrow(() -> new ResourceNotFoundException("Cart not found"));

        CartItem item = cart.getItems().stream()
                .filter(cartItem -> cartItem.getId().equals(cartItemId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Cart item not found"));

        if (quantity == 0) {
            cart.getItems().remove(item);
        } else {
            if (quantity > item.getQuantity()) {
                Inventory inventory = inventoryRepo.findByProductId(item.getProduct().getId())
                        .orElseThrow(() -> new ResourceNotFoundException("Inventory not found"));
                if (inventory.getAvailableQuantity() < quantity) {
                    throw new BadRequestException("Insufficient stock");
                }
            }

            BigDecimal unitPrice = scaleMoney(item.getProduct().getPrice());
            BigDecimal itemSubtotal = unitPrice
                    .multiply(BigDecimal.valueOf(quantity))
                    .setScale(2, RoundingMode.HALF_UP);

            item.setQuantity(quantity);
            item.setSubtotal(itemSubtotal);
        }

        cart.setTotalAmount(calculateCartTotal(cart.getItems()));
        Cart saved = cartRepo.save(cart);

        return mapToDto(saved);
    }

    @Override
    @Transactional
    public void removeFromCart(Long cartItemId, String email) {
        Cart cart = cartRepo.findByUserEmailWithLock(email)
                .orElseThrow(() -> new ResourceNotFoundException("Cart not found"));

        CartItem item = cart.getItems().stream()
                .filter(cartItem -> cartItem.getId().equals(cartItemId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Cart item not found"));

        cart.getItems().remove(item);
        cart.setTotalAmount(calculateCartTotal(cart.getItems()));
        cartRepo.save(cart);
    }

    @Override
    @Transactional
    public void clearCart(String email) {
        Cart cart = cartRepo.findByUserEmailWithLock(email)
                .orElseThrow(() -> new ResourceNotFoundException("Cart not found"));

        cart.getItems().clear();
        cart.setTotalAmount(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        cartRepo.save(cart);
    }

    private BigDecimal calculateCartTotal(List<CartItem> items) {
        return items.stream()
                .map(item -> scaleMoney(item.getSubtotal()))
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal scaleMoney(BigDecimal value) {
        return value == null
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : value.setScale(2, RoundingMode.HALF_UP);
    }

    private CartDto mapToDto(Cart cart) {
        List<CartItemDto> items = cart.getItems()
                .stream()
                .map(item -> new CartItemDto(
                        item.getId(),
                        item.getProduct().getId(),
                        item.getProduct().getName(),
                        item.getQuantity(),
                        scaleMoney(item.getProduct().getPrice()),
                        scaleMoney(item.getSubtotal())))
                .toList();

        return new CartDto(
                cart.getId(),
                cart.getUser().getId(),
                cart.getUser().getName(),
                items,
                scaleMoney(cart.getTotalAmount()));
    }
}
