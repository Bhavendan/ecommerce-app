package org.example.ecommerceapp.serviceIMPL;

import org.example.ecommerceapp.dto.ProductDto;
import org.example.ecommerceapp.entity.Category;
import org.example.ecommerceapp.entity.Inventory;
import org.example.ecommerceapp.entity.InventoryMovementType;
import org.example.ecommerceapp.entity.Product;
import org.example.ecommerceapp.exception.BadRequestException;
import org.example.ecommerceapp.exception.ResourceNotFoundException;
import org.example.ecommerceapp.repository.CartItemRepository;
import org.example.ecommerceapp.repository.CategoryRepository;
import org.example.ecommerceapp.repository.InventoryMovementRepository;
import org.example.ecommerceapp.repository.InventoryRepository;
import org.example.ecommerceapp.repository.OrderItemRepository;
import org.example.ecommerceapp.repository.ProductRepository;
import org.example.ecommerceapp.service.ProductService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class ProductServiceImpl implements ProductService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "name", "price");

    private final ProductRepository productRepo;
    private final CategoryRepository categoryRepo;
    private final InventoryRepository inventoryRepo;
    private final CartItemRepository cartItemRepo;
    private final OrderItemRepository orderItemRepo;
    private final InventoryMovementRepository movementRepo;
    private final InventoryMovementServiceImpl inventoryMovementService;

    public ProductServiceImpl(
            ProductRepository productRepo,
            CategoryRepository categoryRepo,
            InventoryRepository inventoryRepo,
            CartItemRepository cartItemRepo,
            OrderItemRepository orderItemRepo,
            InventoryMovementRepository movementRepo,
            InventoryMovementServiceImpl inventoryMovementService) {
        this.productRepo = productRepo;
        this.categoryRepo = categoryRepo;
        this.inventoryRepo = inventoryRepo;
        this.cartItemRepo = cartItemRepo;
        this.orderItemRepo = orderItemRepo;
        this.movementRepo = movementRepo;
        this.inventoryMovementService = inventoryMovementService;
    }

    @Override
    @Transactional
    public ProductDto createProduct(ProductDto dto) {
        BigDecimal normalizedPrice = normalizePositivePrice(dto.getPrice());
        Category category = categoryRepo.findById(dto.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category not found"));

        Product product = dtoToEntity(dto, normalizedPrice);
        product.setCategory(category);

        Product savedProduct = productRepo.save(product);

        Inventory inventory = new Inventory();
        inventory.setProduct(savedProduct);
        inventory.setQuantityOnHand(dto.getStock());
        inventory.setReservedQuantity(0);
        inventory.setUpdatedAt(LocalDateTime.now());

        inventoryRepo.save(inventory);
        int initialStock = dto.getStock();

        if (initialStock > 0) {
            String changedBy = SecurityContextHolder.getContext()
                    .getAuthentication()
                    .getName();

            inventoryMovementService.recordMovement(
                    inventory,
                    InventoryMovementType.STOCK_ADJUSTMENT,
                    initialStock,
                    0,
                    0,
                    null,
                    changedBy
            );
        }

        return toDto(savedProduct, inventory.getAvailableQuantity());
    }

    @Override
    @Transactional(readOnly = true)
    public ProductDto getProductById(Long id) {
        Product product = productRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
        return entityToDto(product);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ProductDto> getAllProducts(int pageNo, int size, String sortBy, String direction) {
        return getAllProducts(pageNo, size, sortBy, direction, null);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ProductDto> getAllProducts(
            int pageNo,
            int size,
            String sortBy,
            String direction,
            Long categoryId) {
        Pageable pageable = buildSortedPageable(pageNo, size, sortBy, direction);
        Page<Product> productPage = categoryId != null
                ? productRepo.findByCategoryId(categoryId, pageable)
                : productRepo.findAll(pageable);
        return mapPageToDtos(productPage);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ProductDto> searchProducts(String keyword, int page, int size) {
        return searchProducts(keyword, page, size, "id", "asc", null);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ProductDto> searchProducts(
            String keyword,
            int page,
            int size,
            String sortBy,
            String direction,
            Long categoryId) {
        Pageable pageable = buildSortedPageable(page, size, sortBy, direction);
        String trimmedKeyword = keyword == null ? "" : keyword.trim();
        Page<Product> productPage = categoryId != null
                ? productRepo.findByNameContainingIgnoreCaseAndCategoryId(trimmedKeyword, categoryId, pageable)
                : productRepo.findByNameContainingIgnoreCase(trimmedKeyword, pageable);
        return mapPageToDtos(productPage);
    }

    @Override
    @Transactional
    public ProductDto updateProduct(Long id, ProductDto dto) {
        BigDecimal normalizedPrice = normalizePositivePrice(dto.getPrice());

        Product product = productRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));

        Inventory inventory = inventoryRepo.findByProductIdWithLock(id)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory not found"));

        Category category = categoryRepo.findById(dto.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category not found"));

        product.setName(dto.getName());
        product.setDescription(dto.getDescription());
        product.setPrice(normalizedPrice);
        product.setCategory(category);

        int newAvailableQuantity = dto.getStock();
        if (newAvailableQuantity < 0) {
            throw new BadRequestException("Stock cannot be negative");
        }

        int previousOnHand = inventory.getQuantityOnHand();
        int previousReserved = inventory.getReservedQuantity();
        int previousAvailable = inventory.getAvailableQuantity();

        inventory.adjustAvailableQuantity(dto.getStock());

        if (previousAvailable != dto.getStock()) {
            String changedBy = SecurityContextHolder
                    .getContext()
                    .getAuthentication()
                    .getName();

            inventoryMovementService.recordMovement(
                    inventory,
                    InventoryMovementType.STOCK_ADJUSTMENT,
                    Math.abs(dto.getStock() - previousAvailable),
                    previousOnHand,
                    previousReserved,
                    null,
                    changedBy
            );
        }

        productRepo.save(product);
        inventoryRepo.save(inventory);

        return toDto(product, inventory.getAvailableQuantity());
    }

    @Override
    @Transactional
    public void deleteProduct(Long id) {
        Product product = productRepo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));

        Inventory inventory = inventoryRepo.findByProductIdWithLock(id)
                .orElseThrow(() -> new ResourceNotFoundException("Inventory not found"));

        if (inventory.getReservedQuantity() > 0) {
            throw new BadRequestException("Cannot delete product with reserved stock");
        }
        if (cartItemRepo.existsByProductId(id)) {
            throw new BadRequestException("Cannot delete product referenced by cart items");
        }
        if (orderItemRepo.existsByProductId(id)) {
            throw new BadRequestException("Cannot delete product because it is referenced by existing orders");
        }
        if (movementRepo.existsByInventoryId(inventory.getId())) {
            throw new BadRequestException("Cannot delete product with inventory movement history");
        }

        inventoryRepo.delete(inventory);
        productRepo.delete(product);
    }

    private Pageable buildSortedPageable(int pageNo, int size, String sortBy, String direction) {
        if (sortBy == null || !ALLOWED_SORT_FIELDS.contains(sortBy)) {
            throw new BadRequestException(
                    "Invalid sort field: " + sortBy + ". Allowed fields: id, name, price"
            );
        }
        Sort.Direction sortDirection = parseSortDirection(direction);
        return PageRequest.of(pageNo, size, Sort.by(sortDirection, sortBy));
    }

    private Sort.Direction parseSortDirection(String direction) {
        if (direction == null || direction.isBlank()) {
            return Sort.Direction.ASC;
        }
        if ("asc".equalsIgnoreCase(direction)) {
            return Sort.Direction.ASC;
        }
        if ("desc".equalsIgnoreCase(direction)) {
            return Sort.Direction.DESC;
        }
        throw new BadRequestException("Invalid sort direction. Allowed values: asc, desc");
    }

    private BigDecimal normalizePositivePrice(BigDecimal price) {
        if (price == null || price.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Price must be positive");
        }
        return price.setScale(2, RoundingMode.HALF_UP);
    }

    private Page<ProductDto> mapPageToDtos(Page<Product> productPage) {
        List<Product> products = productPage.getContent();
        if (products.isEmpty()) {
            return Page.empty(productPage.getPageable());
        }

        List<Long> productIds = products.stream()
                .map(Product::getId)
                .toList();

        Map<Long, Integer> availableByProductId = inventoryRepo.findByProductIdIn(productIds)
                .stream()
                .collect(Collectors.toMap(
                        inv -> inv.getProduct().getId(),
                        Inventory::getAvailableQuantity
                ));

        return productPage.map(product -> {
            Integer available = availableByProductId.get(product.getId());
            if (available == null) {
                throw new ResourceNotFoundException("Inventory not found");
            }
            return toDto(product, available);
        });
    }

    private ProductDto entityToDto(Product product) {
        Inventory inventory = inventoryRepo.findByProductId(product.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Inventory not found"));
        return toDto(product, inventory.getAvailableQuantity());
    }

    private ProductDto toDto(Product product, int availableQuantity) {
        BigDecimal price = product.getPrice() == null
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : product.getPrice().setScale(2, RoundingMode.HALF_UP);

        return new ProductDto(
                product.getId(),
                product.getName(),
                product.getDescription(),
                price,
                availableQuantity,
                product.getCategory() != null ? product.getCategory().getId() : null,
                product.getCategory() != null ? product.getCategory().getName() : null
        );
    }

    private Product dtoToEntity(ProductDto dto, BigDecimal normalizedPrice) {
        Product product = new Product();
        product.setName(dto.getName());
        product.setDescription(dto.getDescription());
        product.setPrice(normalizedPrice);
        return product;
    }
}
