
# Spring Boot E-Commerce & Inventory Management System

A full-stack E-Commerce application built with **Spring Boot 3.5, Java 21, React, and MySQL**. The application provides secure authentication, product and category management, shopping cart operations, order processing, and a dedicated inventory management subsystem.

The backend is designed with transactional consistency, concurrent inventory operations, pessimistic locking, inventory movement auditing, and order lifecycle management. The application also supports containerized deployment using Docker and Docker Compose.

---

## Table of Contents

- [Key Architecture & Design Highlights](#key-architecture--design-highlights)
- [System Architecture & Concurrency Model](#system-architecture--concurrency-model)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Database & Historical Integrity](#database--historical-integrity)
- [API Endpoints Reference](#api-endpoints-reference)
- [Getting Started](#getting-started)
- [Docker Deployment](#docker-deployment)
- [Frontend Setup](#frontend-setup)
- [Environment Configuration](#environment-configuration)
- [Testing](#testing)
- [API Documentation](#api-documentation-swagger--openapi)
- [Security](#security)
- [Future Improvements](#future-improvements)

---

## Key Architecture & Design Highlights

1. **Layered Architecture:** Separation of Controllers, Services, Repositories, Entities, and DTOs for maintainability and testability.

2. **Decoupled Inventory Architecture:** Product entities do not directly manage mutable stock quantities. Inventory is maintained through a dedicated `Inventory` entity.

   Available stock is calculated using:

   `Available Quantity = Quantity On Hand - Reserved Quantity`

3. **Deadlock Prevention:** Product IDs are sorted in ascending order before acquiring pessimistic write locks during checkout, cancellation, and shipment operations.

4. **Transactional Checkout:** Cart validation, inventory reservation, order creation, inventory movement recording, and cart clearing are handled atomically.

5. **Historical Data Integrity:**
   - Order items preserve purchase-time product information and price snapshots.
   - Orders preserve shipping address snapshots.
   - Inventory movements maintain historical stock changes.
   - Order status history records lifecycle transitions.

6. **Concurrency Control:** Pessimistic locking and optimistic versioning help prevent concurrent inventory modification issues.

7. **Containerized Deployment:** Docker multi-stage builds and Docker Compose simplify backend and database deployment.

---

## System Architecture & Concurrency Model

### 1. Application Architecture

```text
                  React Frontend
                 (Vite Development)
                         |
                         | HTTP / JSON
                         |
                         v
              Spring Boot REST API
                    (Port 8080)
                         |
              +----------+----------+
              |                     |
              v                     v
        Security Layer         Controllers
       (JWT + RBAC)                |
                                   v
                            Service Layer
                                   |
                                   v
                         Spring Data JPA
                                   |
                                   v
                              MySQL 8.0
```

### 2. Backend Layered Architecture

```text
Client Request
      |
      v
SecurityFilterChain
      |
      v
JWT Authentication Filter
      |
      v
Controller Layer
      |
      v
Service Layer
      |
      v
Repository Layer
      |
      v
MySQL Database
```

### 3. Order Checkout & Inventory Reservation Flow

```text
User Checkout Request
        |
        v
1. Lock User Cart
        |
        v
2. Validate Cart Items
        |
        v
3. Sort Product IDs
   (Deadlock Prevention)
        |
        v
4. Acquire Inventory Locks
        |
        v
5. Validate Available Quantity
        |
        v
6. Reserve Inventory
        |
        v
7. Create Order and Order Items
        |
        v
8. Record Inventory Movements
        |
        v
9. Record Order Status History
        |
        v
10. Clear Cart
        |
        v
Commit Transaction
        |
        v
Return Order Response
```

### 4. Order Lifecycle State Machine

```text
                 PENDING
                    |
          +---------+---------+
          |                   |
          v                   v
      CONFIRMED            CANCELLED
          |
          v
       SHIPPED
          |
          v
       DELIVERED
```

- Cancellation releases previously reserved inventory.
- Shipment deducts physical stock and reserved stock.
- Every status transition is recorded in order status history.

---

## Features

### 1. Authentication & Security

- Stateless JWT authentication.
- JWT tokens with configurable expiration.
- Spring Security 6 integration.
- BCrypt password encryption.
- Role-Based Access Control (RBAC).
- Separate customer and administrator permissions.
- Protected customer-specific resources.
- IDOR protection for order operations.
- Centralized exception handling.

### 2. Product & Category Management

- Product CRUD operations.
- Category CRUD operations.
- Product search by keyword.
- Paginated product listing.
- Sorting support.
- Category-based product organization.
- Inventory availability integrated into product responses.
- Product deletion integrity checks.

### 3. Shopping Cart Management

- User-specific shopping carts.
- Automatic cart creation.
- Add products to cart.
- Update item quantities.
- Remove individual cart items.
- Clear entire cart.
- Cart subtotal and total calculations.
- Inventory availability validation.
- Pessimistic locking for concurrent cart operations.

### 4. Dedicated Inventory Management

Inventory is maintained separately from product information.

**Inventory fields:**

- Quantity on hand.
- Reserved quantity.
- Available quantity.
- Product association.
- Version information.

**Inventory lifecycle operations:**

| Operation | Behaviour |
|---|---|
| `reserve(qty)` | Increases reserved quantity |
| `releaseReservation(qty)` | Decreases reserved quantity |
| `shipReserved(qty)` | Deducts on-hand and reserved quantities |
| `adjustAvailableQuantity(qty)` | Adjusts available stock |

Available quantity:

```java
availableQuantity = quantityOnHand - reservedQuantity;
```

Additional capabilities:

- One-to-one Product and Inventory relationship.
- Pessimistic write locking.
- Optimistic versioning using `@Version`.
- Stock availability validation.
- Administrative stock adjustments.

### 5. Inventory Movement Audit Ledger

An immutable audit ledger records inventory changes.

**Movement types:**

| Movement Type | Description |
|---|---|
| `STOCK_ADJUSTMENT` | Administrative stock adjustments |
| `RESERVATION` | Inventory reserved during checkout |
| `RELEASE` | Inventory released during cancellation |
| `SHIPMENT` | Inventory deducted during shipment |

Movement records include:

- Product ID.
- Movement type.
- Previous and new on-hand quantity.
- Previous and new reserved quantity.
- Movement quantity.
- Reference order ID.
- Changed by.
- Timestamp.

### 6. Order Management

- Atomic cart-to-order checkout.
- Shipping address snapshots.
- Product price snapshots.
- Order item snapshots.
- Customer order history.
- Order cancellation.
- Administrator order management.
- Order status transitions.
- Order status history tracking.
- Automatic inventory reservation and release integration.

### 7. Administration

- Product management.
- Category management.
- User management.
- Inventory management.
- Inventory stock adjustments.
- Inventory movement history.
- Order management.
- Order status updates.
- Administrative access restrictions.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Backend Language | Java 21 |
| Backend Framework | Spring Boot 3.5.0 |
| Security | Spring Security 6 |
| Authentication | JWT (JJWT 0.12.6) |
| Password Encryption | BCrypt |
| ORM | Hibernate / Spring Data JPA |
| Database | MySQL 8.0 |
| Build Tool | Apache Maven |
| API Documentation | Springdoc OpenAPI |
| Frontend | React 19 |
| Frontend Build Tool | Vite |
| HTTP Client | Axios |
| Routing | React Router |
| Styling | Tailwind CSS |
| Icons | Lucide React |
| Testing | JUnit / Vitest |
| Containerization | Docker |
| Container Orchestration | Docker Compose |
| Web Server | Nginx (where configured) |
| Version Control | Git & GitHub |

---

## Project Structure

```text
ecommerce-app/
│
├── src/
│   ├── main/
│   │   ├── java/
│   │   │   └── com/example/ecommerce/
│   │   │       ├── config/
│   │   │       ├── controller/
│   │   │       ├── dto/
│   │   │       ├── entity/
│   │   │       ├── exception/
│   │   │       ├── repository/
│   │   │       ├── security/
│   │   │       └── service/
│   │   │
│   │   └── resources/
│   │       └── application.properties
│   │
│   └── test/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── context/
│   │   └── assets/
│   │
│   ├── public/
│   ├── Dockerfile
│   ├── package.json
│   └── vite.config.js
│
├── .dockerignore
├── .gitignore
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── pom.xml
├── mvnw
├── mvnw.cmd
└── README.md
```

---

## Database & Historical Integrity

The application uses MySQL 8.0 with InnoDB for relational data storage and transactional consistency.

### Entity Relationships

```text
[categories]
      |
      | 1:N
      v
[products]
      |
      | 1:1
      v
[inventory]
      |
      | 1:N
      v
[inventory_movements]


[users] 1 ---- 1 [cart]
                    |
                    | 1:N
                    v
               [cart_items]
                    |
                    v
                [products]


[users] 1 ---- N [orders]
                    |
                    | 1:N
                    v
                [order_items]
                    |
                    v
                [products]

[orders] 1 ---- N [order_status_history]
```

### Database Constraints

- Unique user email.
- One cart per user.
- One inventory record per product.
- Foreign key relationships between entities.
- Product deletion protection for historical order and inventory records.
- Transactional inventory modifications.

---

## API Endpoints Reference

### Public & Authentication

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/public/register` | Register user | Public |
| POST | `/api/public/login` | User login | Public |

### Product Catalog

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/products` | Paginated product listing | Public |
| GET | `/api/products/{id}` | Get product details | Public |
| GET | `/api/products/search` | Search products | Public |

### Categories

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/categories` | List categories | Public |
| GET | `/api/categories/{id}` | Get category details | Public |

### Shopping Cart

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/cart` | Get authenticated user's cart | Authenticated |
| POST | `/api/cart/add` | Add product to cart | Authenticated |
| PUT | `/api/cart/items/{cartItemId}` | Update cart item quantity | Authenticated |
| DELETE | `/api/cart/remove/{cartItemId}` | Remove cart item | Authenticated |
| DELETE | `/api/cart/clear` | Clear cart | Authenticated |

### Order Management

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/orders/place` | Place an order | Authenticated |
| GET | `/api/orders` | Get customer orders | Authenticated |
| GET | `/api/orders/{orderId}` | Get order details | Authenticated |
| DELETE | `/api/orders/{orderId}` | Cancel an order | Authenticated |

### Admin Product Management

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/admin/products` | Create product | ADMIN |
| PUT | `/api/admin/products/{id}` | Update product | ADMIN |
| DELETE | `/api/admin/products/{id}` | Delete product | ADMIN |

### Admin Category Management

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/admin/categories` | Create category | ADMIN |
| PUT | `/api/admin/categories/{id}` | Update category | ADMIN |
| DELETE | `/api/admin/categories/{id}` | Delete category | ADMIN |

### Admin Inventory Management

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/admin/inventory/{productId}` | Get product inventory | ADMIN |
| PUT | `/api/admin/inventory/{productId}/available-quantity` | Adjust available stock | ADMIN |
| GET | `/api/admin/inventory/{productId}/movements` | Get inventory movement history | ADMIN |

### Admin Order Management

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/admin/orders` | Get all orders | ADMIN |
| GET | `/api/admin/orders/{orderId}` | Get order details | ADMIN |
| PUT | `/api/admin/orders/{orderId}/status/{status}` | Update order status | ADMIN |

### Admin User Management

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/admin/users` | List users | ADMIN |
| GET | `/api/admin/users/{id}` | Get user details | ADMIN |
| PUT | `/api/admin/users/{id}` | Update user | ADMIN |
| DELETE | `/api/admin/users/{id}` | Delete user | ADMIN |

---

## Getting Started

### Prerequisites

For local development:

- Java JDK 21.
- MySQL 8.0+.
- Node.js and npm.
- Git.
- Maven 3.9+ (optional when using Maven Wrapper).

For Docker deployment:

- Docker Desktop or Docker Engine.
- Docker Compose.

### 1. Clone Repository

```bash
git clone https://github.com/Bhavendan/ecommerce-app.git

cd ecommerce-app
```

### 2. Configure Database

Create the database if running MySQL locally:

```sql
CREATE DATABASE ecommerce_db
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;
```

Configure the required environment variables before starting the backend.

### 3. Build Backend

Windows:

```powershell
.\mvnw.cmd clean package
```

Linux/macOS:

```bash
./mvnw clean package
```

### 4. Run Backend

Windows:

```powershell
.\mvnw.cmd spring-boot:run
```

Linux/macOS:

```bash
./mvnw spring-boot:run
```

Backend runs at:

```text
http://localhost:8080
```

---

## Docker Deployment

The backend supports containerized deployment using Docker and Docker Compose.

Docker Compose is used to manage the Spring Boot application and MySQL database together.

### Docker Architecture

```text
             Docker Compose
                   |
          +--------+--------+
          |                 |
          v                 v
   Spring Boot App       MySQL 8.0
     Container           Container
          |                 |
          |                 v
          |            mysql_data
          |           Persistent Volume
          |
          v
      Port 8080
          |
          v
     API Clients
```

### 1. Configure Environment Variables

Create a `.env` file in the project root.

Example:

```env
# Database Configuration
DB_NAME=ecommerce_db
DB_USERNAME=root
DB_PASSWORD=replace_with_secure_password

# JWT Configuration
JWT_SECRET=replace_with_a_secure_256_bit_or_longer_secret
```

Use a strong, randomly generated JWT secret.

Never commit the actual `.env` file to GitHub.

### 2. Build and Start Containers

From the project root:

```bash
docker compose up --build -d
```

This builds the application image and starts the configured services.

### 3. Check Container Status

```bash
docker compose ps
```

### 4. View Application Logs

Backend logs:

```bash
docker compose logs -f app
```

MySQL logs:

```bash
docker compose logs -f mysql
```

### 5. Stop Containers

```bash
docker compose down
```

### 6. Stop Containers and Remove Database Volume

```bash
docker compose down -v
```

**Warning:** This removes the persistent database volume and deletes stored database data. Do not use this command when you want to preserve your data.

### 7. Rebuild Backend Image

After backend code changes:

```bash
docker compose build app
docker compose up -d app
```

To rebuild all services:

```bash
docker compose up --build -d
```

### 8. Access Backend

```text
http://localhost:8080
```

Swagger documentation:

```text
http://localhost:8080/swagger-ui/index.html
```

### Docker Configuration

The backend uses a multi-stage Docker build:

- Maven stage: Compiles and packages the Spring Boot application.
- Java 21 runtime stage: Runs the generated JAR.
- MySQL container: Provides persistent relational database storage.
- Docker Compose: Manages services and container networking.

The application image does not require a pre-built local JAR.

---

## Frontend Setup

The frontend is built using React and Vite.

### Prerequisites

- Node.js.
- npm.
- Running backend API.

### 1. Navigate to Frontend

```bash
cd frontend
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Backend API URL

Configure the frontend API base URL according to the existing Axios configuration.

For local development:

```env
VITE_API_URL=http://localhost:8080
```

Make sure the variable name matches the existing frontend implementation.

### 4. Start Development Server

```bash
npm run dev
```

### 5. Build Frontend

```bash
npm run build
```

### 6. Run Frontend Tests

```bash
npm run test
```

The frontend development server is generally available at:

```text
http://localhost:5173
```

---

## Environment Configuration

The application uses environment variables to separate configuration from application source code.

| Variable | Purpose |
|---|---|
| `DB_HOST` | Database hostname |
| `DB_PORT` | Database port |
| `DB_NAME` | Database name |
| `DB_USERNAME` | Database username |
| `DB_PASSWORD` | Database password |
| `JWT_SECRET` | JWT signing secret |
| `ADMIN_EMAIL` | Optional administrator seed email |
| `ADMIN_PASSWORD` | Optional administrator seed password |
| `ADMIN_NAME` | Optional administrator seed name |

For Docker deployment, the database hostname should match the MySQL service name configured in Docker Compose.

For local development, the database hostname is generally `localhost`.

Do not store actual passwords, JWT secrets, or administrator credentials in source control.

---

## Testing

### Backend Testing

Run the backend test suite:

```bash
./mvnw test
```

Windows:

```powershell
.\mvnw.cmd test
```

Compile the backend:

```bash
./mvnw clean compile
```

Package the application:

```bash
./mvnw clean package
```

### Frontend Testing

```bash
cd frontend

npm run test
```

Build verification:

```bash
npm run build
```

### Important Integration Test Scenarios

- User registration and login.
- JWT authentication and role-based access.
- Product CRUD operations.
- Cart item addition, update and removal.
- Inventory availability validation.
- Order checkout and creation.
- Concurrent inventory reservation.
- Order cancellation and stock release.
- Order shipment and stock deduction.
- Inventory movement audit records.
- Unauthorized and forbidden requests.
- Data persistence after Docker container restart.

---

## API Documentation (Swagger / OpenAPI)

The application uses Springdoc OpenAPI for interactive API documentation.

Once the backend is running:

**Swagger UI:**

```text
http://localhost:8080/swagger-ui/index.html
```

**OpenAPI Specification:**

```text
http://localhost:8080/v3/api-docs
```

### Testing Authenticated APIs

1. Register or log in through `/api/public/login`.
2. Copy the JWT token returned by the API.
3. Open Swagger UI.
4. Click the **Authorize** button.
5. Enter:

```text
Bearer YOUR_JWT_TOKEN
```

6. Authorize and test protected endpoints.

---

## Security

The application follows several security practices:

- Stateless JWT authentication.
- BCrypt password hashing.
- Role-based authorization.
- Protected administrative endpoints.
- Customer ownership validation.
- Input validation.
- Centralized exception handling.
- Environment-based secret configuration.
- Database constraints and transactional integrity.

Sensitive credentials must be provided through environment variables rather than committed to the repository.

---

## Future Improvements

Potential enhancements for future development:

- Payment gateway integration.
- Multiple warehouse support.
- Order tracking integration.
- Product reviews and ratings.
- Email notifications.
- Advanced sales analytics.
- Automated integration and end-to-end testing.
- CI/CD pipeline.
- Production database migration management.

---

## Author

**Bhavendan G**

GitHub: [@Bhavendan](https://github.com/Bhavendan)

Project Repository: [ecommerce-app](https://github.com/Bhavendan/ecommerce-app)

---

## License

This project is developed for educational and portfolio purposes.
