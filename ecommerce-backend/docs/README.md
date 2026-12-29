# Ecommerce API Documentation

Open Swagger UI at `http://localhost:5000/api-docs` after starting the server.

## Storefront payments and ecommerce dashboard

New storefront checkout orders can be paid by card or wallet through Stripe, or
by cash on delivery. Stripe-backed payment intents are confirmed by the Stripe
webhook; cash orders are recorded as pending payment and can be marked paid by
an authorized admin after collection. Historical orders from previously offered
payment providers remain available in the admin order history.

The admin dashboard reads its ecommerce summary from the authenticated
`GET /api/admin/store-orders/dashboard/summary` endpoint. It returns order counts
by status, orders today, paid revenue grouped by currency, pending payments,
fulfilment and stock-shortfall counts, active products, customer count, and the
six most recent orders. It also returns the past seven UTC calendar days of
order counts and paid revenue grouped by currency for dashboard charts. Access
uses the same order-read permissions as the admin storefront order endpoints.

## Inventory management

The admin inventory area is available at `/inventory/dashboard`. It includes
stock balances, low-stock alerts, transaction history, reservations, adjustments,
physical counts, and warehouse transfers. Inventory quantities are maintained
per product variant and warehouse; `availableQuantity` is on-hand stock minus
active reservations.

The authenticated inventory API is mounted at `/api/inventory`:

| Endpoint | Purpose |
| --- | --- |
| `GET /dashboard` | Aggregate on-hand, reserved, available, low/out-of-stock metrics, low-stock records, and recent transactions |
| `GET /balances` and `GET /balances/:id` | Read per-variant, per-warehouse quantities |
| `PATCH /balances/:id` | Update reorder, low-stock, and safety-stock thresholds without modifying physical quantity |
| `GET /transactions` and `GET /transactions/:id` | Read the stock movement ledger |
| `POST /transactions` | Record a permitted inventory transaction |
| `GET /warehouses/:warehouseId/summary` | Read a warehouse's inventory balances |
| `/reservations` | List, create, release, fulfill, or cancel stock reservations |
| `/transfers` | List and create stock transfers between warehouses |
| `/adjustments` | Create drafts, approve, post, update, and cancel stock adjustments |
| `/counts` | Create count drafts and start, complete, approve, post, or cancel them |

Inventory API access uses the `app_management:inventory:*` permissions, with
separate permissions for reading, adjustment, reservation, transfer, counting,
approval, and posting. Adjustments and counts change stock only when posted;
transfers immediately update both warehouse balances and write ledger entries.
Directional transaction types (`SALE`, `DAMAGE`, `LOSS`, and transfer/return
types) accept non-negative quantities and determine whether stock moves in or
out. `ADJUSTMENT` and `COUNT_ADJUSTMENT` set the on-hand quantity to the supplied
value; reservations change reserved/available quantities without changing
on-hand. See Swagger for request and response schemas.

## Dynamic Homepage Hero

Manage it in **CMS > Landing Page > Hero Banner**. The hero is a `HERO_GRID`
landing section made of banners with a **placement**:

- **Main slides** (`placement: "MAIN"`, up to 8) rotate in the large slot. The
  storefront fades between them with arrows, progress dots and swipe; it pauses on
  hover/focus and never auto-rotates for visitors who prefer reduced motion.
- **Side cards** (`placement: "SIDE"`, up to 2) are the smaller tiles beside it.

Choose **Create hero banner** to add a hidden draft, add slides/side cards, then
**Publish to home page**. The editor shows each banner's status (Live, Scheduled,
Ended, Hidden) and shopper click count, and lets you reorder, hide or delete
banners inline. Its preview renders the real storefront hero on desktop or phone
for any date, so scheduled campaigns can be checked before they start. When no
banner is live, the storefront shows the original built-in hero.

Section settings (`PATCH /api/landing-page/sections/:id` with `heroSettings`):

| Field | Values |
| --- | --- |
| `layout` | `GRID` (slides + side cards, default) or `FULL_WIDTH` (slides only; side cards are kept but not shown) |
| `autoplay` | boolean, default `true` |
| `intervalSeconds` | whole number 3–20, default `6` |

Banner fields (multipart `POST /api/landing-page/sections/:id/items`,
`PATCH /api/landing-page/sections/:id/items/:itemId`):

- Text, each with an `…Ar` Arabic twin: `tagline`, `badge`, `title`, `subtitle`,
  `buttonLabel`, `altText` (image description for screen readers).
- `linkUrl` — starts with `/`, `#`, `http(s)://`, `mailto:` or `tel:`. The editor
  offers a category picker, a product search or a custom URL.
- `placement` — `MAIN` or `SIDE`. New banners default to the first free role
  (main slot, then side cards, then extra slides). Limits are enforced on create
  and update.
- `textTheme` — `AUTO` (white panel over full-bleed images), `PANEL`, `DARK`
  (dark text, no panel) or `LIGHT` (white text over a darkening scrim).
- `textAlign` — `START`, `CENTER` or `END`; `overlayOpacity` — 0–80 (% scrim for
  `LIGHT` text).
- `startsAt` / `endsAt` — ISO dates; send an empty string to clear. `endsAt` must
  be after `startsAt`. `GET /api/landing-page` only returns banners that are
  visible and inside their schedule.
- `isActive` — hide a banner without deleting it.

Uploads: `image` (desktop background), `mobileImage` (shown under 640 px wide),
`secondaryImage` (product cut-out), `logo`, and `backgroundVideo` (MP4/WebM, main
slides). `mobileImage` and `backgroundVideo` are hero-only. Use `removeImage`,
`removeMobileImage`, `removeSecondaryImage`, `removeLogo` or
`removeBackgroundVideo` set to `true` to clear media; a replacement upload wins
over its removal flag. The upload limit is `MAX_UPLOAD_SIZE_BYTES` (50 MB by
default). Videos play muted, looping and inline, and only on the visible slide;
the background image is their poster and reduced-motion fallback. Existing
bundled/HTTP(S) media URLs can be supplied as `imageUrl`, `mobileImageUrl`,
`secondaryImageUrl`, `logoUrl` and `backgroundVideoUrl` when that field has no
managed upload. Responses never expose storage keys, and replacing or deleting
banners/sections cleans up managed files.

Click tracking: the storefront calls `POST /api/landing-page/items/:itemId/click`
(public, via `navigator.sendBeacon`) when a shopper opens a banner. Counts are
returned to admins as `clicks` and are not included in the public response.

Banners created before placements existed are mapped to their original roles
(first visible banner = main slide, next two visible = side cards). The admin and
public APIs return the resolved `placement`, and the first edit pins it.

`standaloneHero: true` (set for heroes created on the Hero Banner screen) keeps the
rest of the built-in homepage below the hero when it is the only visible
landing-page section. If other sections are visible, the section-based layout is
used. The older site-settings hero images and video remain under **Legacy hero
images & video** and are only used when no hero is published.

## Socket.IO

Connect with the JWT returned by `/api/auth/login`:

```javascript
const socket = io('http://localhost:5000', { auth: { token } });
socket.on('permissions:updated', (payload) => {
  // Refresh the logged-in user's permissions from payload.permissions.
});
```

The event is emitted when a user's role changes or when the permissions on an assigned role change.

## Customer Email Verification

Customer registration now queues a verification email and exposes:

- `GET /api/customer/auth/verify-email?token=...`
- `POST /api/customer/auth/resend-verification`

Recommended environment variables:

```env
ALERT_EMAIL_USER=
ALERT_EMAIL_PASSWORD=
ALERT_SENDER_EMAIL=
ALERT_FROM_EMAIL=
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false

CUSTOMER_EMAIL_VERIFY_BASE_URL=
CUSTOMER_EMAIL_VERIFIED_REDIRECT_URL=
CUSTOMER_VERIFICATION_RESEND_COOLDOWN_SECONDS=60
```

## Redis Email Queue Worker (Optional)

To enqueue email jobs in Redis:

```env
EMAIL_QUEUE_PROVIDER=redis
REDIS_URL=redis://127.0.0.1:6379
REDIS_EMAIL_QUEUE_KEY=email:jobs
```

Run the worker:

```bash
npm run email:worker
```
