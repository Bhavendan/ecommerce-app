-- Non-destructive migration from IEEE-754 DOUBLE to exact DECIMAL(12,2) monetary columns.
-- Run this against existing ecommerce_db databases BEFORE starting the application with ddl-auto=validate.
-- Safe for existing data: MySQL converts existing numeric values into DECIMAL(12,2) rounded to 2 decimal places.

-- Verify no negative or out-of-range values before altering (max 9,999,999,999.99):
-- SELECT COUNT(*) FROM products WHERE price <= 0 OR price > 9999999999.99;
-- SELECT COUNT(*) FROM cart WHERE total_amount < 0 OR total_amount > 9999999999.99;
-- SELECT COUNT(*) FROM orders WHERE total_amount < 0 OR total_amount > 9999999999.99;

ALTER TABLE products
    MODIFY COLUMN price DECIMAL(12, 2) NOT NULL;

ALTER TABLE cart
    MODIFY COLUMN total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00;

ALTER TABLE cart_items
    MODIFY COLUMN subtotal DECIMAL(12, 2) NOT NULL DEFAULT 0.00;

ALTER TABLE orders
    MODIFY COLUMN total_amount DECIMAL(12, 2) NOT NULL;

ALTER TABLE order_items
    MODIFY COLUMN price DECIMAL(12, 2) NOT NULL,
    MODIFY COLUMN subtotal DECIMAL(12, 2) NOT NULL;
