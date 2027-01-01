package org.example.ecommerceapp.dto;

import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
public class OrderItemDto {

    private Long productId;

    private String productName;

    private int quantity;

    private BigDecimal price;

    private BigDecimal subtotal;

    public OrderItemDto() {
    }

    public OrderItemDto(Long productId,
                        String productName,
                        int quantity,
                        BigDecimal price,
                        BigDecimal subtotal) {
        this.productId = productId;
        this.productName = productName;
        this.quantity = quantity;
        this.price = price;
        this.subtotal = subtotal;
    }
}
