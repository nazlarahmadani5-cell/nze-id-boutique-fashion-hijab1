# NZE ID — Modern Women's Fashion & Hijab Boutique

A full-stack e-commerce web application for **NZE ID** integrating all 8 tables of the `nze_fashion` MySQL 8.4.3 schema (`users`, `customers`, `products`, `market_zones`, `cod_spots`, `orders`, `order_items`, `competitors`) with a boutique storefront, transactional checkout, order tracking, and geospatial admin management.

## User Review & Critical Decisions

> [!IMPORTANT]
> Since the clarifying questions were skipped, the plan proceeds with the recommended defaults below. Please review and approve to begin implementation.

- **Database Connectivity Strategy (Recommended Default)**: The backend uses `mysql2/promise` against MySQL 8.4.3 as the primary database engine (including `START TRANSACTION` checkout and `ST_X` / `ST_Y` / `ST_AsText` spatial extraction). If a live MySQL instance is unreachable in the preview sandbox, a repository fallback automatically serves a local persistent store seeded with the exact `nze_fashion` records and Bangka Belitung coordinates so all flows remain testable end-to-end.
- **Product Imagery Strategy (Recommended Default)**: High-resolution studio fashion photography is generated locally for the live storefront (eliminating broken external image links in hermetic environments), while `migration_nze_fashion.sql` populates `products.image_url` with realistic Unsplash fashion photography URLs for standalone MySQL deployment.
- **Checkout & Admin Spatial Experience (Recommended Default)**: Customers use a slide-over cart drawer paired with a dedicated checkout view supporting `ONLINE_DELIVERY`, `COD`, and `PICKUP_STORE`. Administrators inspect `market_zones`, `cod_spots`, and `competitors` in a tabbed console with extracted tabular `ST_X`/`ST_Y` coordinates and an interactive Bangka Belitung spatial plot.

---

## 1. Overview & Core Concept

- **What It Does**: Delivers a complete Indonesian-language boutique shopping and operations platform for NZE ID, connecting customer browsing, zone-aware shipping or COD spot selection, stock-decrementing order transactions, and admin catalog/spatial oversight.
- **Target Audience / Persona**:
  - **Customers** (e.g., *Nadjwa Nurfaiza*) browsing hijab, blouses, and culottes, selecting Pangkalpinang courier delivery, Sungailiat COD points, or store pickup, and confirming payment.
  - **Boutique Admins** (e.g., *Nazla Rahmadani*) managing inventory, updating order payment statuses, and reviewing market zones, COD spots, and competitor coordinates.
- **Key Value**: Bridges every relational and spatial table in `nze_fashion` into one cohesive, high-contrast boutique workflow with zero mock stubs.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Authentication (`Masuk & Daftar`)**: Split-screen boutique auth page accepting `phone_number`, `full_name` (registration), and `password`, plus one-click demo login buttons for Admin (*Nazla Rahmadani*) and Customer (*Nadjwa Nurfaiza*). New registrations automatically create both a `users` row and a `customers` profile row (`POINT(0 0)`).
2. **Boutique Storefront (`Katalog Produk NZE ID`)**:
   - Single-row 3-zone top navigation bar (`NZE ID` wordmark — `Katalog`, `Pesanan Saya`, `Dashboard Admin` when Admin — `Keranjang` primary CTA).
   - Editorial hero section introducing NZE ID Fashion with direct jump to the catalog.
   - Interactive category filter tabs (`Semua`, `HIJAB`, `BAJU`, `CELANA`, `ROK`, `OUTER`, `OTHER`), live search input, and 3-column product cards featuring 4:5 studio photography, hover zoom, unboxed metadata (`HIJAB · Stok: 50`), Rupiah pricing, quantity stepper (`-` / `+`), and **"Tambah ke Keranjang"**.
3. **Cart Drawer & Smart Checkout (`Keranjang & Pembayaran`)**:
   - Slide-over cart drawer for item adjustments and subtotal preview, transitioning to the checkout view.
   - Editable `address_detail` synced with `customers`.
   - Delivery selector cards:
     - `ONLINE_DELIVERY`: Choose `zone_id` from `market_zones` (adds `delivery_fee`, e.g., `+Rp 5.000` for *Zona Pangkalpinang Kota*).
     - `COD`: Choose active `spot_id` from `cod_spots` (e.g., *Point COD Alun-Alun Sungailiat*, `Rp 0`).
     - `PICKUP_STORE`: Direct store pickup (`Rp 0`).
   - Itemized summary (Subtotal Produk + Ongkos Kirim = **Total Bayar**) and **"Buat Pesanan Sekarang"** executing a transactional checkout.
4. **Order History (`Pesanan Saya`)**: Displays order cards with `order_id`, `order_date`, item thumbnails, selected delivery method/location, `total_amount`, semantic `payment_status` (`PENDING`, `PAID`, `CANCELLED`), and **"Konfirmasi Bayar (Simulasi)"** for pending orders.
5. **Admin Management Console (`Dashboard Admin NZE ID`)**: Role-gated workspace with three tabs:
   - **Produk**: Add new products, update stock, price, category, and `image_url`.
   - **Pesanan**: Review all customer orders and transition `payment_status`.
   - **Data Spasial & Pasar**: View `market_zones` (polygons & delivery fees), `cod_spots` (status & `ST_X`/`ST_Y`), and `competitors` (`store_name`, `zone_id`, `ST_X`/`ST_Y`) alongside an SVG coordinate plot of Bangka Belitung points.

### Visual Identity & Theme
- **Aesthetic Direction**: Refined, airy modern modest-fashion boutique—editorial serif headlines paired with crisp sans-serif utility and hairline structural dividers.
- **Color Palette (60-30-10 Discipline)**:
  - Canvas (`60%`): Warm Alabaster (`#FAF8F5`)
  - Structural Surfaces (`30%`): Pure White (`#FFFFFF`) cards with `1px` Stone borders (`#E7E5E4`), Deep Espresso (`#1C1917`) headers and primary ink
  - Accent (`10%`): Rich Terracotta / Rose Clay (`#C26D53`, hover `#A85840`) strictly on primary CTAs and active selection states
  - Semantic Statuses (always paired with explicit text labels): Emerald (`#059669`) for `PAID` / `ACTIVE` / In-Stock, Amber (`#D97706`) for `PENDING`, Rose (`#E11D48`) for `CANCELLED` / Out-of-Stock
- **Typography & Tabular Discipline**:
  - Display: `Playfair Display` (editorial titles, `text-wrap: balance`)
  - Body: `Plus Jakarta Sans` (15px–16px comfortable prose, single-line controls with `whitespace-nowrap`)
  - Numeric/Spatial Data: `JetBrains Mono` / `tabular-nums` for Rupiah prices, stock counts, and GPS coordinates
- **Anti-Slop Restraint**: Unboxed text metadata with `·` separators instead of pill badge clusters, single-level card elevation, no nested card sandwiches, and subtle `<= 200ms` transitions.

---

## 3. Key Product Decisions & Trade-Offs

- **Database Dual-Mode Repository**:
  - *Chosen Approach*: Express API routes delegate to a repository interface implemented with `mysql2/promise` (using real MySQL transactions and spatial functions) and an automatic local persistent fallback when `MYSQL_HOST` / MySQL server is unavailable.
  - *Why*: Ensures strict adherence to the MySQL 8.4.3 schema (`migration_nze_fashion.sql`) while guaranteeing the application works immediately in sandboxed previews without manual database daemon setup.
  - *Alternatives Considered*: Hard-requiring an external MySQL daemon (would fail preview boot without user-supplied credentials) or dropping MySQL altogether (would violate the requested stack).
- **Local Studio Assets + SQL Unsplash Migration**:
  - *Chosen Approach*: Generate local fashion studio images via `generate_image` for frontend rendering and category fallbacks, while embedding valid Unsplash fashion URLs inside `migration_nze_fashion.sql`.
  - *Why*: Eliminates broken external network requests in isolated preview environments while delivering a clean, realistic SQL migration script for MySQL 8.4.3.

---

## 4. Technical Architecture & Data Strategy

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        React + Tailwind Client                          │
│                                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────┐  ┌────────────┐  │
│  │ Auth Screen  │  │  Storefront  │  │ Cart Drawer & │  │   Admin    │  │
│  │ Login/Daftar │  │   Catalog    │  │   Checkout    │  │  Console   │  │
│  └──────┬───────┘  └──────┬───────┘  └───────┬───────┘  └─────┬──────┘  │
│         │                 │                  │                │         │
│         └─────────────────┴────────┬─────────┴────────────────┘         │
│                                    │ REST JSON (Bearer / Session)       │
└────────────────────────────────────┼────────────────────────────────────┘
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      Express.js API Server (/api/*)                     │
│                                                                         │
│  ┌─────────────┐  ┌─────────────┐  ┌────────────────┐  ┌─────────────┐  │
│  │ /api/auth   │  │ /api/       │  │ /api/orders    │  │ /api/       │  │
│  │ login, reg  │  │ products    │  │ tx checkout &  │  │ spatial     │  │
│  └──────┬──────┘  └──────┬──────┘  │ status updates │  └──────┬──────┘  │
│         │                │         └───────┬────────┘         │         │
│         └────────────────┴─────────┬───────┴──────────────────┘         │
│                                    ▼                                    │
│                   ┌──────────────────────────────────┐                  │
│                   │  Database Repository Layer       │                  │
│                   │  • MySQL 8.4.3 (mysql2/promise)  │                  │
│                   │  • Local Persistent Fallback     │                  │
│                   └──────────────────┬───────────────┘                  │
└──────────────────────────────────────┼──────────────────────────────────┘
                                       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     nze_fashion Schema (8 Tables)                       │
│                                                                         │
│  users ──< customers ──< orders ──< order_items >── products            │
│                            │                                            │
│             ┌──────────────┴──────────────┐                             │
│             ▼                             ▼                             │
│       market_zones                    cod_spots                         │
│             ▲                                                           │
│             └──── competitors (zone_id, POINT)                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Data Model & Interactive State Mapping
- **Auth & Customer State**: Login/register stores an authenticated session token and user profile (`user_id`, `full_name`, `phone_number`, `role`, `customer_id`, `address_detail`). Role guards protect `/admin` routes.
- **Catalog & Cart State**: Storefront fetches `/api/products`, filters client-side/server-side by `category` and search query, validates selected quantity against live `stock`, and updates cart context (`product_id`, `quantity`, `price`, `image_url`).
- **Transactional Checkout Flow**: Submitting checkout sends `{ customer_id, address_detail, delivery_type, zone_id, spot_id, items }` to `POST /api/orders`. On the server, a transaction locks/verifies product stock, computes `total_amount` from authoritative DB prices + `market_zones.delivery_fee` (when `ONLINE_DELIVERY`), updates `customers.address_detail`, inserts `orders` and `order_items`, and decrements `products.stock`.
- **Spatial & Admin State**: Admin tabs fetch `/api/products`, `/api/orders?scope=all`, and `/api/spatial/overview` (returning `market_zones` with `ST_AsText(boundary)`, `cod_spots` with `ST_X(location)` / `ST_Y(location)`, and `competitors` with `ST_X(location)` / `ST_Y(location)`). Updating order status or product inventory immediately refreshes the shared state.
