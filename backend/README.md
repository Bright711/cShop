# C-Shop Django Backend

## 1. Ecommerce project overview

C-Shop is a multi-vendor ecommerce application. The React storefront calls this Django REST API for accounts, catalogue data, inventory, addresses, carts, orders, seller/admin workflows, and payment status. The backend recalculates prices and totals from persisted records; frontend totals are estimates only.

## 2. Technology stack

- Python 3.10+
- Django 5.2 and Django REST Framework
- Django ORM and versioned Django migrations
- PostgreSQL for deployed environments; SQLite is the local fallback when `DATABASE_URL` is unset
- Simple JWT access tokens and rotating, blacklisted refresh tokens
- `django-cors-headers`, `django-filter`, and drf-spectacular
- Daraja M-Pesa STK Push integration using `requests`

## 3-5. Backend architecture, folder structure, and Django apps

```text
backend/
|-- manage.py
|-- requirements.txt
|-- .env.example
|-- config/
|   |-- settings.py
|   |-- urls.py
|   |-- asgi.py
|   `-- wsgi.py
`-- apps/
    |-- accounts/
    |   |-- models.py, serializers.py, views.py, urls.py, admin.py
    |   |-- migrations/0001_initial.py
    |   `-- tests/test_auth_api.py
    |-- catalog/
    |   |-- models.py, serializers.py, views.py, urls.py, filters.py
    |   |-- permissions.py, admin.py
    |   |-- management/commands/seed_demo_data.py
    |   |-- migrations/0001_initial.py
    |   `-- tests/test_catalog_api.py
    |-- commerce/
    |   |-- models.py, serializers.py, views.py, urls.py, admin.py
    |   |-- migrations/0001_initial.py
    |   `-- tests/test_commerce_api.py
    `-- payments/
        |-- models.py, serializers.py, views.py, urls.py, services.py, admin.py
        |-- migrations/0001_initial.py, 0002_*.py, and 0003_*.py
        `-- tests/test_mpesa_api.py
```

- **accounts** owns the custom email-based user, registration/login, JWT refresh/logout, profile, password change, and password reset.
- **catalog** owns categories, seller stores, products, image metadata/uploads, filtering, and store/product permissions.
- **commerce** owns addresses, carts, coupons, orders, historical order items, per-store fulfillment, wishlists, reviews, and checkout.
- **payments** owns payment attempts, M-Pesa provider communication, provider callbacks/reconciliation, and administrator confirmation of collected cash-on-delivery orders.

Business rules live in serializers, model constraints, and payment service functions; views expose the rules through DRF.

## 6-12. PostgreSQL, entities, relationships, keys, constraints, and indexes

The project uses the Django ORM (not Prisma). PostgreSQL is selected by a PostgreSQL `DATABASE_URL`; a missing value selects the SQLite development fallback. UUID primary keys are used for catalogue and commerce records; the Django user and coupon primary keys are integers.

### Implemented models

| Model | Purpose and important relationships |
|---|---|
| `User` | Django `AbstractUser` with unique email login, phone number, and customer/seller/staff/admin role. Django stores passwords as hashes. |
| `Category` | Unique name and slug, description, optional uploaded image. |
| `Store` | One-to-one protected owner, unique public username, contact/branding fields, pending/approved/rejected status, active flag. |
| `Product` | Protected store/category FKs, unique SKU, name/slug/description, decimal MRP and sale price, stock quantity, active/featured flags. |
| `ProductImage` | Cascading product FK, uploaded image, alt text and display order. |
| `Address` | Customer-owned contact/delivery fields. A conditional unique constraint allows at most one default address per user. Orders copy an address snapshot so later edits do not change past orders. |
| `Cart` | One-to-one customer cart. |
| `CartItem` | Cart/product FKs, quantity, calculated line total; unique `(cart, product)` and positive-quantity constraints. |
| `Coupon` | Unique code, percent/fixed discount, minimum amount, active period, usage limit/count. |
| `Order` | Customer FK, unique order number and optional checkout idempotency key, decimal totals, shipping-address JSON snapshot, status, payment method/status, optional coupon and delivery note. |
| `OrderItem` | Order/store FKs, optional product FK, and immutable name/SKU/unit-price/quantity/subtotal snapshots. Product deletion does not erase the order line. |
| `Fulfillment` | One row per `(order, store)`, status, tracking number and delivery method. Enables each seller in a multi-vendor order to fulfill their portion. |
| `Payment` | Order/user FKs, provider, amount, unique reference, customer phone, status, provider request/transaction IDs, failure detail, transaction time, and verification/callback timestamps. Multiple attempts are allowed for retrying a failed provider attempt. |
| `Wishlist` | One-to-one customer wishlist. |
| `WishlistItem` | Wishlist/product FKs with unique `(wishlist, product)`. |
| `Review` | Customer/product/order FKs, 1-5 rating, comment, moderation flag. One review per customer/product; only a delivered purchase can be reviewed. |

### Entity relationship diagram

```mermaid
erDiagram
    USER ||--o| STORE : owns
    USER ||--o{ ADDRESS : saves
    USER ||--o| CART : has
    USER ||--o{ ORDER : places
    USER ||--o| WISHLIST : has
    USER ||--o{ REVIEW : writes
    USER ||--o{ PAYMENT : makes
    CATEGORY ||--o{ PRODUCT : categorizes
    STORE ||--o{ PRODUCT : lists
    PRODUCT ||--o{ PRODUCT_IMAGE : displays
    CART ||--o{ CART_ITEM : contains
    PRODUCT ||--o{ CART_ITEM : selected
    ORDER ||--o{ ORDER_ITEM : snapshots
    PRODUCT o|--o{ ORDER_ITEM : references
    STORE ||--o{ ORDER_ITEM : fulfills
    ORDER ||--o{ FULFILLMENT : splits_into
    STORE ||--o{ FULFILLMENT : fulfills
    ORDER ||--o{ PAYMENT : attempts
    COUPON o|--o{ ORDER : discounts
    WISHLIST ||--o{ WISHLIST_ITEM : contains
    PRODUCT ||--o{ WISHLIST_ITEM : saved
    PRODUCT ||--o{ REVIEW : receives
    ORDER ||--o{ REVIEW : qualifies
```

Important database protections include unique user emails, store usernames, SKUs and coupon codes; product price not exceeding MRP; positive cart/order quantities; consistent order/item totals; unique cart and wishlist entries; idempotent checkout per user/key; valid coupon periods; and indexed product/store/order status and lookup columns. Checkout and stock changes use database transactions and row locks.

## 13-15. Django ORM, migrations, and seed data

The ORM maps Python model fields and relationships to SQL tables and constraints. For schema changes:

```powershell
cd backend
python manage.py makemigrations
python manage.py migrate
python manage.py makemigrations --check --dry-run
```

Migrations in `apps/*/migrations/` are the schema history and should be committed with model changes. Never edit production tables manually to bypass migrations.

An optional development-only catalogue can be added after migrations:

```powershell
python manage.py seed_demo_data
```

The command creates a conspicuously named demo store and products, and the demo owner has no usable password. It does not create production/customer data.

## 16-23. Environment, setup, PostgreSQL, and running the backend

1. Install Python 3.10 or later and PostgreSQL 14 or later.
2. Create and activate a virtual environment, then install dependencies:

   ```powershell
   cd backend
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install --upgrade pip
   pip install -r requirements.txt
   Copy-Item .env.example .env
   ```

3. Create a database and least-privilege application role (run in `psql` as a database administrator):

   ```sql
   CREATE ROLE cshop LOGIN PASSWORD 'replace-with-a-local-secret';
   CREATE DATABASE cshop OWNER cshop;
   ```

4. Set `DATABASE_URL` in `backend/.env`, for example:

   ```text
   DATABASE_URL=postgresql://cshop:replace-with-a-local-secret@127.0.0.1:5432/cshop
   ```

5. Set a unique secret key and development origins. `.env.example` contains placeholders, not real provider credentials. Important settings include:

   - `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`
   - `DATABASE_URL`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`
   - `JWT_ACCESS_TOKEN_LIFETIME`, `JWT_REFRESH_TOKEN_LIFETIME`
   - `EMAIL_*`, `DEFAULT_FROM_EMAIL`, `FRONTEND_URL`
   - `CURRENCY`, `CURRENCY_SYMBOL`, `SHIPPING_FLAT_RATE`
   - `MEDIA_ROOT`, `MAX_IMAGE_SIZE_BYTES`
   - `MPESA_ENVIRONMENT`, `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_CALLBACK_URL`

   If the database password contains URL-reserved characters (such as `@`, `:`, `/`, or `#`), percent-encode them in `DATABASE_URL`. To use SQLite for a quick local start instead, leave `DATABASE_URL` empty; Django will create/use `backend/db.sqlite3`.

6. Apply migrations and create an administrator:

   ```powershell
   python manage.py migrate
   python manage.py createsuperuser
   ```

   A superuser is assigned the `admin` role. Django staff accounts are required for administrative API access.

7. Start the development server:

   ```powershell
   python manage.py runserver
   ```

The project defaults to a local SQLite database only if `DATABASE_URL` is absent. Do not treat that fallback as production configuration. The frontend example uses `http://localhost:8000/api`; use a consistent `localhost` host for both frontend and API during local development so the `SameSite=Lax` refresh cookie is sent. Cross-site production deployments need HTTPS and appropriate `SameSite=None; Secure` cookie/CORS configuration.

## 24-25. Authentication and role-based permissions

Registration and login return a short-lived access JWT and set the rotating refresh JWT as an HttpOnly cookie. The React client keeps access tokens in memory and requests refresh with credentials; it does not persist the access token in local storage. Logout blacklists the refresh token. Password reset uses Django's time-limited token generator and configured email backend, then blacklists the user's outstanding refresh tokens.

Roles are `customer`, `seller`, `staff`, and `admin`. A seller's store application begins pending; administrator approval activates the store and changes the owner role. Backend permissions enforce ownership:

- Customers can only access their own addresses, cart, orders, wishlist, and payment records.
- Sellers can manage only their own store's products and fulfillments.
- Staff/superusers have administrative CRUD and reporting permissions.
- Public users can read active catalogue entries, approved active stores, and approved reviews.

Role-based route guards in React improve navigation UX; backend authorization remains authoritative.

## 26. REST API endpoint reference

All routes below are prefixed with `/api`. JSON errors use DRF's standard validation/permission response format. Product, category, store, order, and admin list endpoints use page-number pagination unless noted. Authenticated endpoints require `Authorization: Bearer <access-token>`; refresh uses the HttpOnly cookie.

### Authentication

| Method | Path | Access / behavior |
|---|---|---|
| `POST` | `/auth/register/` | Public; create customer; returns access JWT and refresh cookie. |
| `POST` | `/auth/login/` | Public; email/password login, rate limited. |
| `POST` | `/auth/token/refresh/` | Public with refresh cookie; rotates cookie, returns access JWT. |
| `POST` | `/auth/logout/` | Clears and blacklists refresh cookie. |
| `GET`, `PATCH` | `/auth/profile/` | Current authenticated user's profile. |
| `POST` | `/auth/password/change/` | Authenticated; validates current/new password and revokes refresh tokens. |
| `POST` | `/auth/password/reset/` | Public; sends reset link without revealing whether an email exists. |
| `POST` | `/auth/password/reset/confirm/` | Public; body: `uid`, `token`, `new_password`. |

### Catalogue and stores

| Method | Path | Access / behavior |
|---|---|---|
| `GET` | `/categories/`, `/categories/{id}/` | Public list/detail. |
| `POST`, `PATCH`, `PUT`, `DELETE` | `/categories/`, `/categories/{id}/` | Staff only. |
| `GET` | `/products/`, `/products/{id}/` | Public active catalogue; sellers can also see their own store inventory. |
| `GET` | `/products/featured/` | Public featured catalogue (paginated). |
| `POST`, `PATCH`, `PUT`, `DELETE` | `/products/`, `/products/{id}/` | Seller-owned store or staff. Delete archives by setting inactive. |
| `POST` | `/products/{id}/images/` | Owner/staff multipart upload. |
| `DELETE` | `/products/{id}/images/{image_id}/` | Owner/staff. |
| `GET` | `/stores/`, `/stores/{id}/` | Public approved active stores; sellers see their own application too; staff see all. |
| `POST` | `/stores/` | Authenticated customer; submits store application with optional `logo` upload. |
| `PATCH` | `/stores/{id}/` | Staff approval/status/activation management. |

Product list query parameters include `search`, `category` (slug or name), `min_price`, `max_price`, `featured`, `store`, `ordering` (`price`, `-price`, `created_at`, `name`) and page number.

### Addresses, cart, checkout, orders

| Method | Path | Access / behavior |
|---|---|---|
| `GET`, `POST` | `/addresses/` | Authenticated; own addresses. |
| `GET`, `PATCH`, `PUT`, `DELETE` | `/addresses/{id}/` | Owner-scoped. |
| `GET`, `DELETE` | `/cart/` | Read or clear current user's cart. |
| `POST` | `/cart/items/` | Body `product_id`, `quantity`; validates active product and stock. |
| `PATCH`, `DELETE` | `/cart/items/{id}/` | Owner-scoped quantity change/removal. |
| `POST` | `/coupons/validate/` | Authenticated coupon estimate based on persisted cart subtotal. |
| `POST` | `/orders/checkout/` | Body `address_id`, `payment_method` (`COD`/`MPESA`), optional `coupon_code`, `delivery_note`; requires `Idempotency-Key` header. |
| `GET` | `/orders/`, `/orders/{id}/` | Customer's own orders; staff can read all. |
| `POST` | `/orders/{id}/cancel/` | Owner/staff; only eligible unpaid orders, restores reserved stock. |
| `PATCH` | `/admin/orders/{id}/` | Staff-only valid order-status transitions; `PUT` is intentionally rejected. |

Checkout locks the cart, address, coupon, and inventory rows; recalculates every amount; creates order/item/fulfillment/payment records; decrements stock; and empties the cart in one transaction. Repeating the same user/idempotency key returns the existing order.

### Reviews and wishlists

| Method | Path | Access / behavior |
|---|---|---|
| `GET` | `/products/{id}/reviews/` | Public approved reviews; staff can see pending reviews. |
| `POST` | `/products/{id}/reviews/` | Authenticated purchaser; body includes `order_id`, rating, and comment. Order must be delivered. |
| `GET` | `/wishlist/` | Current user's items. |
| `POST` | `/wishlist/items/` | Body `product_id`; duplicate adds are idempotent. |
| `DELETE` | `/wishlist/items/{id}/` | Own item only. |
| `GET`, `PATCH` | `/admin/reviews/`, `/admin/reviews/{id}/` | Staff moderation. |

### Seller and administration

| Method | Path | Access / behavior |
|---|---|---|
| `GET` | `/store/dashboard/` | Approved seller's summary and approved reviews. |
| `GET` | `/store/orders/` | Seller's store fulfillment records only. |
| `PATCH` | `/store/orders/{fulfillment_id}/` | Seller advances their fulfillment and may set `tracking_number`. |
| `GET` | `/admin/dashboard/` | Staff-only aggregate product/store/order/paid-revenue figures. |
| `GET` | `/admin/customers/`, `/admin/customers/{id}/` | Staff-only customer records; search/filter supported. |
| `GET`, `POST` | `/admin/coupons/` | Staff-only coupon list/create. |
| `GET`, `PATCH`, `DELETE` | `/admin/coupons/{code}/` | Staff-only coupon management. |
| `GET`, `PATCH` | `/admin/orders/`, `/admin/orders/{id}/` | Staff-only order list and status updates. |

### Payments

| Method | Path | Access / behavior |
|---|---|---|
| `POST` | `/payments/initiate/` | Owner/staff; M-Pesa only; body `order_id`, `phone_number`. Starts an STK attempt or returns its current state. |
| `GET` | `/payments/{id}/` | Owner/staff payment status. |
| `POST` | `/payments/{id}/reconcile/` | Owner/staff; queries Daraja for a pending attempt. |
| `POST` | `/payments/webhooks/mpesa/` | Public provider callback; server verifies with Daraja before marking paid. |
| `POST` | `/payments/{id}/confirm-cash/` | Staff only; confirms collected COD payment; cannot confirm M-Pesa. |

### API documentation

- OpenAPI schema: `/api/schema/`
- Swagger UI: `/api/docs/`
- ReDoc: `/api/redoc/`

## 27-30. Product, cart, checkout, and order workflows

1. Store owners submit product details with a valid category and stock. Each image is uploaded to the product image endpoint as multipart data. Inactive products and unapproved/inactive stores are excluded from public catalogue and cannot be purchased.
2. The cart stores product references and quantities only. Every mutation checks active store/product state and stock; prices are always read from the database.
3. Checkout requires a saved customer address and idempotency key. The server creates historical snapshots and per-store fulfillment records, then safely reserves stock in a transaction.
4. Customers view only their own orders and can cancel only when order/payment state permits. Cancellation restores item stock once; sellers advance their fulfillment through confirmed, processing, shipped, and delivered states. Sellers cannot progress cancelled/delivered orders, and M-Pesa orders must be paid before fulfillment; cash-on-delivery orders may proceed unpaid.
5. A multi-store order becomes delivered when all constituent fulfillments are delivered.

## 31-32. Payment and M-Pesa architecture

Payment provider logic is isolated in `apps/payments/services.py`. A COD order remains unpaid until a staff member confirms cash collection through `/payments/{id}/confirm-cash/`. For M-Pesa, checkout first creates an unpaid order; the customer then enters a Kenyan mobile number in the payment dialog. The server validates the order's stored total, obtains a Daraja OAuth token, sends the STK Push, and records the provider IDs and phone. The customer enters their PIN only in Safaricom's official prompt on their phone; C-Shop must never request or store that PIN.

Callbacks are correlated using the unique Daraja checkout request ID. The backend queries Daraja and requires a successful provider result, matching result code, matching callback amount, matching payment/order totals, and a receipt before atomically marking payment/order paid. The frontend displays success only after retrieving that verified payment status. Duplicate callbacks are safe. Definite failures can be retried without creating another order; ambiguous network outcomes stay in `INITIATING` to avoid a duplicate charge. A pending attempt can be queried through the owner-scoped reconciliation endpoint. This project does not include a background task queue, so browser polling or a later customer visit triggers reconciliation. Failed, cancelled, and expired attempts remain unpaid.

For Safaricom Daraja sandbox setup:

1. Create a Daraja developer application with the **Lipa Na M-Pesa Online** product enabled; obtain that app's consumer key/secret and the sandbox shortcode/passkey shown by the product.
2. Set `MPESA_ENVIRONMENT=sandbox`, `CURRENCY=KES`, and `CURRENCY_SYMBOL=KSh`. Set `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, and `MPESA_PASSKEY` from the sandbox application/product. Keep all secrets in the backend environment, never in `client/.env`.
3. Expose the running backend through a public HTTPS development tunnel or deployment, then set `MPESA_CALLBACK_URL` to `https://<public-host>/api/payments/webhooks/mpesa/`. The callback host must be your backend, not `sandbox.safaricom.co.ke` or `api.safaricom.co.ke`; Daraja cannot call `localhost`.
4. Restart Django and use a whole-KES order amount and a Daraja sandbox test phone number supported by the sandbox. Configure the storefront display symbol as `VITE_CURRENCY_SYMBOL=KSh`.
5. To use live payments, Safaricom production onboarding, a production shortcode/passkey, a verified HTTPS callback, and `MPESA_ENVIRONMENT=production` are required. Do not copy sandbox credentials into production.

Without backend Daraja credentials and a public callback URL, M-Pesa cannot be initiated. Automated tests mock Daraja; no live sandbox transaction or callback delivery has been verified in this environment.

## 33. Shipping and delivery workflow

`SHIPPING_FLAT_RATE` configures the current order shipping estimate/cost. The backend does not claim delivery dates or integrate a carrier. Each store fulfillment supports a status, optional delivery method, and tracking number; sellers can add tracking through fulfillment `PATCH`.

## 34-37. Frontend integration and request lifecycle

The React/Vite client uses `VITE_API_BASE_URL` (example: `http://localhost:8000/api`) and one centralized `client/src/services/api.ts` client. It sends access JWTs in the Authorization header, includes credentials for refresh cookies, refreshes after a 401, and parses DRF errors. Domain feature slices/services load products, cart, addresses, and user profile; customer product, cart, address, checkout, order, login, reset-password, store application, seller, and admin flows use the API.

Example request:

```http
POST /api/orders/checkout/
Authorization: Bearer <access-token>
Idempotency-Key: 8ff7c89f-...
Content-Type: application/json

{
  "address_id": "address-uuid",
  "payment_method": "COD",
  "coupon_code": "WELCOME"
}
```

The API validates permissions and input, runs business logic/ORM queries, commits the transaction, and returns a JSON representation. The frontend refreshes affected state and displays errors instead of treating local estimates as authoritative.

## 38. Security architecture

- Passwords use Django's configured validators and password hashers.
- Access tokens are short-lived; refresh tokens are HttpOnly, rotated and blacklisted on logout.
- CORS origins, host allowlists, and production cookie flags are environment-controlled.
- Customer/seller data is owner-scoped in backend querysets and permission checks.
- Checkout uses row locks/transactions, idempotency keys, DB constraints, and trusted server prices.
- Image size is limited by `MAX_IMAGE_SIZE_BYTES`; image decoding is handled by Pillow.
- Never commit `.env`, provider secrets, database passwords, or real user data. Set `DEBUG=False`, a strong `SECRET_KEY`, HTTPS, secure cookies, a strict host allowlist, and production media storage in deployment.

## 39. Image upload and media

Django stores category, store, and product images under `MEDIA_ROOT`; product images are separate rows with alt text/order. Development media is served only when `DEBUG=True`. Use private/object storage (for example S3-compatible storage or a managed media service), HTTPS, CDN/cache policy, backup/retention, and upload validation appropriate to the deployment. The API currently validates image files and size; it does not implement image resizing or virus scanning.

## 40. Automated testing

Run from `backend/`:

```powershell
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test apps.accounts apps.catalog apps.commerce apps.payments
```

The API tests cover registration/JWT/logout, customer permissions, catalogue search/filtering and ownership, cart and checkout price/stock/idempotency behavior, cancellation, coupon use, wishlist/reviews, payment callbacks and retries, phone validation/normalization, client amount tampering, payment ownership, and COD confirmation. With no `DATABASE_URL`, Django's test runner uses an isolated SQLite test database. Configure PostgreSQL to run the same suite against PostgreSQL.

## 41. Production deployment

Provision PostgreSQL and persistent/object media storage. Inject secrets through the platform's secret manager, set `DEBUG=False`, `ALLOWED_HOSTS`, trusted HTTPS CORS/CSRF origins, secure refresh-cookie settings, email delivery, currency/shipping configuration, and M-Pesa credentials/callback as applicable. Run migrations as a release step, collect static files, serve Django through a production WSGI/ASGI server behind TLS, monitor logs/health, back up PostgreSQL and media, and rotate credentials. Do not expose Django's development server in production.

## 42. Troubleshooting

- **Database connection refused:** verify PostgreSQL is running, database/user/password, host/port, and `DATABASE_URL`.
- **Missing tables:** activate the backend environment and run `python manage.py migrate`.
- **CORS or refresh-cookie failure:** match the frontend/API hostname locally (`localhost` for both), include the frontend origin in `CORS_ALLOWED_ORIGINS`, enable credentials, and use secure same-site settings in production.
- **401 after refresh:** sign in again; check refresh-cookie scope (`/api/auth/`), browser cookie settings, API hostname and expiry.
- **403 on seller/admin pages:** verify store approval/active state or Django `is_staff` status; role checks in React do not grant backend access.
- **No public products:** the product and its store must both be active, and the store must be approved.
- **Coupon rejected:** check active dates, usage limit, code, minimum order amount, and coupon availability.
- **M-Pesa does not start:** use KES, whole-number amounts, a valid Kenyan phone number and configured Daraja sandbox values; inspect server logs without exposing secrets.
- **M-Pesa callback is delayed:** ensure the callback URL is public/reachable; the customer payment dialog polls status and requests owner-authenticated reconciliation.
- **Uploaded image missing:** check writable persistent `MEDIA_ROOT`, URL routing, and production media storage configuration.
