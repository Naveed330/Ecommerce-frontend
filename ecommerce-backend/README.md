# ecommerce

## Build and publish the backend image

Run these commands from `ecommerce-backend` (the directory containing the
Dockerfile). Replace `DOCKERHUB_USERNAME` with your Docker Hub username:

```bash
docker build -t DOCKERHUB_USERNAME/oudwood-ecommerce-backend:latest .
docker login
docker push DOCKERHUB_USERNAME/oudwood-ecommerce-backend:latest
```

The image starts `server.js` on port `5000` and includes a `/health` container
health check. Configure production settings (such as `MONGO_URI`, JWT secrets,
Stripe keys, and storage/email credentials) through your container host's
environment-variable settings; `.env` files are excluded from the build context.
To run it locally, for example:

```bash
docker run --name oudwood-backend --env-file .env -p 5000:5000 DOCKERHUB_USERNAME/oudwood-ecommerce-backend:latest
```

## Checkout & payments

Card and wallet payments (Visa, Mastercard, Apple Pay, Google Pay) go through Stripe. Add these to `.env`:

| Variable | Description |
| --- | --- |
| `STRIPE_SECRET_KEY` | Secret key (`sk_test_…` / `sk_live_…`) used to create PaymentIntents. |
| `STRIPE_PUBLISHABLE_KEY` | Publishable key (`pk_…`). Served to the storefront by `GET /api/store/checkout/config`, so the frontend needs no extra env var. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret (`whsec_…`) for `POST /api/payments/stripe/webhook`. |
| `STRIPE_CURRENCY` | Optional charge currency, default `AED`. |

For local webhooks, run the Stripe CLI:

```bash
stripe listen --forward-to localhost:5000/api/payments/stripe/webhook
```

Checkout endpoints (`/api/store/checkout`): `GET /config`, `POST /quote`, `POST /payment-intent`, `POST /orders`, `GET /orders/:orderNumber?token=…`. Prices are always recomputed on the server from active products/variants.

`POST /orders` places an order for the non-card methods `TABBY`, `TAMARA`, `PAYPAL` and `COD`. Tabby, Tamara and PayPal are not connected to their provider APIs yet: these orders are saved as `PENDING_PAYMENT` so the team can send the customer a payment link. COD orders are saved as `CONFIRMED`. If the request includes the `orderNumber`/`accessToken` of an unpaid Stripe order, that order's PaymentIntent is cancelled and the order is marked `CANCELLED`.

Pricing rules (`services/storeCheckoutService.js`):

- `POST /quote` accepts an optional `paymentMethod`. Every requested line is returned with `available`, `paymentMethods` and `included`. Only lines that are available and payable with the chosen method count toward the totals and go into the order; the storefront keeps the other lines in the bag.
- A product's `paymentMethods` array restricts which methods can pay for it (empty = all methods).
- The storefront's built-in demo products (ids such as `elegant-oud`, `na-1`, `rec-6`) are priced from `config/storeDemoCatalog.js`. Keep it in sync with `ecommerce/app/store/components/StoreHome/productsData.ts`. Gift cards there are limited to card and PayPal.
- `PAYMENT_FEES` adds a flat surcharge per method (COD: 10 AED). It is returned as `totals.paymentFee` and stored on the order.
- Lines may send a `variantId` (the size/colour the shopper picked); without it the cheapest active variant is priced.
- `POST /payment-intent` and `POST /orders` accept an optional customer `Authorization: Bearer <token>`. Signed-in orders are linked to the customer account.

The storefront asks shoppers to sign in or create an account before continuing to payment. Local registration collects a name, email, password and phone; Google sign-in uses a popup and returns the customer session to the storefront. Configure Google OAuth and the exact storefront origin:

| Variable | Description |
| --- | --- |
| `GOOGLE_CLIENT_ID` | OAuth 2.0 client ID for the storefront. |
| `GOOGLE_CLIENT_SECRET` | OAuth 2.0 client secret. |
| `GOOGLE_CALLBACK_URL` | Backend callback URL registered with Google, normally `https://api.example.com/api/customer/auth/google/callback`. |
| `CUSTOMER_AUTH_FRONTEND_URL` | Storefront origin allowed to receive the Google popup result, e.g. `https://shop.example.com` (no path). |

For local development, copy `.env.example` to `.env`, add the OAuth client ID and secret, then restart the backend. In Google Cloud Console, create an OAuth 2.0 **Web application** client, add `http://localhost:5000/api/customer/auth/google/callback` (or your configured callback) under **Authorized redirect URIs**, and configure the storefront origin exactly. Production must use HTTPS and its own registered callback/origin. Never commit `.env` or send the client secret to the browser.

For compatibility with existing backend configurations, `CLIENT_ID` and `CLIENT_SECRET` are accepted when the corresponding `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are unset. Prefer the explicit Google-prefixed names when configuring new deployments.

The Google sign-in callback sends the customer JWT to the opener only when the opener origin matches `CUSTOMER_AUTH_FRONTEND_URL`. Do not configure this to an untrusted origin. Customer accounts are listed in the admin at `/customers`; `GET /api/admin/customers` requires customer-read, users-read, or orders-read permission. Run `npm run seed:permissions` to add the dedicated `app_management:customers:read` permission for role assignment.

## Storefront catalog (`/api/store`)

| Endpoint | Notes |
| --- | --- |
| `GET /collections?home=1&withProducts=1` | Active collections in admin order. `home=1` keeps only those shown on the home page; `withProducts=1` adds each collection's products (up to its `homeLimit`, in its configured order). |
| `GET /collections/:key` | One active collection by key (e.g. `new-arrival`) or id. |
| `GET /products` | Query: `search`, `category` (id **or slug**), `collection` (key or id), `brand` (ids/slugs, comma separated), `minPrice`, `maxPrice`, `minRating`, `onSale=1`, `inStock=1`, `featured=1`, `ids` (comma separated, keeps order), `exclude`, `sort` (`newest`, `featured`, `price_asc`, `price_desc`, `rating`, `popular`, `discount`, `name_asc`, or `collection` = the collection's own order), `page`, `limit`. Returns `facets.brands` and `facets.price` for filter sidebars. Products without an active variant are not purchasable and are omitted. |
| `GET /products?includeCategoryPreviews=1` | Also returns `categoryPreviews` for active categories with matching products. Each preview contains up to four products from the filtered result, independent of pagination, ordered by the requested sort. |
| `GET /products/:slug` | Product, variants (with readable `options` such as `Size: 50ml` and per-variant stock) and `variantOptions` for the option pickers. |
| `GET /products/:slug/related` | Products from the same categories, topped up with the newest products. |
| `GET /products/:slug/reviews` | Paginated reviews (`sort=newest\|highest\|lowest`, `rating=1..5`) plus the rating summary/histogram. With a customer token it also returns `myReview`. |
| `POST /products/:slug/reviews` | Customer only. One review per customer per product (re-posting edits it). Marked *verified purchase* when the customer has a confirmed store order with the product. Updates `Product.ratingAverage/ratingCount`. |
| `DELETE /products/:slug/reviews/mine` | Customer only. |

## Product collections (`/api/product-collections`)

A collection is a merchandising list with a **unique key** — by default `new-arrival`, `recommended` and `packages`. Products are tagged with any number of collections; each active collection becomes a product row on the storefront home page and gets a page at `/store/collection/:key`.

| Endpoint | Notes |
| --- | --- |
| `GET /` | All collections in display order, with `productCount` / `activeProductCount`. |
| `POST /` | `{ name, nameAr?, key?, description?, descriptionAr?, isActive?, showOnHome?, homeLimit? (1–50), layout? (carousel\|grid), sort? }`. `key` is normalized to lowercase-with-dashes and generated from `name` when omitted; duplicates return 409. |
| `POST /seed-defaults` | Creates New Arrival, Recommended and Packages if their keys don't exist yet (also done by `npm run seed`). |
| `PUT /reorder` | `{ ids }` — order of home-page rows. |
| `GET /:id` | Collection plus its products in storefront order. |
| `PATCH /:id` | Any of the create fields. Changing `key` changes the collection's page address. |
| `PUT /:id/products` | `{ productIds }` — replaces the collection's products; the array order is used when `sort` is `manual`. |
| `DELETE /:id` | Deletes the collection and removes it from its products (the products are kept). |

`sort` controls product order inside a collection: `manual` (the `productIds` order, unlisted products after, newest first), `newest`, `price_asc`, `price_desc` or `rating`. Permissions reuse `app_management:products:read/create/update/delete`.

Products accept `collections` (array, JSON string or comma list of collection **ids or keys**) on `POST /api/products`, `POST /api/products/full-setup` and `PUT /api/products/:id`; unknown keys return 400. `GET /api/products` populates `collections` (`name`, `key`) and accepts `?collection=<key|id>`.

The landing-page CMS has a `COLLECTION` product source (`productSource: { mode: 'COLLECTION', productCollection: <id>, limit }`) for product carousels and deal sections, and the default landing layout uses it for its New Arrival, Recommended and Packages rows.

## Customer orders (`/api/store/orders`)

| Endpoint | Notes |
| --- | --- |
| `GET /mine?status=open\|delivered\|cancelled&page=` | Customer only. Orders placed while signed in (plus guest orders with the account's verified email). Abandoned card sessions are hidden. |
| `GET /mine/:orderNumber` | Customer only. |
| `POST /mine/:orderNumber/cancel` | Customer only. Allowed while `PENDING_PAYMENT`, `CONFIRMED` or `PROCESSING`. Paid card orders are refunded through Stripe. |
| `POST /track` | Guests: `{ orderNumber, email }` returns a read-only order. |

## Order lifecycle & stock

`PENDING_PAYMENT → CONFIRMED → PROCESSING → SHIPPED → OUT_FOR_DELIVERY → DELIVERED`, or `CANCELLED` before shipping. Every change is appended to `statusHistory` and emails the customer (via `services/emailQueueService.js`).

Stock (`services/storeOrderStockService.js`) is tracked per order in `stockStatus`:

- **Reserved** when an order is committed: COD/Tabby/Tamara/PayPal orders on placement, card orders when Stripe reports the payment as succeeded. Units move from `availableQuantity` to `reservedQuantity`, taken from the warehouses with the most stock; the allocation is saved on each order line. If not enough stock is left the order is flagged `SHORTFALL` for the team.
- **Issued** when the order ships: reserved units leave the warehouse and a `SALE` inventory transaction (`referenceType: STORE_ORDER`) is written.
- **Released** when the order is cancelled.

## Admin orders (`/api/admin/store-orders`)

| Endpoint | Notes |
| --- | --- |
| `GET /` | Filters: `status`, `paymentStatus`, `paymentMethod`, `search` (order #, email, name, phone), `from`, `to`, `view=all` (include abandoned card checkouts), `page`, `limit`. Returns dashboard `stats`. |
| `GET /:orderNumber` | Full order incl. customer, stock allocations and payment details. |
| `PATCH /:orderNumber/status` | `{ status, note?, carrier?, trackingNumber? }`. Only valid next statuses are accepted (`nextStatuses` on the order). Cancelling a paid card order refunds it. COD orders become `PAID` on delivery. |
| `POST /:orderNumber/mark-paid` | Records payment for Tabby/Tamara/PayPal links or COD and confirms pending orders. |

Permissions: `app_management:orders:read` / `app_management:orders:update` (run `npm run seed` to add them to the admin role). Until then, roles with the site-settings permissions can use these endpoints too.

Optional env: `STOREFRONT_URL` (e.g. `https://shop.example.com`) adds a "View your order" link to order emails.
