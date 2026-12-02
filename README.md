# Kivo Basket Admin

Staff dashboard for Kivo Basket, built from the *Kivo Basket Backend & Dashboard Spec*.
React 19 + Vite 8 + Tailwind 4 + React Router. Deploy as its own Netlify site (e.g. `admin.kivobasket.pk`).

```bash
npm install
npm run dev
```

## Demo mode vs real API

All requests go through `src/api/client.js` using the spec's routes (`/api/admin/orders`, `/api/admin/payments/:id`, …).

- **No `VITE_API_URL`** → `src/api/mock.js` answers in the browser. It's seeded from the storefront catalog
  (`src/data/groceryCatalog.js`) with 30 days of orders, saves to localStorage, and applies the spec's rules:
  server-side totals, status flow, payment checks, stock reservation and restock, and roles.
  Demo logins: `owner@ / manager@ / packer@kivobasket.pk`, password `kivo1234`.
- **`VITE_API_URL=https://api.kivobasket.pk`** → real API, `Authorization: Bearer <token>` from `POST /api/admin/login`.
  `mock.js` is lazy-loaded and never downloaded in this mode.

Routes the mock adds beyond the spec table, which the backend should also implement:
`GET /admin/me`, `GET /admin/variants`, `POST /admin/products/:id/variants`, `PATCH|DELETE /admin/variants/:id`,
`POST /admin/variants/bulk-price`, `GET /admin/stock-movements`, `GET|POST|PATCH /admin/users`,
and `GET /admin/orders?customer=` / `slot=`.

## Screens (spec order)

1. **Orders**: status tabs, search, area/payment/slot filters; express orders highlighted with time left on the 30-minute promise; chime and toast on new orders
2. **Order detail**: items, address, rider instruction, payment block with TID, verify/reject, cancel with reason, call/WhatsApp, printable A5 packing slip
3. **Overview**: date range, revenue, orders, average basket, express vs evening, payment mix, top products, orders by area, and a "needs attention" row
4. **Products**: add/edit with variants and images, live toggle, bulk price update by CSV
5. **Stock**: per-SKU stock, low/sold-out filters, adjust with a reason, change log
6. **Categories & bundles**: reorder, edit, deactivate; bundle contents linked to SKUs
7. **Promo codes** · 8. **Delivery areas** · 9. **Messages** · 10. **Settings** (owner only)

Roles: owner sees everything; manager sees everything except Settings; packer sees Orders only and can move orders into packing and out for delivery.
