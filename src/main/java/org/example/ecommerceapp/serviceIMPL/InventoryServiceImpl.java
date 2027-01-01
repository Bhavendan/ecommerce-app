package org.example.ecommerceapp.serviceIMPL;

import org.example.ecommerceapp.dto.InventoryAdjustmentDto;
import org.example.ecommerceapp.dto.InventoryDto;
import org.example.ecommerceapp.dto.InventoryMovementDto;
import org.example.ecommerceapp.entity.Inventory;
import org.example.ecommerceapp.entity.InventoryMovement;
import org.example.ecommerceapp.entity.InventoryMovementType;
import org.example.ecommerceapp.exception.BadRequestException;
import org.example.ecommerceapp.exception.ResourceNotFoundException;
import org.example.ecommerceapp.repository.InventoryMovementRepository;
import org.example.ecommerceapp.repository.InventoryRepository;
import org.example.ecommerceapp.service.InventoryMovementService;
import org.example.ecommerceapp.service.InventoryService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
public class InventoryServiceImpl implements InventoryService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
            "id", "quantityOnHand", "reservedQuantity", "updatedAt", "product.id", "product.name"
    );

    private final InventoryRepository inventoryRepo;
    private final InventoryMovementService movementService;
    private final InventoryMovementRepository movementRepo;
    private final int lowStockThreshold;

    public InventoryServiceImpl(
            InventoryRepository inventoryRepo,
            InventoryMovementService movementService,
            InventoryMovementRepository movementRepo) {
        this(inventoryRepo, movementService, movementRepo, 5);
    }

    @Autowired
    public InventoryServiceImpl(
            InventoryRepository inventoryRepo,
            InventoryMovementService movementService,
            InventoryMovementRepository movementRepo,
            @Value("${inventory.low-stock-threshold:5}") int lowStockThreshold) {
        this.inventoryRepo = inventoryRepo;
        this.movementService = movementService;
        this.movementRepo = movementRepo;
        this.lowStockThreshold = lowStockThreshold;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<InventoryDto> getAllInventory(boolean lowStock, Pageable pageable) {
        for (Sort.Order order : pageable.getSort()) {
            if (!ALLOWED_SORT_FIELDS.contains(order.getProperty())) {
                throw new BadRequestException("Invalid sort field: " + order.getProperty());
            }
        }
        Page<Inventory> inventoryPage = lowStock
                ? inventoryRepo.findLowStockWithProduct(lowStockThreshold, pageable)
                : inventoryRepo.findAllWithProduct(pageable);
        return inventoryPage.map(this::mapToDto);
    }

    @Override
    @Transactional(readOnly = true)
    public InventoryDto getInventoryByProductId(Long productId) {
        Inventory inventory = inventoryRepo.findByProductId(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory not found"));
        return mapToDto(inventory);
    }

    @Override
    @Transactional
    public InventoryDto adjustAvailableQuantity(
            Long productId,
            InventoryAdjustmentDto dto) {
        Inventory inventory = inventoryRepo.findByProductIdWithLock(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory not found"));

        int previousOnHand = inventory.getQuantityOnHand();
        int previousReserved = inventory.getReservedQuantity();
        int previousAvailable = inventory.getAvailableQuantity();

        inventory.adjustAvailableQuantity(dto.getAvailableQuantity());

        int quantityChanged = Math.abs(dto.getAvailableQuantity() - previousAvailable);
        if (quantityChanged > 0) {
            String changedBy = SecurityContextHolder
                    .getContext()
                    .getAuthentication()
                    .getName();

            movementService.recordMovement(
                    inventory,
                    InventoryMovementType.STOCK_ADJUSTMENT,
                    quantityChanged,
                    previousOnHand,
                    previousReserved,
                    null,
                    changedBy
            );
        }

        return mapToDto(inventory);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<InventoryMovementDto> getMovementHistory(
            Long productId,
            Pageable pageable) {
        inventoryRepo.findByProductId(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory not found"));

        Page<InventoryMovement> movements =
                movementRepo.findByInventoryProductIdOrderByCreatedAtDesc(productId, pageable);

        return movements.map(movement -> new InventoryMovementDto(
                movement.getId(),
                movement.getInventory().getProduct().getId(),
                movement.getMovementType(),
                movement.getQuantity(),
                movement.getPreviousQuantityOnHand(),
                movement.getNewQuantityOnHand(),
                movement.getPreviousReservedQuantity(),
                movement.getNewReservedQuantity(),
                movement.getReferenceId(),
                movement.getChangedBy(),
                movement.getCreatedAt()
        ));
    }

    private InventoryDto mapToDto(Inventory inventory) {
        int available = inventory.getAvailableQuantity();
        return new InventoryDto(
                inventory.getId(),
                inventory.getProduct().getId(),
                inventory.getProduct().getName(),
                inventory.getQuantityOnHand(),
                inventory.getReservedQuantity(),
                available,
                inventory.getUpdatedAt(),
                available <= lowStockThreshold
        );
    }
}
