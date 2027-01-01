package org.example.ecommerceapp.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class InventoryDto {

    private Long id;

    private Long productId;

    private String productName;

    private int quantityOnHand;

    private int reservedQuantity;

    private int availableQuantity;

    private LocalDateTime updatedAt;

    private boolean lowStock;

    public InventoryDto(
            Long id,
            Long productId,
            String productName,
            int quantityOnHand,
            int reservedQuantity,
            int availableQuantity,
            LocalDateTime updatedAt) {
        this(id, productId, productName, quantityOnHand, reservedQuantity, availableQuantity, updatedAt, availableQuantity <= 5);
    }
}
