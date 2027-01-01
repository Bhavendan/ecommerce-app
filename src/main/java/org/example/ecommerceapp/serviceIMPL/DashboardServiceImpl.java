package org.example.ecommerceapp.serviceIMPL;

import org.example.ecommerceapp.dto.AdminDashboardSummaryDto;
import org.example.ecommerceapp.repository.InventoryRepository;
import org.example.ecommerceapp.repository.OrderRepository;
import org.example.ecommerceapp.repository.ProductRepository;
import org.example.ecommerceapp.repository.UserRepository;
import org.example.ecommerceapp.service.DashboardService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
public class DashboardServiceImpl implements DashboardService {

    private final ProductRepository productRepo;
    private final OrderRepository orderRepo;
    private final UserRepository userRepo;
    private final InventoryRepository inventoryRepo;
    private final int lowStockThreshold;

    public DashboardServiceImpl(
            ProductRepository productRepo,
            OrderRepository orderRepo,
            UserRepository userRepo,
            InventoryRepository inventoryRepo) {
        this(productRepo, orderRepo, userRepo, inventoryRepo, 5);
    }

    @Autowired
    public DashboardServiceImpl(
            ProductRepository productRepo,
            OrderRepository orderRepo,
            UserRepository userRepo,
            InventoryRepository inventoryRepo,
            @Value("${inventory.low-stock-threshold:5}") int lowStockThreshold) {
        this.productRepo = productRepo;
        this.orderRepo = orderRepo;
        this.userRepo = userRepo;
        this.inventoryRepo = inventoryRepo;
        this.lowStockThreshold = lowStockThreshold;
    }

    @Override
    @Transactional(readOnly = true)
    public AdminDashboardSummaryDto getSummary() {
        long totalProducts = productRepo.count();
        long totalOrders = orderRepo.count();
        long totalCustomers = userRepo.countByRoleIgnoreCase("USER");
        BigDecimal rawRevenue = orderRepo.sumRevenueExcludingCancelled();
        BigDecimal totalRevenue = rawRevenue == null
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : rawRevenue.setScale(2, RoundingMode.HALF_UP);
        long lowStockProducts = inventoryRepo.countLowStock(lowStockThreshold);

        return new AdminDashboardSummaryDto(
                totalProducts,
                totalOrders,
                totalCustomers,
                totalRevenue,
                lowStockProducts,
                lowStockThreshold
        );
    }
}
