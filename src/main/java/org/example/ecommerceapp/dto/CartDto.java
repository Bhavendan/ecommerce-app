package org.example.ecommerceapp.dto;

import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
public class CartDto {

    private Long id;

    private Long userId;

    private String userName;

    private List<CartItemDto> items;

    private BigDecimal totalAmount;

    public CartDto() {
    }

    public CartDto(Long id,
                   Long userId,
                   String userName,
                   List<CartItemDto> items,
                   BigDecimal totalAmount) {
        this.id = id;
        this.userId = userId;
        this.userName = userName;
        this.items = items;
        this.totalAmount = totalAmount;
    }
}
