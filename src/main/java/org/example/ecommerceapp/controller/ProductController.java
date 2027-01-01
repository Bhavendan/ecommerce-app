package org.example.ecommerceapp.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.example.ecommerceapp.dto.ProductDto;
import org.example.ecommerceapp.service.ProductService;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/products")
@Tag(
        name = "Product Management",
        description = "APIs for viewing and searching products"
)
public class ProductController {

    private final ProductService service;

    public ProductController(ProductService service) {
        this.service = service;
    }

    @GetMapping("/{id}")
    @Operation(
            summary = "Get product by ID",
            description = "Returns product details for the specified product ID"
    )
    public ResponseEntity<ProductDto> getProductById(@PathVariable Long id) {
        return ResponseEntity.ok(service.getProductById(id));
    }

    @GetMapping
    @Operation(
            summary = "Get all products",
            description = "Returns paginated products with optional category filtering and sorting support"
    )
    public ResponseEntity<Page<ProductDto>> getAllProducts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "asc") String direction,
            @RequestParam(required = false) Long categoryId) {

        Page<ProductDto> result = (categoryId == null)
                ? service.getAllProducts(page, size, sortBy, direction)
                : service.getAllProducts(page, size, sortBy, direction, categoryId);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/search")
    @Operation(
            summary = "Search products",
            description = "Searches products by keyword with optional category filtering, sorting, and pagination support"
    )
    public ResponseEntity<Page<ProductDto>> searchProducts(
            @RequestParam String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "asc") String direction,
            @RequestParam(required = false) Long categoryId) {

        return ResponseEntity.ok(
                service.searchProducts(keyword, page, size, sortBy, direction, categoryId)
        );
    }
}
