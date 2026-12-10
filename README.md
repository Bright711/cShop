# cShop

cShop is a multi-vendor ecommerce application with a React/TypeScript storefront and a Django REST API. Django owns authentication, catalogue, inventory, customer data, checkout, orders, and payment status. PostgreSQL is the production database; SQLite is used only when `DATABASE_URL` is unset (for local smoke tests).

## Architecture

```mermaid
flowchart TD
    A[React 19 + TypeScript storefront] --> B[Central Vite API client]
    B --> C[Django REST Framework]
    C --> D[JWT authentication and role/ownership permissions]
    D --> E[Serializers and ecommerce business rules]
    E --> F[Django ORM and transactions]
    F --> G[(PostgreSQL)]
    E --> H[M-Pesa Daraja provider service]
```

The storefront reads live products/categories, creates customer accounts, manages owner-scoped carts and addresses, checks out, follows orders, and uses seller/admin management screens. API endpoints validate every mutation and derive prices, stock, discounts, and payment state on the server. An M-Pesa payment is not considered successful until verified against Daraja.

For M-Pesa checkout, customers submit delivery details, enter their M-Pesa phone number in the payment dialog, and authorize the STK Push only through Safaricom's official phone prompt. The site never asks for an M-Pesa PIN. Orders remain unpaid until the backend verifies the Daraja result and callback data. Sandbox credentials, HTTPS callback setup, environment variables, and test commands are documented in [`backend/README.md`](./backend/README.md).

## Project layout

- [`client/`](./client/): React 19, Vite, React Router, Redux Toolkit, Tailwind CSS.
- [`backend/`](./backend/): Django REST Framework, Django ORM, Simple JWT, PostgreSQL, and OpenAPI docs.
- [`backend/README.md`](./backend/README.md): setup, database model, API, payment, testing, and deployment guide.

The unused Prisma schema has been removed. The backend uses Django ORM and Django migrations exclusively.

## Start locally

1. Configure PostgreSQL and copy `backend/.env.example` to `backend/.env`.
2. Set `DATABASE_URL` to the PostgreSQL database and generate a strong `SECRET_KEY`.
3. Follow the Python setup and migration commands in [`backend/README.md`](./backend/README.md).
4. In another terminal, copy `client/.env.example` to `client/.env`, install frontend dependencies, and run:

   ```powershell
   cd client
   npm install
   npm run dev
   ```

5. To populate an explicitly marked development catalogue, run `python manage.py seed_demo_data` from `backend/`.

The checkout API calculates totals and inventory from database values. Cash on delivery is available without external provider setup. M-Pesa STK Push requires Daraja sandbox/production credentials and a publicly reachable callback URL; never mark a payment as paid from frontend input.
