package org.example.ecommerceapp.repository;

import jakarta.persistence.LockModeType;
import org.example.ecommerceapp.entity.Inventory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface InventoryRepository extends JpaRepository<Inventory, Long> {

    Optional<Inventory> findByProductId(Long productId);

    List<Inventory> findByProductIdIn(Collection<Long> productIds);

    @Query(
            value = "SELECT i FROM Inventory i JOIN FETCH i.product",
            countQuery = "SELECT COUNT(i) FROM Inventory i"
    )
    Page<Inventory> findAllWithProduct(Pageable pageable);

    @Query(
            value = "SELECT i FROM Inventory i JOIN FETCH i.product WHERE (i.quantityOnHand - i.reservedQuantity) <= :threshold",
            countQuery = "SELECT COUNT(i) FROM Inventory i WHERE (i.quantityOnHand - i.reservedQuantity) <= :threshold"
    )
    Page<Inventory> findLowStockWithProduct(@Param("threshold") int threshold, Pageable pageable);

    @Query("SELECT COUNT(i) FROM Inventory i WHERE (i.quantityOnHand - i.reservedQuantity) <= :threshold")
    long countLowStock(@Param("threshold") int threshold);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT i
            FROM Inventory i
            WHERE i.product.id = :productId
            """)
    Optional<Inventory> findByProductIdWithLock(@Param("productId") Long productId);

    void deleteByProductId(Long productId);
}
