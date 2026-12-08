# FleetCare — Technical Documentation
## Roadside Breakdown Assistance Platform

**Version:** 1.0  
**Prepared for:** Project Adviser / Panel and Development Team  
**Institution:** College of Computer Studies, Mindoro State University  
**Program:** Bachelor of Science in Information Technology  
**Document basis:** Source code read from `C:\wamp64\www\fleetcare` and `C:\directus-fleetcare` on 2026-12-01

---

## Assumptions

| ID | Assumption |
|----|-----------|
| A1 | The 9 Directus collections are: `assistance_requests`, `mechanic_profiles`, `ratings`, `payments`, `request_status_logs`, `service_fees`, `email_templates`, `email_logs`, `subscription_plans`, and `subscriptions`. The first seven were confirmed by direct code references; `subscription_plans` and `subscriptions` were confirmed by the `SetupDirectusCommand` schema definitions. `email_logs` and `email_templates` were confirmed by `NotificationService`. |
| A2 | The exact field list for `assistance_requests`, `ratings`, `service_fees`, `email_templates`, and `email_logs` was inferred from controller code that reads and writes those fields. No Directus API introspection was performed. |
| A3 | The map integration referenced in the code is Google Maps (`config('services.map')`), consistent with the stated pending switch to Leaflet. |
| A4 | The currency for all fees is Philippine Peso (PHP), as confirmed by the Stripe checkout line (`'currency' => 'php'`) and subscription plan seeds. |
| A5 | The 14 use cases referenced in the task prompt are inferred from the route file and controller structure; the exact UC numbering (UC-01 to UC-14) is mapped below. |
| A6 | "Authentication" listed as pending refers to email-verification enforcement and production SMTP, not the login/register flow itself, which is fully implemented. |

---

## 1. System Overview

### 1.1 Purpose

FleetCare is a web-based platform that connects stranded motorists with nearby verified mechanics for roadside breakdown assistance. A motorist submits a request with their GPS location and vehicle details; the system matches them with an available, verified mechanic within a configurable radius; the mechanic travels to the scene, performs the repair, and sets the final service fee; the motorist pays online through Stripe; and either party can then view or submit a rating. The platform also provides subscription plans that reduce or eliminate the dispatch support fee.

### 1.2 Scope

**In scope (implemented):**
- Motorist registration, login, email verification, profile management
- Assistance request submission with GPS pin and vehicle details
- Expanding-radius mechanic matching (Haversine formula, doubles every 2 minutes, capped at 20 km)
- Full job lifecycle: pending → accepted → en_route → arrived → in_progress → completed (or cancelled)
- Real-time-polled tracking page with mechanic location, ETA, and status timeline
- Two-part fee model: support fee (dispatch) + main fee (severity-based, set by mechanic on completion)
- Stripe Checkout payment for both fee types with webhook confirmation
- Star-rating and comment system with live mechanic average recalculation
- Motorist subscription plans (Basic/Plus/Premium) via Stripe recurring billing
- Admin panel: user management, mechanic verification, service fee configuration, subscription plan management, website content editing, reports with CSV export, transactional email template management, manual bulk-email notifications

**Out of scope (v1):**
- Mobile native apps (browser-only)
- Multi-language / multi-currency (PHP only)
- Mechanic-side payment receipt tracking
- Automated refunds

### 1.3 System Boundaries

```mermaid
graph LR
    Motorist["👤 Motorist"] -->|Browser| Laravel
    Mechanic["👤 Mechanic"] -->|Browser| Laravel
    Admin["👤 Administrator"] -->|Browser| Laravel

    subgraph FleetCare System Boundary
        Laravel["Laravel App\nhttp://localhost:8000\nBlade + Tailwind + Vite"]
        MySQL_L[("MySQL fleetcare DB\n(Laravel users, sessions)")]
        Laravel -->|Eloquent ORM| MySQL_L
        Laravel -->|HTTP REST API + static token| Directus
        Directus["Directus CMS\nhttp://localhost:8055"]
        MySQL_D[("MySQL directus DB\n(9 collections)")]
        Directus -->|Knex| MySQL_D
    end

    Laravel -->|Stripe PHP SDK| Stripe["💳 Stripe API\n(Checkout + Subscriptions\n+ Webhooks)"]
    Stripe -->|POST /stripe/webhook| Laravel
    Laravel -->|Laravel Mail + SMTP| SMTP["📧 SMTP\n(Mailtrap sandbox)"]
    Laravel -->|map config| Maps["🗺️ Google Maps\n(pending → Leaflet)"]
```

---

## 2. Functional Requirements

### 2.1 Use Case to Requirement Mapping

The 14 use cases are derived from the implemented route groups and confirmed controller logic.

| UC | Use Case | FR ID | Requirement | Acceptance Criterion |
|----|----------|-------|-------------|----------------------|
| UC-01 | Register / Login | FR-01 | A user shall register with first name, last name, phone, email, password, and role (motorist or mechanic). On registration, a mechanic profile record is created in Directus in the same DB transaction. | Account exists in `users` table; `mechanic_profiles` record exists in Directus for mechanic registrants; confirmation email sent. |
| UC-01 | Register / Login | FR-02 | A user shall log in with email and password; on success, the system redirects to the role-specific dashboard. Suspended accounts are logged out immediately with an error message. | Motorist → `/motorist`; mechanic → `/mechanic`; admin → `/admin`; suspended user → login page with "suspended" message. |
| UC-02 | Submit Assistance Request | FR-03 | A motorist shall submit a request with vehicle make, model, plate number, issue category, severity, optional notes, GPS coordinates, and address text. The system shall reject submission if an active request already exists. | Record created in `assistance_requests` with `status = pending`; support payment row created in `payments`; `request_status_logs` entry created; redirect to tracking page. |
| UC-02 | Submit Assistance Request | FR-04 | The system shall look up the active support fee and compute the support-fee quote applying any subscription discount before displaying the request form. | Support fee shown on form matches `service_fees` record where `type = support` and `is_active = true`; discount applied if motorist has an active Plus or Premium subscription. |
| UC-03 | Track Request | FR-05 | A motorist shall be able to view the live status of their active request including mechanic name, phone, star rating, last-known location, straight-line ETA in minutes, and a timestamped timeline of all status changes. | Tracking page renders mechanic details when `mechanic_id` is set; ETA computed as `ceil(distance_km / 30 * 60)` minutes. |
| UC-03 | Track Request | FR-06 | A motorist shall be able to cancel a request whose status is `pending` or `accepted`. | `assistance_requests.status` updated to `cancelled`; cancellation log entry created; redirect to tracking page with confirmation. |
| UC-04 | Pay for Service | FR-07 | A motorist shall be able to pay an `unpaid` payment row via Stripe Checkout (mode = payment, currency PHP). On successful checkout, the payment row `status` is updated to `paid`. | Stripe session created; on redirect to success URL, Stripe session retrieved and metadata verified; `payments` record updated to `paid`; notification email sent. |
| UC-04 | Pay for Service | FR-08 | The Stripe webhook endpoint shall verify the `Stripe-Signature` header and update the matching `payments` record to `paid` for `checkout.session.completed` events. | Webhook returns HTTP 200 and `payments.status = paid`; returns HTTP 400 for invalid signatures. |
| UC-05 | Rate Mechanic | FR-09 | A motorist shall be able to submit a 1–5 star rating and optional comment for a completed request exactly once. After submission, the mechanic's `rating_avg` and `rating_count` in `mechanic_profiles` shall be recalculated from all their ratings. | Second submission redirected with "already rated" message; `ratings` record created; `mechanic_profiles.rating_avg` equals rounded mean of all star values. |
| UC-06 | Accept / Decline Job | FR-10 | A verified, available mechanic shall see only pending requests within their current expanding radius (initial 5 km, doubles every 2 minutes, max 20 km) that they have not previously declined. Jobs are sorted ascending by distance. | Job list excludes declined jobs and jobs beyond radius; Haversine distance shown in km; sorted by `distance_km`. |
| UC-06 | Accept / Decline Job | FR-11 | Accepting a job shall set `assistance_requests.mechanic_id`, update `status` to `accepted`, create a status log, and block the mechanic from accepting further jobs until this one is completed. | Mechanic's job list is empty while an active job exists; second accept attempt returns "finish your active job" error. |
| UC-07 | Update Job Status | FR-12 | A mechanic shall advance a job through the status sequence: `accepted` → `en_route` → `arrived` → `in_progress`. Out-of-order transitions shall be rejected. | Submitting `en_route` when status is `arrived` returns "not allowed" error; each valid transition creates a `request_status_logs` record. |
| UC-08 | Complete Job | FR-13 | A mechanic shall complete a job in `in_progress` status by entering a final main fee within the min–max range configured for the request's severity in `service_fees`. On completion, a `main` payment row is created and the mechanic's `is_available` is set to `true`. | Fee outside range returns a validation error naming the exact allowed range; `assistance_requests.status = completed`; `payments` record created with `type = main` and `status = unpaid`; `mechanic_profiles.is_available = true`. |
| UC-09 | Manage Users & Mechanics | FR-14 | An admin shall be able to list, search, filter, suspend/activate, and add mechanic accounts. Verifying a mechanic profile sets `mechanic_profiles.is_verified = true` and sends a `mechanic_approved` notification email. | Suspension logs the user out on next request; mechanic profile verification email delivered to mechanic. |
| UC-10 | Manage Service Fees | FR-15 | An admin shall be able to create, update, toggle active status, and delete service fee records (`support` or `main` with severity). Deletion shall be blocked if any payment references the fee; the system shall deactivate it instead. | Duplicate fee (same type + severity) rejected with error; referenced fee deactivated instead of deleted; confirmation flash message shown. |
| UC-11 | Manage Subscriptions | FR-16 | An admin shall be able to create, update, sync to Stripe, toggle, and delete subscription plans. Sync shall create or update the corresponding Stripe Product and Price objects and store their IDs. | `subscription_plans.stripe_product_id` and `stripe_price_id` populated after sync; plan marked inactive cannot be subscribed to. |
| UC-12 | Manage Website Content | FR-17 | An admin shall be able to edit and save site content fields stored in a Directus collection. Changes shall be reflected on the front end immediately. | Content record updated in Directus; Blade view reads from Directus on next page load. |
| UC-13 | View Reports & Export | FR-18 | An admin shall be able to filter assistance-request and payment data by date range and export filtered results as a CSV file. | CSV download triggered by `GET /admin/reports/export` with filter parameters; file contains all matching records. |
| UC-14 | Send Email Notifications | FR-19 | An admin shall be able to manage email templates (create, update, delete) and send a manual bulk email to all users of a selected role. Each sent email shall be logged in the `email_logs` Directus collection. | Bulk send iterates users in chunks of 100; every delivery attempt (success or failure) creates an `email_logs` record with status, recipient, subject, body, and timestamp. |

### 2.2 Non-Functional Requirements

| ID | Category | Requirement | Metric / Criterion |
|----|----------|-------------|-------------------|
| NFR-01 | Performance | The tracking status polling endpoint (`GET /motorist/request/track/status`) shall respond within 2 seconds under normal load. | Measured manually or via browser DevTools; acceptable for a student project. |
| NFR-02 | Security | Passwords shall be hashed with bcrypt at cost factor 12 (configured via `BCRYPT_ROUNDS=12` in `.env`). | Verified in `.env`; Laravel `password` cast applies hashing automatically. |
| NFR-03 | Security | All routes under `/motorist`, `/mechanic`, and `/admin` prefixes shall be protected by the `auth` and `role:{role}` middleware. Cross-role access shall redirect to the user's own dashboard. | Verified in `web.php` route groups and `EnsureRole` middleware. |
| NFR-04 | Security | Stripe webhook payloads shall be verified using the `Stripe-Signature` header before processing. | `StripeWebhookController` calls `Webhook::constructEvent()` with the configured webhook secret; returns HTTP 400 on failure. |
| NFR-05 | Reliability | Mechanic profile creation during registration shall be wrapped in a database transaction (`DB::transaction`) so that a Directus failure rolls back the MySQL user record. | Verified in `DirectusAuthController::register()`; `DirectusException` is caught and registration is aborted. |
| NFR-06 | Reliability | All Directus API calls shall time out after 10 seconds (`TIMEOUT_SECONDS = 10` in `DirectusClient`). | Verified in source; `ConnectionException` is caught and re-thrown as `DirectusException`. |
| NFR-07 | Usability | The UI shall use a consistent dark navy theme with orange gradient action buttons and hazard-stripe card borders, as implemented in Tailwind CSS. | Visual consistency verified by running the app. |
| NFR-08 | Maintainability | All Directus data access from the application layer shall go through `DirectusClient` using a static admin token; no raw HTTP calls shall be made outside this service. | Enforced by convention; `DirectusSchemaManager` uses the same token for schema operations. |
| NFR-09 | Compliance | Email delivery failures shall not throw exceptions visible to the user; they shall be logged via `Log::error` and the failed status recorded in `email_logs`. | Verified in `NotificationService::notifyUser()` and `notifyRequestEvent()` which catch `Throwable`. |
| NFR-10 | Scalability | Session storage shall use the `database` driver (MySQL) so that multiple PHP processes can share session state without a file-system dependency. | `SESSION_DRIVER=database` in `.env`; `sessions` table created by migration. |

---

## 3. Architecture & Components

### 3.1 Architectural Style

FleetCare uses a **split-backend architecture**: Laravel acts as the application and presentation layer (MVC with Blade templates), while Directus serves as the headless CMS and data layer for all domain data. User identity and authentication are handled entirely by Laravel (MySQL `users` table, Eloquent, Laravel Auth). All domain records (requests, payments, ratings, etc.) are stored in a separate MySQL database managed by Directus and accessed via Directus's REST API using a static admin bearer token.

### 3.2 Component Diagram

```mermaid
graph TD
    subgraph Browser
        UI["Blade Views\n(Tailwind CSS, Vite-compiled JS)"]
    end

    subgraph Laravel Application — C:/wamp64/www/fleetcare
        Router["web.php Routes"]
        Middleware["Middleware\nEnsureRole\nRequireEmailVerification\nConfirmPasswordForEmailChange"]
        subgraph Controllers
            AuthCtrl["DirectusAuthController\n(register, login, logout, dashboard)"]
            MotoristCtrl["Motorist Controllers\n(Request, Tracking, Payment,\nSubscription, Rating)"]
            MechanicCtrl["Mechanic Controllers\n(Dashboard, ReceiveJob,\nUpdateJobStatus, CompleteJob)"]
            AdminCtrl["Admin Controllers\n(Dashboard, Users, Services,\nSubscriptions, Content,\nReports, Notifications)"]
            WebhookCtrl["StripeWebhookController"]
        end
        subgraph Services
            DirectusClient["DirectusClient\n(CRUD wrapper + pagination)"]
            DirectusSchema["DirectusSchemaManager\n(schema provisioning)"]
            AdminData["AdminDirectusData\n(admin query helpers)"]
            MotoristReqSvc["MotoristRequestService\n(request ownership queries)"]
            MechanicSvc["MechanicWorkflowService\n(profile, radius, timeline)"]
            MotoristSubSvc["MotoristSubscriptionService\n(plans, Stripe sync, quotes)"]
            NotifSvc["NotificationService\n(email templates + delivery)"]
        end
        UserModel["User Model\n(Eloquent, MustVerifyEmail)"]
        MySQL_L[("MySQL: fleetcare\nusers, sessions,\npassword_reset_tokens,\ncache, jobs")]
    end

    subgraph Directus CMS — C:/directus-fleetcare — port 8055
        DirectusAPI["Directus REST API\n/items/{collection}"]
        MySQL_D[("MySQL: directus\n9 collections")]
        DirectusAPI --> MySQL_D
    end

    subgraph External Services
        Stripe["Stripe API\n(Checkout, Subscriptions,\nWebhook events)"]
        SMTP["SMTP Server\n(Mailtrap sandbox)"]
        GMaps["Google Maps\n(pending → Leaflet)"]
    end

    UI -->|form POST / GET| Router
    Router --> Middleware
    Middleware --> Controllers
    Controllers --> Services
    Controllers --> UserModel
    UserModel --> MySQL_L
    DirectusClient -->|Bearer token REST| DirectusAPI
    MotoristSubSvc -->|Stripe SDK| Stripe
    WebhookCtrl -->|Webhook::constructEvent| Stripe
    NotifSvc -->|Mail::raw / SMTP| SMTP
    UI -->|map JS embed| GMaps
```

### 3.3 Component Responsibilities

| Component | Responsibility |
|-----------|---------------|
| `DirectusAuthController` | Handles register, login, logout, and role-based dashboard redirect. Wraps mechanic profile creation in a DB transaction. |
| `Motorist/RequestController` | Creates assistance requests in Directus; checks for active requests; computes support fee quote; logs initial status. |
| `Motorist/TrackingController` | Renders tracking page and serves the JSON polling endpoint (`/motorist/request/track/status`); computes straight-line ETA; builds status timeline. |
| `Motorist/PaymentController` | Creates Stripe Checkout sessions; verifies payment on success redirect; lazily creates the `main` payment row if missing on completed requests. |
| `Motorist/RatingController` | Prevents duplicate ratings; recalculates `rating_avg` and `rating_count` on the mechanic profile after every new rating. |
| `Motorist/SubscriptionController` | Subscribes, switches, cancels, and resumes Stripe subscriptions via `MotoristSubscriptionService`. |
| `Mechanic/ReceiveJobController` | Filters pending requests to those within the mechanic's current expanding radius; excludes declined jobs; exposes a JSON refresh endpoint. |
| `Mechanic/UpdateJobStatusController` | Enforces the linear status state machine (`accepted → en_route → arrived → in_progress`) and logs each transition. |
| `Mechanic/CompleteJobController` | Validates the final main fee against the configured range; marks the job completed; creates the main payment row; re-enables mechanic availability. |
| `Admin/*Controllers` | Manage users, mechanic verification, service fees, subscription plans, site content, reports, and email notifications. |
| `StripeWebhookController` | Verifies Stripe webhook signature; handles `checkout.session.completed`, subscription lifecycle events, and invoice events. |
| `DirectusClient` | Wraps all Directus REST calls (GET, POST, PATCH, DELETE); handles pagination (`listAll`, `ids`); throws typed `DirectusException` on errors; redacts tokens from error messages. |
| `MechanicWorkflowService` | Computes Haversine distances; determines current expanding radius; builds status timeline arrays; checks mechanic access eligibility. |
| `NotificationService` | Manages email templates in Directus; replaces `{placeholder}` tokens; sends emails via `Mail::raw`; logs every attempt to `email_logs`. |
| `MotoristSubscriptionService` | Fetches plans; computes support fee discounts and free-dispatch allowances; syncs subscriptions with Stripe; handles webhook events for subscription lifecycle. |

---

## 4. Data Model

### 4.1 Split Database Architecture

FleetCare uses **two MySQL databases on the same WAMP instance**:

- **`fleetcare`** (managed by Laravel/Eloquent): user identity, authentication, sessions.
- **`directus`** (managed by Directus): all domain data across 9 collections.

The two databases are linked by `laravel_user_id` (integer FK by convention, not enforced at the DB level because they are in different databases).

### 4.2 Laravel MySQL Tables

```mermaid
erDiagram
    users {
        bigint id PK
        string name
        string first_name
        string last_name
        string email UK
        timestamp email_verified_at
        string password
        string phone
        string role
        string status
        string remember_token
        timestamp created_at
        timestamp updated_at
    }

    sessions {
        string id PK
        bigint user_id FK
        string ip_address
        text user_agent
        longtext payload
        int last_activity
    }

    password_reset_tokens {
        string email PK
        string token
        timestamp created_at
    }

    users ||--o{ sessions : "has"
```

**`users.role`** values: `motorist`, `mechanic`, `admin`  
**`users.status`** values: `active`, `suspended`

### 4.3 Directus Collections (ERD)

```mermaid
erDiagram
    mechanic_profiles {
        int id PK
        int laravel_user_id UK
        boolean is_verified
        boolean is_available
        float rating_avg
        int rating_count
        float last_lat
        float last_lng
        timestamp last_seen_at
        timestamp date_created
        timestamp date_updated
    }

    assistance_requests {
        int id PK
        int motorist_id
        int mechanic_id
        string vehicle_make
        string vehicle_model
        string plate_number
        string issue_category
        string severity
        text notes
        float lat
        float lng
        string address_text
        float radius_km
        string status
        json declined_by
        timestamp accepted_at
        timestamp completed_at
        decimal final_main_fee
        text work_notes
        timestamp date_created
        timestamp date_updated
    }

    request_status_logs {
        int id PK
        int request_id FK
        string status
        int changed_by
        string note
        timestamp date_created
    }

    payments {
        int id PK
        int request_id FK
        string type
        decimal original_amount
        int discount_percent
        decimal amount
        string status
        string stripe_session_id
        timestamp paid_at
        timestamp date_created
        timestamp date_updated
    }

    ratings {
        int id PK
        int request_id FK
        int motorist_id
        int mechanic_id
        int stars
        text comment
        timestamp date_created
    }

    service_fees {
        int id PK
        string name
        string type
        string severity
        decimal amount
        decimal min_amount
        decimal max_amount
        boolean is_active
        timestamp date_created
        timestamp date_updated
    }

    subscription_plans {
        int id PK
        string name
        string slug UK
        text description
        decimal price
        string currency
        string interval
        int support_fee_discount_percent
        int free_support_requests_per_month
        string stripe_product_id
        string stripe_price_id
        boolean is_active
        int sort
        timestamp date_created
        timestamp date_updated
    }

    subscriptions {
        int id PK
        int user_id UK
        int plan_id FK
        string status
        string stripe_customer_id
        string stripe_subscription_id
        string stripe_checkout_session_id
        timestamp current_period_start
        timestamp current_period_end
        boolean cancel_at_period_end
        timestamp canceled_at
        timestamp date_created
        timestamp date_updated
    }

    email_templates {
        int id PK
        string name UK
        string subject
        text body
        timestamp date_created
        timestamp date_updated
    }

    email_logs {
        int id PK
        string recipient
        string subject
        text body
        string status
        timestamp sent_at
        timestamp date_created
    }

    assistance_requests ||--o{ request_status_logs : "logged by"
    assistance_requests ||--o{ payments : "billed by"
    assistance_requests ||--o{ ratings : "rated via"
    subscriptions }o--|| subscription_plans : "belongs to"
```

### 4.4 Key Field Constraints & Notes

| Collection | Field | Constraint / Note |
|------------|-------|-------------------|
| `assistance_requests` | `status` | Values: `pending`, `accepted`, `en_route`, `arrived`, `in_progress`, `completed`, `cancelled` |
| `assistance_requests` | `declined_by` | JSON array of mechanic user IDs (string-cast integers) |
| `assistance_requests` | `radius_km` | Initial value 5; doubles every 2 minutes up to max 20 (computed in PHP, not stored progressively) |
| `payments` | `type` | Values: `support`, `main` |
| `payments` | `status` | Values: `unpaid`, `paid` |
| `service_fees` | `type` | Values: `support`, `main` |
| `service_fees` | `severity` | `NULL` for `support` type; e.g. `low`, `medium`, `high` for `main` type [ASSUMPTION on severity labels] |
| `subscriptions` | `status` | Mirrors Stripe: `incomplete`, `active`, `trialing`, `canceled`, `past_due` |
| `subscription_plans` | `free_support_requests_per_month` | `NULL` = unlimited (Premium plan) |
| `mechanic_profiles` | `laravel_user_id` | Integer referencing `fleetcare.users.id`; cross-database, enforced in application logic only |
| `ratings` | `stars` | Integer 1–5; validation enforced in `StoreRatingRequest` |

---

## 5. Workflows

### 5.1 Request-to-Completion Flow

```mermaid
sequenceDiagram
    actor M as Motorist
    actor W as Mechanic
    participant L as Laravel
    participant D as Directus
    participant N as NotificationService

    M->>L: POST /motorist/request (vehicle, location, severity)
    L->>D: list service_fees (active)
    D-->>L: support fee + main fee for severity
    L->>D: create assistance_requests {status: pending, radius_km: 5}
    L->>D: create request_status_logs {status: pending}
    L->>D: create payments {type: support, status: unpaid/paid}
    L->>N: notifyRequestEvent('request_submitted', ...)
    N-->>M: Confirmation email
    L-->>M: Redirect to /motorist/request/track

    loop Every poll (browser JS)
        M->>L: GET /motorist/request/track/status
        L->>D: list assistance_requests (by id + motorist_id)
        L->>D: list request_status_logs (by request_id)
        D-->>L: current status + logs + mechanic location
        L-->>M: JSON {status, timeline, mechanic, eta_minutes}
    end

    W->>L: GET /mechanic/jobs (or /mechanic/jobs/refresh)
    L->>D: list assistance_requests {status: pending} (up to 200)
    Note over L: Filter by Haversine distance <= current radius
    D-->>L: Nearby pending jobs
    L-->>W: Job list sorted by distance_km

    W->>L: POST /mechanic/jobs/{id}/accept
    L->>D: update assistance_requests {mechanic_id, status: accepted, accepted_at}
    L->>D: create request_status_logs {status: accepted}
    L->>N: notifyRequestEvent('accepted', ...)
    N-->>M: "Mechanic accepted" email
    L-->>W: Redirect to /mechanic/jobs/active

    W->>L: POST /mechanic/jobs/active/status {status: en_route}
    L->>D: update assistance_requests {status: en_route}
    L->>D: create request_status_logs {status: en_route}
    W->>L: POST /mechanic/jobs/active/status {status: arrived}
    L->>D: update + log {status: arrived}
    L->>N: notifyRequestEvent('arrived', ...)
    N-->>M: "Mechanic arrived" email
    W->>L: POST /mechanic/jobs/active/status {status: in_progress}
    L->>D: update + log {status: in_progress}

    W->>L: POST /mechanic/jobs/complete {final_main_fee, work_notes}
    Note over L: Validate fee within service_fees min_amount–max_amount
    L->>D: update assistance_requests {status: completed, final_main_fee, work_notes, completed_at}
    L->>D: create payments {type: main, amount: final_main_fee, status: unpaid}
    L->>D: update mechanic_profiles {is_available: true}
    L->>D: create request_status_logs {status: completed}
    L->>N: notifyRequestEvent('completed', ...)
    N-->>M: "Job completed, final fee: X" email
    L-->>W: Redirect to /mechanic (dashboard)
```

### 5.2 Payment Flow

```mermaid
sequenceDiagram
    actor M as Motorist
    participant L as Laravel
    participant D as Directus
    participant S as Stripe API
    participant WH as Stripe Webhook

    M->>L: GET /motorist/payment?request={id}
    L->>D: list payments {request_id}
    Note over L: Lazy-create main payment row if completed + final_main_fee set + no main row
    D-->>L: Payment records
    L-->>M: Payment page (unpaid amounts + Stripe key)

    M->>L: POST /motorist/payment/{payment_id}/checkout
    L->>D: list payments {id: payment_id}
    Note over L: Verify payment belongs to motorist's request
    L->>S: checkout.sessions.create {mode: payment, currency: php, metadata: {payment_id, request_id, motorist_id}}
    S-->>L: session.id + session.url
    L->>D: update payments {stripe_session_id: session.id}
    L-->>M: Redirect to Stripe Checkout

    M->>S: Completes payment on Stripe-hosted page
    S-->>M: Redirect to /motorist/payment/success?request=X&session_id=Y

    M->>L: GET /motorist/payment/success
    L->>S: checkout.sessions.retrieve(session_id)
    Note over L: Verify metadata.payment_id, request_id, motorist_id
    alt payment_status == 'paid'
        L->>D: update payments {status: paid, paid_at}
        L->>N: notifyRequestEvent('payment_received', ...)
        L-->>M: "Payment confirmed" flash
    else
        L-->>M: "Payment not yet confirmed" flash
    end

    S-->>WH: POST /stripe/webhook (checkout.session.completed)
    WH->>L: Webhook::constructEvent (verify signature)
    L->>D: list payments {id: metadata.payment_id, stripe_session_id: session.id}
    L->>D: update payments {status: paid, paid_at}
    WH-->>S: HTTP 200
```

### 5.3 Rating Flow

```mermaid
sequenceDiagram
    actor M as Motorist
    participant L as Laravel
    participant D as Directus

    M->>L: GET /motorist/rate?request={id}
    L->>D: list assistance_requests {id, motorist_id} → verify status == 'completed'
    L->>D: list ratings {request_id _in [completed request ids], motorist_id}
    L->>D: list mechanic_profiles {laravel_user_id: request.mechanic_id}
    D-->>L: Existing rating (if any), mechanic profile
    L-->>M: Rating form (pre-filled if already rated, read-only)

    M->>L: POST /motorist/rate {request_id, stars, comment}
    L->>D: list ratings {request_id, motorist_id} → guard duplicate
    alt duplicate found
        L-->>M: Redirect with "already rated" message
    else
        L->>D: create ratings {request_id, motorist_id, mechanic_id, stars, comment}
        L->>D: listAll ratings {mechanic_id: X}
        Note over L: Compute mean of all stars values
        L->>D: update mechanic_profiles {rating_avg: mean, rating_count: count}
        L-->>M: Redirect with "Thank you for rating" message
    end
```

### 5.4 Subscription Flow (Motorist)

```mermaid
sequenceDiagram
    actor M as Motorist
    participant L as Laravel
    participant D as Directus
    participant S as Stripe API
    participant WH as Stripe Webhook

    M->>L: POST /motorist/subscription/{plan_id}/subscribe
    L->>D: list subscription_plans {id: plan_id, is_active: true}
    L->>S: customers.create OR retrieve existing customer
    L->>S: checkout.sessions.create {mode: subscription, stripe_price_id}
    L->>D: create subscriptions {user_id, plan_id, status: incomplete, stripe_checkout_session_id}
    L-->>M: Redirect to Stripe Checkout

    S-->>WH: POST /stripe/webhook (checkout.session.completed, mode=subscription)
    WH->>L: handleCheckoutSession → match by stripe_checkout_session_id
    L->>S: subscriptions.retrieve(stripe_subscription_id)
    L->>D: update subscriptions {stripe_subscription_id, status, current_period_start/end}
    WH-->>S: HTTP 200

    S-->>WH: customer.subscription.updated (renewal, cancel, etc.)
    WH->>L: syncStripeSubscription
    L->>D: update subscriptions {status, current_period_start/end, cancel_at_period_end}

    Note over M,S: On next request submission, MotoristSubscriptionService.supportFeeQuote()<br/>checks active subscription and applies discount_percent or free dispatch allowance
```

---

## 6. Role-Based Access Control Matrix

The `EnsureRole` middleware enforces this matrix on every request. The middleware also terminates sessions of suspended users regardless of role.

| Feature / Route prefix | Motorist | Mechanic | Admin |
|------------------------|----------|----------|-------|
| Register / Login / Forgot password | ✅ (guest) | ✅ (guest) | ✅ (guest) |
| Email verification | ✅ | ✅ | ✅ |
| Profile edit / password change | ✅ | ✅ | ✅ |
| Submit assistance request | ✅ | ❌ | ❌ |
| Track request / cancel request | ✅ | ❌ | ❌ |
| Pay service fee | ✅ | ❌ | ❌ |
| Rate mechanic | ✅ | ❌ | ❌ |
| Manage subscription | ✅ | ❌ | ❌ |
| View mechanic job list | ❌ | ✅ | ❌ |
| Accept / decline job | ❌ | ✅ | ❌ |
| Update job status | ❌ | ✅ | ❌ |
| Complete job | ❌ | ✅ | ❌ |
| Update location / availability | ❌ | ✅ | ❌ |
| User management | ❌ | ❌ | ✅ |
| Mechanic verification | ❌ | ❌ | ✅ |
| Service fee management | ❌ | ❌ | ✅ |
| Subscription plan management | ❌ | ❌ | ✅ |
| Website content management | ❌ | ❌ | ✅ |
| Reports & CSV export | ❌ | ❌ | ✅ |
| Email template management | ❌ | ❌ | ✅ |
| Send bulk notifications | ❌ | ❌ | ✅ |
| Stripe webhook (server-to-server) | ❌ | ❌ | ❌ (unauthenticated, signature-verified) |

**Mechanic access conditions (beyond role check):**
- Account `status = active`
- `mechanic_profiles.is_verified = true`
- Location (`last_lat`, `last_lng`) set before seeing job list

---

## 7. Security, Reliability & Scalability

### 7.1 Security

| Area | Control | Evidence in Code |
|------|---------|-----------------|
| Authentication | Laravel session-based auth (`Auth::login`), `remember_token` | `DirectusAuthController`, User model extends `Authenticatable` |
| Password hashing | bcrypt, cost factor 12 | `BCRYPT_ROUNDS=12` in `.env`; `password` cast in `User` model |
| Authorization | `EnsureRole` middleware checks `$user->role` against allowed roles; suspended users are force-logged out | `EnsureRole::handle()` |
| Cross-role redirect | Intended URL validated against user's role prefix; mismatched prefixes fall back to dashboard | `DirectusAuthController::intendedDestination()` |
| Stripe webhook integrity | `Webhook::constructEvent()` with HMAC-SHA256 `Stripe-Signature` verification; returns HTTP 400 on failure | `StripeWebhookController::handle()` |
| Stripe metadata verification | On success redirect, session metadata `payment_id`, `request_id`, and `motorist_id` are matched before marking paid | `PaymentController::success()` |
| Directus token redaction | Token is redacted from Directus error messages before surfacing to the application | `DirectusClient::request()` — `str_replace($token, '[redacted]', $message)` |
| Input validation | Laravel Form Request classes validate all inputs before controller logic runs | `StoreAssistanceRequest`, `StoreRatingRequest`, `SaveServiceFeeRequest`, etc. |
| Session security | Sessions stored in DB; `session()->regenerate()` on login; `session()->invalidate()` + `regenerateToken()` on logout | `DirectusAuthController` |
| Email confirmation (pending) | `RequireEmailVerification` middleware and `email.verified.if.required` guard exist but are toggled by `config('fleetcare.require_email_verification')` — currently disabled | `RequireEmailVerification` middleware, `web.php` |

### 7.2 Reliability

| Mechanism | Detail |
|-----------|--------|
| Registration transaction | `DB::transaction()` wraps MySQL user creation + Directus mechanic profile creation; Directus failure rolls back the MySQL insert. |
| Duplicate payment guard | `PaymentController::checkout()` verifies `payments.status = unpaid` before creating a Stripe session; `success()` is idempotent (checks before updating). |
| Duplicate rating guard | `RatingController::store()` checks for an existing rating before creating a new one. |
| Active-job guard | `ReceiveJobController::accept()` and `refresh()` check for an active job before showing or accepting new requests. |
| Directus timeout | All Directus HTTP calls time out at 10 seconds; `ConnectionException` is caught and re-thrown as `DirectusException`. |
| Email fault isolation | `NotificationService::notifyUser()` and `notifyRequestEvent()` catch `Throwable`; email failures are logged but never surface as user-visible errors or block the main workflow. |
| Stripe webhook idempotency | Webhook handler checks `payment.status !== 'paid'` before updating; re-delivered events are safely ignored. |
| Status machine enforcement | `UpdateJobStatusController` uses `NEXT_STATUS` constant map; any transition that skips a step is rejected with HTTP redirect + error flash. |

### 7.3 Scalability Considerations

As a local student project running on WAMP, production scalability is not a primary concern. The following design decisions are nonetheless relevant:

| Area | Current Design | Limitation |
|------|---------------|-----------|
| Session storage | MySQL (`SESSION_DRIVER=database`) | Scales to multiple PHP processes; suitable for shared hosting. |
| Directus as data layer | All domain reads/writes go through HTTP to Directus | Adds ~10 ms per request on localhost; would become a bottleneck under load. |
| Mechanic matching | In-PHP Haversine filter over up to 200 pending jobs fetched from Directus | Acceptable for small data volumes; would need a spatial DB index (e.g., MySQL POINT + ST_Distance_Sphere) at scale. |
| Rating recalculation | Full `listAll` of a mechanic's ratings on every new rating submission | Acceptable for low rating counts; would degrade with thousands of ratings. |
| Queue | `QUEUE_CONNECTION=database` configured but not actively used for notifications | Notifications are synchronous; failed emails block the response slightly despite fault isolation. |

---

## 8. Risks, Limitations & Roadmap

### 8.1 Risk Register

| ID | Risk | Likelihood | Impact | Mitigation |
|----|------|------------|--------|-----------|
| R-01 | Stripe webhook not configured — payments confirmed only via success-URL redirect, which can be missed if the user closes the browser | High (pending) | High | Configure `STRIPE_WEBHOOK_SECRET` and register the endpoint on Stripe dashboard. The handler is already written. |
| R-02 | SMTP not configured for production — emails silently fail | High (Mailtrap only) | Medium | Emails are fault-isolated (logged, not fatal). Switch `MAIL_MAILER` to a production SMTP or SES for go-live. |
| R-03 | Email verification not enforced — unverified users access full functionality | High (`require_email_verification = false`) | Medium | Set `FLEETCARE_REQUIRE_EMAIL_VERIFICATION=true` in `.env` to activate the existing `RequireEmailVerification` middleware. |
| R-04 | Race condition: two mechanics accept the same pending request simultaneously | Medium | High | No DB-level lock on `assistance_requests` during accept. Add an optimistic lock (e.g., check `status = pending` inside a DB transaction or use Directus `_eq` filter at update time and check the returned record). |
| R-05 | Cross-database foreign key not enforced — `laravel_user_id` in Directus can reference a deleted Laravel user | Medium | Medium | Add application-level guard: check `User::find($id)` before creating or reading profiles. Already partially done in controllers. |
| R-06 | Admin functionality not yet tested or merged to `main` branch | High (stated) | High | Complete admin testing on `admin-functionality` branch; merge via pull request with peer review before demo. |
| R-07 | Google Maps API key not configured — map pages render without a map | High (stated) | Medium | Either obtain a Maps API key or complete the switch to Leaflet (open-source, no key required). Leaflet is the stated preference. |
| R-08 | Directus downtime blocks the entire application | Low (local) | Critical | No fallback; application renders error messages from `DirectusException`. Acceptable for local dev; for production, add a health-check endpoint. |
| R-09 | `declined_by` stored as JSON string — concurrent updates can overwrite each other's declines | Low | Low | Each decline reads and rewrites the full array. For v1 traffic levels this is acceptable; normalize to a separate `job_declines` collection for v2. |

### 8.2 Known Limitations

| Limitation | Impact |
|-----------|--------|
| Map integration incomplete (Google Maps key pending, Leaflet not yet switched) | Tracking and job pages show map containers but no map tiles. |
| Email verification disabled | Unverified email addresses can submit requests and accept jobs. |
| Stripe webhook not registered | Payment confirmation relies solely on the success-redirect flow; server-initiated payment events (e.g., delayed payment confirmation) are not processed. |
| Admin branch not merged | Admin features (user management, services, subscriptions, reports, notifications) are not available on `main`. |
| No mechanic subscription | Subscription plans are motorist-only; mechanics have no fee or plan structure. |
| Mechanic location update is manual | Mechanics must trigger a location update via the dashboard; there is no background GPS push. |
| Single mechanic per request | `declined_by` is a flat JSON array; the system does not escalate to a second mechanic if the first one's location changes after acceptance. |

### 8.3 Prioritized Roadmap for Pending Items

| Priority | Item | Action | Owner |
|----------|------|--------|-------|
| 1 | Merge and test admin branch | Test all admin routes on `admin-functionality`; merge to `main` | Admin sub-team |
| 2 | Switch map to Leaflet | Replace Google Maps JS embed in Blade views with Leaflet + OpenStreetMap tiles; remove `services.map.key` dependency | Full team |
| 3 | Configure email verification | Set `FLEETCARE_REQUIRE_EMAIL_VERIFICATION=true`; test verification email flow end to end | Backend |
| 4 | Register Stripe webhook | Add `/stripe/webhook` to Stripe dashboard (or use Stripe CLI `stripe listen` for local dev); set `STRIPE_WEBHOOK_SECRET` in `.env` | Backend |
| 5 | Configure production SMTP | Replace Mailtrap credentials with a deliverable SMTP provider for the demo; or use Laravel Mailpit for local testing | Backend |
| 6 | Race condition fix on job accept | Add optimistic locking: re-fetch `assistance_requests` inside a transaction and verify `status = pending` immediately before the update | Backend |
| 7 | UI polish pass | Consistent spacing, loading states on polling endpoints, error state on map failure | Frontend |
| 8 | Subscription end-to-end test | Test subscribe → webhook → plan active → support fee discount → cancel → webhook → plan inactive | Full team |

---

## Summary

FleetCare is a split-backend Laravel + Directus platform that covers the full roadside-assistance lifecycle from motorist request submission through mechanic dispatch, job completion, Stripe payment, and star rating. The core domain data (9 collections) lives in Directus's MySQL database and is accessed exclusively through a typed `DirectusClient` service using a static admin token, while user identity and authentication remain in Laravel's own MySQL database. Role-based access is enforced by a single `EnsureRole` middleware across three strictly separated route groups. The mechanic-matching engine uses an expanding Haversine radius (5 km doubling every 2 minutes to a 20 km cap), and the payment flow integrates Stripe Checkout with both a success-redirect confirmation and a webhook handler. The four remaining blockers before a panel demonstration are: merging the admin branch, completing the Leaflet map switch, enabling email verification, and registering the Stripe webhook endpoint.

---

## Open Questions

| # | Question | Why It Matters |
|---|----------|---------------|
| Q1 | What are the exact severity label values stored in `service_fees.severity` and `assistance_requests.severity`? | The ERD and fee-range validation in `CompleteJobController` depend on these matching exactly; they were not explicitly named in any file read. |
| Q2 | Does the panel require a live Stripe payment to be demonstrated, or is sandbox mode (test card) sufficient? | Determines whether real Stripe credentials and a registered webhook are needed before the demo date. |
| Q3 | Should the admin be a fixed seeded account or created via the register flow with role-assignment in the DB? | Currently there is no admin registration UI; `role` must be set directly in MySQL. |
| Q4 | What is the full field list for the `site_content` collection in Directus? | `ContentController` reads and writes this collection but its fields were not visible in any read file; it needs to be documented to verify `FR-17`. |
| Q5 | Is there a plan for mechanic location to be updated automatically (e.g., Geolocation API push on a timer), or will it remain a manual button? | Determines whether the ETA estimate on the tracking page is reliable enough for the panel demo. |
| Q6 | Will the `subscriptions` feature be in scope for the panel presentation, or is it deferred to v2? | The subscription UI and Stripe recurring billing require a registered Stripe webhook and test recurring payments; if deferred, the roadmap priority changes. |
