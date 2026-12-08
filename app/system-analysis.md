# System Analysis & Design Document
## ShopFlow — E-commerce Order & Inventory Management System

**Document version:** 1.0  
**Prepared by:** Systems Analysis  
**Audience:** Development team / academic reviewer  
**All design decisions are labeled [ASSUMPTION] where the system brief was not provided by a client.**

---

## Assumptions

| # | Assumption |
|---|-----------|
| A1 | The system is a web-based application accessible via browser. [ASSUMPTION] |
| A2 | Target market is small-to-medium businesses (SMBs) selling physical goods. [ASSUMPTION] |
| A3 | Tech stack: React (frontend), Node.js + Express (backend), PostgreSQL (database), Redis (cache). [ASSUMPTION] |
| A4 | The system does not manufacture goods; it tracks existing stock. [ASSUMPTION] |
| A5 | Payment processing is delegated to a third-party gateway (e.g., Stripe). [ASSUMPTION] |
| A6 | The system must support up to 10,000 concurrent users at launch. [ASSUMPTION] |
| A7 | Hosting is cloud-based (AWS). [ASSUMPTION] |
| A8 | Compliance requirement: GDPR for EU customer data. [ASSUMPTION] |

---

## 1. System Overview

### 1.1 Purpose
ShopFlow is a web-based order and inventory management system that enables
small-to-medium e-commerce businesses to receive customer orders, manage
product stock levels, process fulfillment, and track shipments from a single
interface. It eliminates the manual coordination between sales channels,
warehouse staff, and shipping carriers that causes stock discrepancies and
delayed fulfillment.

### 1.2 Scope
**In scope:**
- Customer-facing storefront (product catalog, cart, checkout)
- Order lifecycle management (placed → confirmed → packed → shipped → delivered)
- Inventory tracking (stock levels, low-stock alerts, restock requests)
- Admin dashboard (sales reports, user management, product management)
- Integration with one payment gateway (Stripe) and one shipping carrier API (FedEx)

**Out of scope:**
- Manufacturing or procurement beyond restock requests
- Multi-currency or multi-language support (v1)
- Mobile native apps (v1 is browser-only)
- Returns and refunds processing (planned for v2)

### 1.3 System Boundaries

```mermaid
graph LR
    Customer["👤 Customer"] -->|Browse / Order| Storefront
    Admin["👤 Admin"] -->|Manage| Dashboard
    Staff["👤 Warehouse Staff"] -->|Fulfill| FulfillmentUI

    subgraph ShopFlow System Boundary
        Storefront["Storefront UI"]
        Dashboard["Admin Dashboard"]
        FulfillmentUI["Fulfillment UI"]
        API["REST API Layer"]
        DB[("PostgreSQL DB")]
        Cache[("Redis Cache")]
        Storefront --> API
        Dashboard --> API
        FulfillmentUI --> API
        API --> DB
        API --> Cache
    end

    API -->|Payment request| Stripe["💳 Stripe API"]
    API -->|Shipment booking| FedEx["🚚 FedEx API"]
    API -->|Email notifications| SES["📧 AWS SES"]
```

---

## 2. Requirements

### 2.1 Functional Requirements

| ID | Requirement | Acceptance Criterion |
|----|-------------|----------------------|
| FR-01 | A customer shall be able to register an account using email and password. | Account is created and a confirmation email is sent within 30 seconds. |
| FR-02 | A customer shall be able to search and filter products by name, category, and price range. | Search returns results in ≤ 2 seconds for a catalog of 10,000 SKUs. |
| FR-03 | A customer shall be able to add products to a cart and modify quantities before checkout. | Cart persists across sessions for logged-in users. |
| FR-04 | The system shall process payment via Stripe and confirm the order within 10 seconds of payment submission. | Order status changes to "Confirmed" and a confirmation email is sent on successful charge. |
| FR-05 | The system shall decrement stock level by the ordered quantity immediately upon order confirmation. | Stock count in DB matches physical count after 100 consecutive orders in load test. |
| FR-06 | The system shall alert the admin when any product's stock falls below a configurable threshold. | Email alert is sent within 60 seconds of the stock crossing the threshold. |
| FR-07 | Warehouse staff shall be able to mark an order as "Packed" and generate a shipping label via FedEx API. | Label PDF is generated and tracking number is saved to the order record. |
| FR-08 | The system shall update order status to "Shipped" and notify the customer when a tracking number is assigned. | Customer receives email with tracking link within 2 minutes of label generation. |
| FR-09 | An admin shall be able to add, edit, and deactivate products including images, price, and stock quantity. | Changes are reflected in the storefront within 5 seconds. |
| FR-10 | The system shall provide an admin dashboard showing daily sales totals, top 10 products, and low-stock items. | Dashboard data reflects transactions up to 5 minutes ago. |
| FR-11 | An admin shall be able to create staff accounts with role-based access (Admin, Warehouse Staff). | Staff accounts cannot access financial reports; verified by UI and API tests. |
| FR-12 | A customer shall be able to view their full order history with status and tracking information. | All orders placed by the account are listed, sorted by date descending. |

### 2.2 Non-Functional Requirements

| ID | Requirement | Metric / Criterion |
|----|-------------|-------------------|
| NFR-01 | **Performance** — The storefront pages shall load within 2 seconds under normal load. | Measured at p95 with 1,000 concurrent users via load test (e.g., k6). |
| NFR-02 | **Scalability** — The system shall support up to 10,000 concurrent users without degradation. | Horizontal scaling via AWS auto-scaling group; tested at 10,000 VUs. |
| NFR-03 | **Availability** — The system shall achieve 99.9% uptime per calendar month. | Equates to ≤ 43.8 minutes downtime/month; monitored via AWS CloudWatch. |
| NFR-04 | **Security** — All data in transit shall be encrypted using TLS 1.2 or higher. | Verified by SSL Labs scan returning grade A or higher. |
| NFR-05 | **Security** — Passwords shall be hashed using bcrypt with a minimum cost factor of 12. | Verified by code review and unit test asserting hash format. |
| NFR-06 | **Data integrity** — Stock decrements and order creation shall execute within a single ACID transaction. | No orphaned orders or negative stock counts after 10,000 simulated concurrent purchases. |
| NFR-07 | **Compliance** — Personal data for EU customers shall be stored and processable per GDPR. | Data deletion request fulfilled within 72 hours; audit log maintained. |
| NFR-08 | **Maintainability** — The codebase shall maintain ≥ 80% unit test coverage. | Enforced by CI pipeline; build fails below threshold. |
| NFR-09 | **Recoverability** — The database shall be backed up daily with a recovery point objective (RPO) of 24 hours. | Restore drill completes successfully within a 4-hour recovery time objective (RTO). |
| NFR-10 | **Usability** — The checkout flow shall be completable in ≤ 5 steps. | Verified by usability walkthrough; no mandatory step may be skipped or hidden. |

---

## 3. Architecture & Components

### 3.1 Architectural Style
ShopFlow uses a **three-tier architecture** (Presentation → Application → Data) deployed on AWS, with a RESTful API as the contract between tiers. [ASSUMPTION]

### 3.2 Component Diagram

```mermaid
graph TD
    subgraph Presentation Tier
        A["React SPA<br/>(Storefront + Admin + Fulfillment)"]
    end

    subgraph Application Tier
        B["Node.js / Express REST API"]
        C["Auth Service<br/>(JWT + bcrypt)"]
        D["Order Service"]
        E["Inventory Service"]
        F["Notification Service"]
        G["Report Service"]
        B --> C
        B --> D
        B --> E
        B --> F
        B --> G
    end

    subgraph Data Tier
        H[("PostgreSQL<br/>Primary DB")]
        I[("Redis<br/>Session & Cache")]
    end

    subgraph External Services
        J["Stripe API"]
        K["FedEx Shipping API"]
        L["AWS SES (Email)"]
        M["AWS S3 (Images)"]
    end

    A -->|HTTPS / JSON| B
    D -->|Charge| J
    D -->|Book shipment| K
    F -->|Send email| L
    E -->|Product images| M
    B --> H
    B --> I
```

### 3.3 Component Responsibilities

| Component | Responsibility |
|-----------|---------------|
| React SPA | Renders Storefront, Admin Dashboard, and Fulfillment UI; communicates exclusively via REST API. |
| Express REST API | Routes requests, enforces authentication/authorization, orchestrates service calls. |
| Auth Service | Issues and validates JSON Web Tokens (JWTs); hashes and verifies passwords. |
| Order Service | Manages order lifecycle state machine; coordinates payment and stock decrement in one transaction. |
| Inventory Service | Maintains stock levels; triggers low-stock alerts; exposes stock-check endpoint. |
| Notification Service | Sends transactional emails (order confirmation, shipping, low-stock) via AWS SES. |
| Report Service | Aggregates sales data from DB; serves dashboard metrics with Redis-cached results (5-min TTL). |
| PostgreSQL | Stores all persistent data; enforces referential integrity and ACID transactions. |
| Redis | Caches report query results and stores session tokens; TTL-managed. |

---

## 4. Data Model

### 4.1 Entity-Relationship Diagram

```mermaid
erDiagram
    CUSTOMER {
        uuid    customer_id PK
        string  email       UK
        string  password_hash
        string  full_name
        string  phone
        boolean is_active
        timestamp created_at
    }

    ADDRESS {
        uuid    address_id  PK
        uuid    customer_id FK
        string  line1
        string  line2
        string  city
        string  postal_code
        string  country_code
    }

    PRODUCT {
        uuid    product_id  PK
        string  sku         UK
        string  name
        text    description
        decimal price
        int     stock_qty
        int     low_stock_threshold
        uuid    category_id FK
        boolean is_active
        timestamp updated_at
    }

    CATEGORY {
        uuid    category_id PK
        string  name        UK
        string  slug        UK
    }

    ORDER {
        uuid    order_id    PK
        uuid    customer_id FK
        uuid    address_id  FK
        string  status
        decimal total_amount
        string  stripe_payment_id
        timestamp placed_at
        timestamp updated_at
    }

    ORDER_ITEM {
        uuid    item_id     PK
        uuid    order_id    FK
        uuid    product_id  FK
        int     quantity
        decimal unit_price
    }

    SHIPMENT {
        uuid    shipment_id PK
        uuid    order_id    FK
        string  carrier
        string  tracking_number UK
        string  label_url
        timestamp shipped_at
    }

    STAFF {
        uuid    staff_id    PK
        string  email       UK
        string  password_hash
        string  full_name
        string  role
        boolean is_active
    }

    CUSTOMER ||--o{ ADDRESS     : "has"
    CUSTOMER ||--o{ ORDER       : "places"
    ORDER    ||--o{ ORDER_ITEM  : "contains"
    ORDER    ||--o| SHIPMENT    : "fulfilled by"
    ORDER    }o--|| ADDRESS     : "ships to"
    PRODUCT  ||--o{ ORDER_ITEM  : "included in"
    CATEGORY ||--o{ PRODUCT     : "classifies"
```

### 4.2 Key Constraints

| Constraint | Implementation |
|------------|---------------|
| Stock cannot go negative | `CHECK (stock_qty >= 0)` on `PRODUCT`; enforced at DB level. |
| Order total = sum of items | Computed and stored at order creation; re-validated before charge. |
| SKU uniqueness | Unique index on `PRODUCT.sku`. |
| One shipment per order (v1) | Unique constraint on `SHIPMENT.order_id`. |
| Role values | `CHECK (role IN ('admin', 'warehouse_staff'))` on `STAFF.role`. |

---

## 5. Key Processes & Workflows

### 5.1 Order Placement Workflow

```mermaid
sequenceDiagram
    actor C as Customer
    participant UI as React SPA
    participant API as REST API
    participant OS as Order Service
    participant IS as Inventory Service
    participant ST as Stripe API
    participant NS as Notification Service
    participant DB as PostgreSQL

    C->>UI: Clicks "Place Order"
    UI->>API: POST /orders (cart, address, payment token)
    API->>IS: Check stock for each item
    IS->>DB: SELECT stock_qty WHERE sku IN (...)
    DB-->>IS: Stock levels
    IS-->>API: Stock OK / Insufficient
    alt Insufficient stock
        API-->>UI: 409 Conflict — item out of stock
        UI-->>C: Show error
    else Stock available
        API->>ST: Create charge (amount, token)
        ST-->>API: Charge result
        alt Payment failed
            API-->>UI: 402 Payment Required
            UI-->>C: Show payment error
        else Payment succeeded
            API->>OS: Create order + decrement stock (single transaction)
            OS->>DB: BEGIN; INSERT order; INSERT order_items; UPDATE stock; COMMIT
            DB-->>OS: Commit OK
            OS-->>API: order_id
            API->>NS: Send confirmation email
            NS-->>C: Order confirmation email
            API-->>UI: 201 Created (order_id, status=Confirmed)
            UI-->>C: Order confirmation screen
        end
    end
```

### 5.2 Fulfillment Workflow

```mermaid
sequenceDiagram
    actor W as Warehouse Staff
    participant UI as Fulfillment UI
    participant API as REST API
    participant FX as FedEx API
    participant NS as Notification Service
    participant DB as PostgreSQL

    W->>UI: Opens order queue (status=Confirmed)
    UI->>API: GET /orders?status=confirmed
    API->>DB: SELECT orders WHERE status='confirmed'
    DB-->>API: Order list
    API-->>UI: Order list
    W->>UI: Selects order, clicks "Mark Packed"
    UI->>API: PATCH /orders/{id}/status {status: packed}
    API->>DB: UPDATE order SET status='packed'
    W->>UI: Clicks "Generate Shipping Label"
    UI->>API: POST /shipments (order_id, dimensions, weight)
    API->>FX: Book shipment
    FX-->>API: tracking_number, label_url
    API->>DB: INSERT shipment; UPDATE order SET status='shipped'
    API->>NS: Send shipping email to customer
    NS-->>C: Shipping notification with tracking link
    API-->>UI: 201 Created (tracking_number)
    UI-->>W: Display label PDF link
```

### 5.3 Low-Stock Alert Workflow

```
1. On every stock decrement (post-order), Inventory Service reads
   updated stock_qty from DB.
2. If stock_qty <= low_stock_threshold for any item, Inventory Service
   publishes an internal event: LOW_STOCK {product_id, sku, stock_qty}.
3. Notification Service receives the event and queries STAFF table for
   all active admins.
4. Notification Service sends one email per admin via AWS SES within
   60 seconds (NFR requirement).
5. Admin logs in, navigates to Inventory > Low Stock panel, and
   manually updates stock_qty (restock action).
```

---

## 6. Security, Reliability & Scalability

### 6.1 Security

| Area | Control | Standard / Tool |
|------|---------|----------------|
| Transport | TLS 1.2+ on all endpoints | AWS ACM certificate; enforced at load balancer |
| Authentication | JWT (HS256, 1-hour expiry) + refresh token (7-day, stored in HttpOnly cookie) | RFC 7519 |
| Password storage | bcrypt, cost factor 12 | OWASP Password Storage Cheat Sheet |
| Authorization | Role-based access control (RBAC): Customer / Warehouse Staff / Admin | Middleware checks role on every protected route |
| Input validation | Schema validation on all API inputs | Joi (Node.js library) |
| SQL injection | Parameterized queries only; no string-interpolated SQL | pg (node-postgres) prepared statements |
| PII protection | Customer PII fields encrypted at rest using AES-256 (AWS RDS encryption) | GDPR Art. 32 |
| Rate limiting | 100 requests/minute per IP on auth endpoints | express-rate-limit |
| Secrets management | No secrets in code; all credentials in AWS Secrets Manager | AWS best practice |

### 6.2 Reliability

| Mechanism | Detail |
|-----------|--------|
| Database transactions | Order creation + stock decrement wrapped in a single PostgreSQL ACID transaction; rollback on any failure. |
| Idempotency keys | Stripe charge calls include an idempotency key (order_id) to prevent double-charges on retries. |
| Health checks | `/health` endpoint polled every 30 seconds by AWS ALB; unhealthy instances removed from rotation. |
| Database replication | PostgreSQL read replica for report queries; primary for writes. Failover via AWS RDS Multi-AZ. |
| Backups | Automated daily RDS snapshots retained for 7 days; point-in-time recovery enabled. |
| Circuit breaker | Calls to Stripe and FedEx wrapped in a circuit breaker (e.g., opossum library); open state returns 503 with user-friendly message. |

### 6.3 Scalability

| Layer | Strategy |
|-------|---------|
| Application tier | Stateless Express API instances behind AWS Application Load Balancer (ALB); auto-scaling group scales at 70% CPU. |
| Session state | Stored in Redis (not in-process), so any API instance can serve any request. |
| Cache | Redis caches report query results with 5-minute TTL, reducing DB read load on the primary. |
| Database | Read replica absorbs reporting queries; primary handles only writes and transactional reads. |
| Static assets | Product images served from AWS S3 via CloudFront CDN; not served by the API. |
| Future sharding | `customer_id` and `order_id` use UUID v4 to allow future horizontal DB sharding without key conflicts. |

---

## 7. Risks, Limitations & Recommended Improvements

### 7.1 Risk Register

| ID | Risk | Likelihood | Impact | Mitigation |
|----|------|------------|--------|-----------|
| R-01 | Race condition: two customers buy the last unit simultaneously | Medium | High | PostgreSQL row-level lock (`SELECT FOR UPDATE`) on stock row during order transaction. |
| R-02 | Stripe API downtime blocks all checkouts | Low | Critical | Circuit breaker returns graceful error; display "try again" to customer; alert ops team. |
| R-03 | FedEx API changes break label generation | Medium | High | Wrap FedEx calls in an adapter interface; swap implementation without changing Order Service. |
| R-04 | Redis cache failure causes stale or missing report data | Low | Medium | Report Service falls back to direct DB query on Redis miss; alert on repeated misses. |
| R-05 | GDPR data deletion request not fulfilled in time | Low | High | Automated deletion job triggered on request; audit log records completion timestamp. |
| R-06 | Accidental admin privilege escalation | Low | Critical | RBAC enforced at API middleware level and tested in CI; no self-promotion endpoint exists. |
| R-07 | Database growth degrades query performance over time | Medium | Medium | Partition `ORDER` table by `placed_at` year; archive orders older than 3 years to cold storage. |

### 7.2 Known Limitations (v1)

| Limitation | Planned Resolution |
|------------|-------------------|
| No returns / refunds flow | Designed for v2; Stripe refund API is already integrated for payment reversal. |
| Single currency (USD) only | Multi-currency support deferred; `price` stored as `DECIMAL(10,2)` with no currency column yet. |
| Single carrier (FedEx) | Carrier adapter pattern allows adding UPS, DHL in v2 without core changes. |
| No real-time stock updates to storefront | WebSocket or SSE push planned for v2 to reflect live stock on product pages. |
| Manual restock only | Supplier API integration and purchase order generation planned for v2. |

### 7.3 Recommended Improvements (Priority Order)

1. **Race condition fix (immediate):** Add `SELECT FOR UPDATE` on the stock row inside the order transaction before any v1 go-live under concurrent load.
2. **Event queue (short term):** Replace direct Notification Service calls with an async queue (AWS SQS) so email failures do not block order confirmation responses.
3. **Audit log (short term):** Add an `audit_log` table recording every mutation to `ORDER`, `PRODUCT`, and `STAFF` with actor, timestamp, and before/after values — required for GDPR compliance investigation.
4. **Returns flow (v2):** Implement return merchandise authorization (RMA) workflow; restock inventory on approved returns; issue Stripe refund.
5. **Supplier integration (v2):** Auto-generate purchase orders to suppliers when stock crosses threshold, reducing manual admin workload.

---

## Summary

ShopFlow is a three-tier, cloud-hosted web application that manages the full e-commerce cycle from product browsing through order fulfillment and shipment tracking. Its core data integrity guarantee — atomic stock decrement and order creation — is enforced at the PostgreSQL transaction level, preventing overselling. Security is layered across transport (TLS), authentication (JWT + bcrypt), authorization (RBAC), and data storage (AES-256 at rest). The stateless API tier and Redis-backed session store allow horizontal scaling to 10,000 concurrent users via AWS auto-scaling. Seven identified risks are all mitigated by existing or planned controls, with the race-condition fix being the highest-priority pre-launch action.

---

## Open Questions

| # | Question | Why It Matters |
|---|----------|---------------|
| Q1 | Will the system need to support multiple storefronts or tenants (multi-tenancy)? | Changes the entire DB schema and auth model if yes. |
| Q2 | Is there a requirement for real-time inventory sync with a physical POS system? | Would require a webhook or polling integration not currently scoped. |
| Q3 | What is the expected product catalog size at launch and at 2-year peak? | Affects indexing strategy and whether full-text search (e.g., Elasticsearch) is needed. |
| Q4 | Are there specific PCI-DSS obligations beyond delegating card data to Stripe? | If the system ever touches raw card numbers, full PCI-DSS scope applies. |
| Q5 | Who is the designated GDPR data controller, and is there a Data Processing Agreement with AWS? | Required before storing any EU customer PII on AWS infrastructure. |
| Q6 | Is mobile app support required within 12 months? | If yes, the REST API contract should be designed with mobile clients in mind from day one. |
