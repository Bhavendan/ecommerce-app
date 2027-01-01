package org.example.ecommerceapp.service;

import org.example.ecommerceapp.dto.ProductDto;
import org.springframework.data.domain.Page;

public interface ProductService {
    ProductDto createProduct(ProductDto dto);

    ProductDto getProductById(Long id);

    Page<ProductDto> getAllProducts(int page, int size, String sortBy, String direction);

    Page<ProductDto> getAllProducts(int page, int size, String sortBy, String direction, Long categoryId);

    Page<ProductDto> searchProducts(String keyword, int page, int size);

    Page<ProductDto> searchProducts(String keyword, int page, int size, String sortBy, String direction, Long categoryId);

    ProductDto updateProduct(Long id, ProductDto dto);

    void deleteProduct(Long id);
}
