# Route and API audit

## Frontend route checklist

| Route | Current purpose | Access requirement | Status |
| --- | --- | --- | --- |
| `/` | Storefront home | Public | Present; displays bundled sample products |
| `/shop` | Product catalogue and search | Public | Present; catalogue is bundled sample data |
| `/shop/:username` | Storefront by seller username | Public | Present; currently only the bundled demo store can be shown |
| `/product/:productId` | Product details and reviews | Public | Present; unknown products need a not-found state |
| `/cart` | Cart and checkout summary | Buyer session for real checkout | Present; checkout is not connected |
| `/orders` | Buyer order history | Buyer session | Present; uses sample orders |
| `/pricing` | Membership pricing | Public | Present; content was incomplete |
| `/create-store` | Seller application | Signed-in buyer for real submission | Present; submission is not connected |
| `/loading` | Delayed redirect utility | Public | Present; redirect target must be restricted to same-origin paths |
| `/about` | Product information | Public | Added as a static page |
| `/login` | Authentication entry point | Public | Added as an explicit unavailable state; no auth provider exists |
| `/privacy` | Preview data notice | Public | Added to explain the absence of data persistence and auth |
| `/admin` | Admin dashboard | Admin | Present as a sample preview; no role check exists |
| `/admin/approve` | Store approvals | Admin | Present as a sample preview; mutations are not connected |
| `/admin/coupons` | Coupon management | Admin | Present as a sample preview; mutations are not connected |
| `/admin/stores` | Store management | Admin | Present as a sample preview; mutations are not connected |
| `/store` | Seller dashboard | Seller | Present as a sample preview; no role check exists |
| `/store/add-product` | Product creation | Seller | Present; submission is not connected |
| `/store/manage-product` | Product and stock management | Seller | Present as a sample preview; mutations are not connected |
| `/store/orders` | Store order management | Seller | Present as a sample preview; mutations are not connected |
| `*` | Unknown path | Public | Added as a not-found page |

### Missing or blocked frontend flows

- Authentication, session management, and role-aware redirects cannot be implemented securely without an identity provider or backend session contract.
- Real checkout/payment confirmation and buyer order history need backend order/payment endpoints.
- Product and store detail data currently come from fixed sample arrays; the store route must reject unknown demo usernames rather than showing the same store for every username.
- Admin/store mutations and seller applications require authenticated server endpoints. The UI must not present local UI changes as persisted success.

## Backend/API checklist

There are currently **no API endpoints** in this repository. No server framework, controllers, services, DTOs, middleware, authentication guards, Prisma client initialization, migrations, or backend tests were found. `prisma/schema.prisma` defines models only.

Required backend endpoint groups (proposed, not implemented):

- Authentication/session: sign-in, sign-out, and current-user/session.
- Catalog: list/search products, read product, list/read stores, create/update product, and stock changes.
- Buyers: addresses, order creation, order history, and rating submission.
- Sellers: store application/status, seller dashboard, store orders, and order-status changes.
- Admin: store approval/activation, coupon CRUD, and dashboard aggregation.

Authorization must be enforced by those server endpoints; route visibility in this SPA is not a security boundary.

## Verification

- `npm run build`: TypeScript check and Vite production build.
- No automated test script or browser test suite exists.
- Backend endpoint, database, authentication, payment, and role behavior cannot be exercised until a backend is added or connected.
