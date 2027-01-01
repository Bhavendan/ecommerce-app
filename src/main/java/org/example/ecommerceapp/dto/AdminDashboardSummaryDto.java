package org.example.ecommerceapp.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AdminDashboardSummaryDto {

    private long totalProducts;

    private long totalOrders;

    private long totalCustomers;

    private BigDecimal totalRevenue;

    private long lowStockProducts;

    private int lowStockThreshold;
}
