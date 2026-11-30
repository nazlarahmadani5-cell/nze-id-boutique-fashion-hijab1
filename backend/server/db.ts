import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import type { RowDataPacket, ResultSetHeader, Pool } from 'mysql2/promise';
import { hashPassword, verifyPassword } from './auth.ts';
import {
  NZE_STORE_LOCATION,
  calculateDistanceShipping,
  detectZoneForPoint,
} from '../../shared/geo.ts';
import type {
  AdminAnalytics,
  AuthUser,
  CodSpot,
  Competitor,
  CustomerSpatialPoint,
  DeliveryType,
  FulfillmentStatus,
  MarketZone,
  Order,
  OrderItem,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductCategory,
  ProductReviewItem,
  SpatialOverview,
  SpotStatus,
  UserRole,
  Voucher,
} from '../../shared/types.ts';

export interface CreateOrderInput {
  customer_id: number;
  address_detail: string;
  delivery_type: DeliveryType;
  payment_method: PaymentMethod;
  zone_id: number | null;
  spot_id: number | null;
  delivery_lat?: number | null;
  delivery_lng?: number | null;
  voucher_code?: string | null;
  items: Array<{ product_id: number; quantity: number; variant?: string | null }>;
}

export interface CreateProductInput {
  product_name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  image_url: string | null;
}

export interface UpdateProductInput {
  product_name?: string;
  category?: ProductCategory;
  price?: number;
  stock?: number;
  image_url?: string | null;
}

export interface CreateCodSpotInput {
  spot_name: string;
  coord_x: number;
  coord_y: number;
  status?: SpotStatus;
}

export interface CreateCompetitorInput {
  store_name: string;
  coord_x: number;
  coord_y: number;
  zone_id: number | null;
}

export interface UpdateProfileInput {
  full_name?: string;
  address_detail?: string;
  coord_x?: number;
  coord_y?: number;
}

export interface VoucherValidationResult {
  valid: boolean;
  voucher?: Voucher;
  discount_amount: number;
  message: string;
}

export interface CreateVoucherInput {
  code: string;
  description: string;
  discount_type: 'PERCENT' | 'FIXED' | 'FREE_SHIPPING';
  discount_value: number;
  min_purchase: number;
  active?: boolean;
}

export interface NzeRepository {
  readonly engine: 'mysql' | 'local_fallback';
  login(phoneNumber: string, password: string): Promise<AuthUser | null>;
  registerCustomer(input: {
    full_name: string;
    phone_number: string;
    password: string;
    address_detail: string;
  }): Promise<AuthUser>;
  getUserById(userId: number): Promise<AuthUser | null>;
  updateCustomerProfile(userId: number, input: UpdateProfileInput): Promise<AuthUser | null>;
  changePassword(userId: number, currentPassword: string, newPassword: string): Promise<void>;
  getProducts(category?: string, search?: string): Promise<Product[]>;
  createProduct(input: CreateProductInput): Promise<Product>;
  updateProduct(productId: number, input: UpdateProductInput): Promise<Product | null>;
  deleteProduct(productId: number): Promise<boolean>;
  getProductReviews(productId: number): Promise<ProductReviewItem[]>;
  createProductReview(
    productId: number,
    userId: number,
    input: { rating: number; comment: string; location?: string }
  ): Promise<ProductReviewItem>;
  getVouchers(activeOnly?: boolean): Promise<Voucher[]>;
  validateVoucher(
    code: string,
    subtotal: number,
    deliveryFee: number
  ): Promise<VoucherValidationResult>;
  createVoucher(input: CreateVoucherInput): Promise<Voucher>;
  toggleVoucher(voucherId: number, active: boolean): Promise<Voucher | null>;
  getMarketZones(): Promise<MarketZone[]>;
  updateMarketZone(
    zoneId: number,
    input: { zone_name?: string; delivery_fee?: number }
  ): Promise<MarketZone | null>;
  getCodSpots(activeOnly?: boolean): Promise<CodSpot[]>;
  createCodSpot(input: CreateCodSpotInput): Promise<CodSpot>;
  updateCodSpot(
    spotId: number,
    input: { spot_name?: string; status?: SpotStatus }
  ): Promise<CodSpot | null>;
  deleteCodSpot(spotId: number): Promise<boolean>;
  createCompetitor(input: CreateCompetitorInput): Promise<Competitor>;
  deleteCompetitor(competitorId: number): Promise<boolean>;
  getSpatialOverview(): Promise<SpatialOverview>;
  createOrder(input: CreateOrderInput): Promise<Order>;
  getOrdersByCustomer(customerId: number): Promise<Order[]>;
  getAllOrders(): Promise<Order[]>;
  updateOrderPaymentStatus(
    orderId: number,
    status: PaymentStatus,
    actorCustomerId?: number | null,
    isAdmin?: boolean,
    paymentProofNote?: string | null
  ): Promise<Order | null>;
  updateOrderFulfillmentStatus(
    orderId: number,
    fulfillmentStatus?: FulfillmentStatus,
    paymentStatus?: PaymentStatus
  ): Promise<Order | null>;
  getAdminAnalytics(): Promise<AdminAnalytics>;
}

function parsePolygonWktServer(wkt: string): Array<[number, number]> {
  const match = wkt.match(/POLYGON\s*\(\((.+)\)\)/i);
  if (!match) return [];
  return match[1]
    .split(',')
    .map((pair) => {
      const parts = pair.trim().split(/\s+/).map(Number);
      if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
        return [parts[0], parts[1]] as [number, number];
      }
      return null;
    })
    .filter((pt): pt is [number, number] => pt !== null);
}

function computeVoucherDiscount(
  voucher: Voucher,
  subtotal: number,
  deliveryFee: number
): VoucherValidationResult {
  if (!voucher.active) {
    return {
      valid: false,
      discount_amount: 0,
      message: 'Kode promo sedang tidak aktif.',
    };
  }
  if (subtotal < voucher.min_purchase) {
    return {
      valid: false,
      discount_amount: 0,
      message: `Minimal belanja Rp ${voucher.min_purchase.toLocaleString('id-ID')} untuk kode ${voucher.code}.`,
    };
  }
  let discount = 0;
  if (voucher.discount_type === 'PERCENT') {
    discount = Math.round((subtotal * voucher.discount_value) / 100);
  } else if (voucher.discount_type === 'FIXED') {
    discount = Math.min(subtotal, voucher.discount_value);
  } else if (voucher.discount_type === 'FREE_SHIPPING') {
    discount = deliveryFee;
  }
  return {
    valid: true,
    voucher,
    discount_amount: discount,
    message:
      voucher.discount_type === 'FREE_SHIPPING' && deliveryFee === 0
        ? `Kode ${voucher.code} aktif (ongkos kirim sudah Rp 0).`
        : `Promo ${voucher.code} diterapkan (-Rp ${discount.toLocaleString('id-ID')}).`,
  };
}

function deriveFulfillmentStatus(
  paymentStatus: PaymentStatus,
  explicit?: FulfillmentStatus
): FulfillmentStatus {
  if (explicit) return explicit;
  if (paymentStatus === 'CANCELLED') return 'DIBATALKAN';
  if (paymentStatus === 'PAID') return 'DIPROSES';
  return 'MENUNGGU_BAYAR';
}

function computeAnalytics(orders: Order[], totalCustomers: number): AdminAnalytics {
  const paidOrders = orders.filter((o) => o.payment_status === 'PAID');
  const pendingOrders = orders.filter((o) => o.payment_status === 'PENDING');
  const totalRevenue = paidOrders.reduce((s, o) => s + o.total_amount, 0);

  const catMap = new Map<ProductCategory, { units_sold: number; revenue: number }>();
  const prodMap = new Map<
    number,
    { product_id: number; product_name: string; category: ProductCategory; units_sold: number; revenue: number }
  >();
  const payMap = new Map<PaymentMethod, { count: number; total: number }>();

  for (const order of orders) {
    if (order.payment_status === 'CANCELLED') continue;
    const payCur = payMap.get(order.payment_method) ?? { count: 0, total: 0 };
    payCur.count += 1;
    payCur.total += order.total_amount;
    payMap.set(order.payment_method, payCur);

    for (const item of order.items) {
      const cCur = catMap.get(item.category) ?? { units_sold: 0, revenue: 0 };
      cCur.units_sold += item.quantity;
      cCur.revenue += item.subtotal;
      catMap.set(item.category, cCur);

      const pCur = prodMap.get(item.product_id) ?? {
        product_id: item.product_id,
        product_name: item.product_name,
        category: item.category,
        units_sold: 0,
        revenue: 0,
      };
      pCur.units_sold += item.quantity;
      pCur.revenue += item.subtotal;
      prodMap.set(item.product_id, pCur);
    }
  }

  return {
    total_revenue: totalRevenue,
    paid_orders_count: paidOrders.length,
    pending_orders_count: pendingOrders.length,
    total_customers: totalCustomers,
    category_breakdown: Array.from(catMap.entries())
      .map(([category, v]) => ({ category, ...v }))
      .sort((a, b) => b.revenue - a.revenue),
    top_products: Array.from(prodMap.values())
      .sort((a, b) => b.units_sold - a.units_sold || b.revenue - a.revenue)
      .slice(0, 6),
    payment_breakdown: Array.from(payMap.entries()).map(([payment_method, v]) => ({
      payment_method,
      ...v,
    })),
  };
}

// ---------------------------------------------------------------------------
// Seed Data (used by LocalFallbackRepository and MySQL bootstrap)
// ---------------------------------------------------------------------------

interface StoreSchema {
  seed_version?: number;
  users: Array<{
    user_id: number;
    full_name: string;
    phone_number: string;
    password: string | null;
    role: UserRole;
    created_at: string;
  }>;
  customers: Array<{
    customer_id: number;
    user_id: number;
    address_detail: string;
    coord_x: number;
    coord_y: number;
  }>;
  products: Product[];
  reviews: ProductReviewItem[];
  vouchers: Voucher[];
  market_zones: MarketZone[];
  cod_spots: CodSpot[];
  competitors: Array<{
    competitor_id: number;
    store_name: string;
    coord_x: number;
    coord_y: number;
    created_at: string;
    zone_id: number | null;
  }>;
  orders: Array<{
    order_id: number;
    customer_id: number;
    zone_id: number | null;
    order_date: string;
    total_amount: number;
    payment_status: PaymentStatus;
    fulfillment_status?: FulfillmentStatus;
    delivery_type: DeliveryType;
    payment_method?: PaymentMethod;
    payment_proof_note?: string | null;
    voucher_code?: string | null;
    discount_amount?: number;
    spot_id: number | null;
    delivery_lat?: number | null;
    delivery_lng?: number | null;
    distance_km?: number | null;
    delivery_tier_label?: string | null;
    delivery_fee?: number | null;
  }>;
  order_items: Array<{
    item_id: number;
    order_id: number;
    product_id: number;
    quantity: number;
    subtotal: number;
    variant?: string | null;
  }>;
}

const CURRENT_SEED_VERSION = 7;

const DEFAULT_SEED_DATA: StoreSchema = {
  seed_version: CURRENT_SEED_VERSION,
  users: [
    {
      user_id: 1,
      full_name: 'Nazla Rahmadani',
      phone_number: '08889331581',
      password: 'admin123',
      role: 'ADMIN',
      created_at: '2026-11-02T05:27:32.000Z',
    },
    {
      user_id: 2,
      full_name: 'Nadjwa Nurfaiza',
      phone_number: '081277889900',
      password: 'user123',
      role: 'CUSTOMER',
      created_at: '2026-11-02T05:27:32.000Z',
    },
  ],
  customers: [
    {
      customer_id: 1,
      user_id: 2,
      address_detail: 'Kampus UBB Balunijuk, Kabupaten Bangka',
      coord_x: -2.071,
      coord_y: 106.088,
    },
  ],
  products: [
    {
      product_id: 1,
      product_name: 'Pashmina Ceruty Premium',
      category: 'HIJAB',
      price: 35000,
      stock: 50,
      image_url: '/src/assets/images/product_pashmina_ceruty_1794975947891.jpg',
    },
    {
      product_id: 2,
      product_name: 'Blouse Wanita Trendy',
      category: 'BAJU',
      price: 105000,
      stock: 20,
      image_url: '/src/assets/images/product_blouse_trendy_1794975946106.jpg',
    },
    {
      product_id: 3,
      product_name: 'Culotte Linen Pants',
      category: 'CELANA',
      price: 85000,
      stock: 15,
      image_url: '/src/assets/images/product_culotte_linen_1794975949141.jpg',
    },
    {
      product_id: 4,
      product_name: 'Bella Square Polycotton',
      category: 'HIJAB',
      price: 20000,
      stock: 60,
      image_url: '/src/assets/images/product_square_bergo_1794985444014.jpg',
    },
    {
      product_id: 5,
      product_name: 'Bergo Maryam Daily',
      category: 'HIJAB',
      price: 28000,
      stock: 40,
      image_url: '/src/assets/images/product_bergo_maryam_1794987614554.jpg',
    },
    {
      product_id: 6,
      product_name: 'Pashmina Silk Crinkle',
      category: 'HIJAB',
      price: 45000,
      stock: 30,
      image_url: '/src/assets/images/product_pashmina_silk_1794987614227.jpg',
    },
    {
      product_id: 7,
      product_name: 'Kemeja Oversize Linen',
      category: 'BAJU',
      price: 95000,
      stock: 25,
      image_url: '/src/assets/images/product_kemeja_oversize_1794987618894.jpg',
    },
    {
      product_id: 8,
      product_name: 'Tunik Rayon Premium',
      category: 'BAJU',
      price: 115000,
      stock: 18,
      image_url: '/src/assets/images/product_tunik_kemeja_1794985443873.jpg',
    },
    {
      product_id: 9,
      product_name: 'Highwaist Loose Jeans',
      category: 'CELANA',
      price: 135000,
      stock: 15,
      image_url: '/src/assets/images/product_highwaist_jeans_1794987616014.jpg',
    },
    {
      product_id: 10,
      product_name: 'Rok Plisket Premium',
      category: 'ROK',
      price: 65000,
      stock: 30,
      image_url: '/src/assets/images/product_rok_plisket_1794985444535.jpg',
    },
    {
      product_id: 11,
      product_name: 'A-Line Satin Skirt',
      category: 'ROK',
      price: 85000,
      stock: 20,
      image_url: '/src/assets/images/product_satin_skirt_1794987615451.jpg',
    },
    {
      product_id: 12,
      product_name: 'Cardigan Rajut Cable',
      category: 'OUTER',
      price: 90000,
      stock: 22,
      image_url: '/src/assets/images/product_outer_cardigan_1794985444913.jpg',
    },
    {
      product_id: 13,
      product_name: 'Blazer Casual Korean Style',
      category: 'OUTER',
      price: 145000,
      stock: 12,
      image_url: '/src/assets/images/product_blazer_korean_1794987615967.jpg',
    },
    {
      product_id: 14,
      product_name: 'Ciput Rajut Anti Pusing',
      category: 'OTHER',
      price: 12000,
      stock: 100,
      image_url: '/src/assets/images/product_hijab_accessories_1794985445307.jpg',
    },
    {
      product_id: 15,
      product_name: 'Scrunchie Satin Jumbo',
      category: 'OTHER',
      price: 10000,
      stock: 80,
      image_url: '/src/assets/images/product_scrunchie_satin_1794987617430.jpg',
    },
  ],
  reviews: [
    {
      review_id: 1,
      product_id: 1,
      user_id: 2,
      reviewer_name: 'Nadjwa N.',
      location: 'Balunijuk',
      rating: 5,
      comment: 'Bahannya jatuh dan rapi banget dipakai seharian ke kampus, jahitan tepinya halus.',
      created_at: '2026-11-12T08:30:00.000Z',
    },
    {
      review_id: 2,
      product_id: 1,
      user_id: null,
      reviewer_name: 'Rani A.',
      location: 'Pangkalpinang',
      rating: 5,
      comment: 'Warna warm cream sesuai foto asli, pengiriman kurir cepat sampai rumah.',
      created_at: '2026-11-14T11:10:00.000Z',
    },
    {
      review_id: 3,
      product_id: 2,
      user_id: null,
      reviewer_name: 'Siti M.',
      location: 'Sungailiat',
      rating: 5,
      comment: 'Cutting-nya sopan dan adem dipakai cuaca Bangka, cocok untuk kerja maupun acara santai.',
      created_at: '2026-11-15T15:20:00.000Z',
    },
    {
      review_id: 4,
      product_id: 8,
      user_id: 2,
      reviewer_name: 'Nadjwa N.',
      location: 'Balunijuk',
      rating: 5,
      comment: 'Tunik rayonnya lembut sekali dan tidak menerawang. COD di Gerbang UBB tepat waktu.',
      created_at: '2026-11-16T09:05:00.000Z',
    },
  ],
  vouchers: [
    {
      voucher_id: 1,
      code: 'NZE10',
      description: 'Diskon 10% semua produk minimal belanja Rp 50.000',
      discount_type: 'PERCENT',
      discount_value: 10,
      min_purchase: 50000,
      active: true,
    },
    {
      voucher_id: 2,
      code: 'HEMAT15K',
      description: 'Potongan langsung Rp 15.000 minimal belanja Rp 100.000',
      discount_type: 'FIXED',
      discount_value: 15000,
      min_purchase: 100000,
      active: true,
    },
    {
      voucher_id: 3,
      code: 'ONGKIRGRATIS',
      description: 'Gratis ongkos kirim kurir jarak minimal belanja Rp 120.000',
      discount_type: 'FREE_SHIPPING',
      discount_value: 25000,
      min_purchase: 120000,
      active: true,
    },
  ],
  market_zones: [
    {
      zone_id: 1,
      zone_name: 'Zona Pangkalpinang Kota',
      delivery_fee: 5000,
      boundary_wkt:
        'POLYGON((-2.10 106.09, -2.10 106.14, -2.15 106.14, -2.15 106.09, -2.10 106.09))',
      boundary_coords: [
        [-2.1, 106.09],
        [-2.1, 106.14],
        [-2.15, 106.14],
        [-2.15, 106.09],
        [-2.1, 106.09],
      ],
      created_at: '2026-11-02T05:27:32.000Z',
    },
    {
      zone_id: 2,
      zone_name: 'Zona Jalur Balunijuk - Sungailiat',
      delivery_fee: 10000,
      boundary_wkt:
        'POLYGON((-1.84 106.07, -1.84 106.13, -2.09 106.13, -2.09 106.07, -1.84 106.07))',
      boundary_coords: [
        [-1.84, 106.07],
        [-1.84, 106.13],
        [-2.09, 106.13],
        [-2.09, 106.07],
        [-1.84, 106.07],
      ],
      created_at: '2026-11-02T05:27:32.000Z',
    },
  ],
  cod_spots: [
    {
      spot_id: 1,
      spot_name: 'Point COD Alun-Alun Sungailiat',
      coord_x: -1.856,
      coord_y: 106.118,
      status: 'ACTIVE',
    },
    {
      spot_id: 2,
      spot_name: 'Point COD Gerbang Kampus UBB Balunijuk',
      coord_x: -2.0695,
      coord_y: 106.0865,
      status: 'ACTIVE',
    },
    {
      spot_id: 3,
      spot_name: 'Point COD Alun-Alun Taman Merdeka Pangkalpinang',
      coord_x: -2.131,
      coord_y: 106.1165,
      status: 'ACTIVE',
    },
  ],
  competitors: [
    {
      competitor_id: 1,
      store_name: 'Toko Hijab Pesaing A',
      coord_x: -2.125,
      coord_y: 106.112,
      created_at: '2026-11-02T05:27:32.000Z',
      zone_id: 1,
    },
    {
      competitor_id: 2,
      store_name: 'Butik Fashion Pesaing B',
      coord_x: -1.86,
      coord_y: 106.12,
      created_at: '2026-11-02T05:27:32.000Z',
      zone_id: 2,
    },
  ],
  orders: [
    {
      order_id: 1,
      customer_id: 1,
      zone_id: null,
      order_date: '2026-11-15T09:15:00.000Z',
      total_amount: 175000,
      payment_status: 'PAID',
      fulfillment_status: 'SELESAI',
      delivery_type: 'COD',
      payment_method: 'COD_CASH',
      payment_proof_note: 'Diterima tunai di Gerbang UBB',
      spot_id: 2,
      delivery_lat: -2.0695,
      delivery_lng: 106.0865,
    },
    {
      order_id: 2,
      customer_id: 1,
      zone_id: 2,
      order_date: '2026-11-17T14:30:00.000Z',
      total_amount: 145000,
      payment_status: 'PENDING',
      fulfillment_status: 'MENUNGGU_BAYAR',
      delivery_type: 'ONLINE_DELIVERY',
      payment_method: 'QRIS',
      spot_id: null,
      delivery_lat: -2.071,
      delivery_lng: 106.088,
      delivery_fee: 10000,
    },
  ],
  order_items: [
    {
      item_id: 1,
      order_id: 1,
      product_id: 1,
      quantity: 2,
      subtotal: 70000,
      variant: 'Warm Cream',
    },
    {
      item_id: 2,
      order_id: 1,
      product_id: 2,
      quantity: 1,
      subtotal: 105000,
      variant: 'Mocca',
    },
    {
      item_id: 3,
      order_id: 2,
      product_id: 8,
      quantity: 1,
      subtotal: 115000,
      variant: 'Warm Cream',
    },
    {
      item_id: 4,
      order_id: 2,
      product_id: 4,
      quantity: 1,
      subtotal: 20000,
      variant: 'Jetblack',
    },
  ],
};

// ---------------------------------------------------------------------------
// MySQL 8.4.3 Repository Implementation (mysql2/promise)
// ---------------------------------------------------------------------------

class MysqlRepository implements NzeRepository {
  readonly engine = 'mysql' as const;
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async initSchema(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS product_reviews (
        review_id INT NOT NULL AUTO_INCREMENT,
        product_id INT NOT NULL,
        user_id INT NULL,
        reviewer_name VARCHAR(120) NOT NULL,
        location VARCHAR(120) NOT NULL DEFAULT 'Bangka Belitung',
        rating TINYINT NOT NULL DEFAULT 5,
        comment TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (review_id),
        KEY idx_reviews_product (product_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS vouchers (
        voucher_id INT NOT NULL AUTO_INCREMENT,
        code VARCHAR(40) NOT NULL,
        description VARCHAR(255) NOT NULL,
        discount_type ENUM('PERCENT','FIXED','FREE_SHIPPING') NOT NULL,
        discount_value DECIMAL(12,2) NOT NULL DEFAULT 0,
        min_purchase DECIMAL(12,2) NOT NULL DEFAULT 0,
        active TINYINT(1) NOT NULL DEFAULT 1,
        PRIMARY KEY (voucher_id),
        UNIQUE KEY uq_vouchers_code (code)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await this.ensureColumn(
      'orders',
      'fulfillment_status',
      `ENUM('MENUNGGU_BAYAR','DIPROSES','DIKIRIM','SELESAI','DIBATALKAN') NOT NULL DEFAULT 'MENUNGGU_BAYAR'`
    );
    await this.ensureColumn('orders', 'payment_proof_note', 'VARCHAR(255) NULL');
    await this.ensureColumn('orders', 'voucher_code', 'VARCHAR(40) NULL');
    await this.ensureColumn('orders', 'discount_amount', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await this.ensureColumn('orders', 'delivery_fee', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
    await this.ensureColumn('orders', 'address_detail', 'TEXT NULL');
    await this.ensureColumn('orders', 'delivery_location', 'POINT NULL');
    await this.ensureColumn('order_items', 'variant', 'VARCHAR(80) NULL');
    await this.ensureColumn('products', 'is_active', 'TINYINT(1) NOT NULL DEFAULT 1');

    const [vCount] = await this.pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM vouchers`);
    if (Number(vCount[0]?.cnt ?? 0) === 0) {
      for (const v of DEFAULT_SEED_DATA.vouchers) {
        await this.pool.query(
          `INSERT IGNORE INTO vouchers (voucher_id, code, description, discount_type, discount_value, min_purchase, active)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [v.voucher_id, v.code, v.description, v.discount_type, v.discount_value, v.min_purchase, v.active ? 1 : 0]
        );
      }
    }

    const [rCount] = await this.pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM product_reviews`);
    if (Number(rCount[0]?.cnt ?? 0) === 0) {
      for (const r of DEFAULT_SEED_DATA.reviews) {
        await this.pool.query(
          `INSERT IGNORE INTO product_reviews (review_id, product_id, user_id, reviewer_name, location, rating, comment)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [r.review_id, r.product_id, r.user_id, r.reviewer_name, r.location, r.rating, r.comment]
        );
      }
    }
  }

  private async ensureColumn(table: string, column: string, definition: string): Promise<void> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
       LIMIT 1`,
      [table, column]
    );
    if (rows.length === 0) {
      await this.pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
    }
  }

  async login(phoneNumber: string, password: string): Promise<AuthUser | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT u.user_id, u.full_name, u.phone_number, u.password, u.role, u.created_at,
              c.customer_id, c.address_detail,
              ST_X(c.location) AS coord_x, ST_Y(c.location) AS coord_y
       FROM users u
       LEFT JOIN customers c ON c.user_id = u.user_id
       WHERE u.phone_number = ?
       LIMIT 1`,
      [phoneNumber]
    );
    if (rows.length === 0) return null;
    const row = rows[0];
    const storedPassword = row.password as string | null;
    if (!verifyPassword(password, storedPassword)) {
      return null;
    }
    if (storedPassword && /^\$2[aby]\$/.test(storedPassword)) {
      await this.pool.query(`UPDATE users SET password = ? WHERE user_id = ?`, [
        hashPassword(password),
        Number(row.user_id),
      ]);
    }
    return {
      user_id: Number(row.user_id),
      full_name: String(row.full_name),
      phone_number: String(row.phone_number),
      role: row.role as UserRole,
      created_at: String(row.created_at),
      customer_id: row.customer_id ? Number(row.customer_id) : null,
      address_detail: row.address_detail ? String(row.address_detail) : null,
      coord_x: row.coord_x !== null && row.coord_x !== undefined ? Number(row.coord_x) : null,
      coord_y: row.coord_y !== null && row.coord_y !== undefined ? Number(row.coord_y) : null,
    };
  }

  async registerCustomer(input: {
    full_name: string;
    phone_number: string;
    password: string;
    address_detail: string;
  }): Promise<AuthUser> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();

      const [existing] = await conn.query<RowDataPacket[]>(
        'SELECT user_id FROM users WHERE phone_number = ? LIMIT 1',
        [input.phone_number]
      );
      if (existing.length > 0) {
        throw new Error('Nomor HP sudah terdaftar. Silakan masuk.');
      }

      const hashed = hashPassword(input.password);
      const [userRes] = await conn.query<ResultSetHeader>(
        `INSERT INTO users (full_name, phone_number, password, role) VALUES (?, ?, ?, 'CUSTOMER')`,
        [input.full_name, input.phone_number, hashed]
      );
      const userId = userRes.insertId;

      const [custRes] = await conn.query<ResultSetHeader>(
        `INSERT INTO customers (user_id, address_detail, location) VALUES (?, ?, ST_GeomFromText('POINT(-2.1315 106.1130)'))`,
        [userId, input.address_detail || 'Pangkalpinang, Bangka Belitung']
      );

      await conn.commit();

      const created = await this.getUserById(userId);
      if (created) return created;
      return {
        user_id: userId,
        full_name: input.full_name,
        phone_number: input.phone_number,
        role: 'CUSTOMER',
        created_at: new Date().toISOString(),
        customer_id: custRes.insertId,
        address_detail: input.address_detail || 'Pangkalpinang, Bangka Belitung',
        coord_x: -2.1315,
        coord_y: 106.113,
      };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  async getUserById(userId: number): Promise<AuthUser | null> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT u.user_id, u.full_name, u.phone_number, u.role, u.created_at,
              c.customer_id, c.address_detail,
              ST_X(c.location) AS coord_x, ST_Y(c.location) AS coord_y
       FROM users u
       LEFT JOIN customers c ON c.user_id = u.user_id
       WHERE u.user_id = ?
       LIMIT 1`,
      [userId]
    );
    if (rows.length === 0) return null;
    const row = rows[0];
    return {
      user_id: Number(row.user_id),
      full_name: String(row.full_name),
      phone_number: String(row.phone_number),
      role: row.role as UserRole,
      created_at: String(row.created_at),
      customer_id: row.customer_id ? Number(row.customer_id) : null,
      address_detail: row.address_detail ? String(row.address_detail) : null,
      coord_x: row.coord_x !== null && row.coord_x !== undefined ? Number(row.coord_x) : null,
      coord_y: row.coord_y !== null && row.coord_y !== undefined ? Number(row.coord_y) : null,
    };
  }

  async updateCustomerProfile(userId: number, input: UpdateProfileInput): Promise<AuthUser | null> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      if (input.full_name && input.full_name.trim()) {
        await conn.query(`UPDATE users SET full_name = ? WHERE user_id = ?`, [
          input.full_name.trim(),
          userId,
        ]);
      }
      if (input.address_detail !== undefined) {
        await conn.query(`UPDATE customers SET address_detail = ? WHERE user_id = ?`, [
          input.address_detail.trim(),
          userId,
        ]);
      }
      if (
        input.coord_x !== undefined &&
        input.coord_y !== undefined &&
        !Number.isNaN(input.coord_x) &&
        !Number.isNaN(input.coord_y)
      ) {
        const wkt = `POINT(${Number(input.coord_x)} ${Number(input.coord_y)})`;
        await conn.query(`UPDATE customers SET location = ST_GeomFromText(?) WHERE user_id = ?`, [
          wkt,
          userId,
        ]);
      }
      await conn.commit();
      return this.getUserById(userId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async changePassword(userId: number, currentPassword: string, newPassword: string): Promise<void> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT password FROM users WHERE user_id = ? LIMIT 1`,
      [userId]
    );
    if (rows.length === 0) throw new Error('Pengguna tidak ditemukan.');
    if (!verifyPassword(currentPassword, rows[0].password as string | null)) {
      throw new Error('Kata sandi saat ini tidak sesuai.');
    }
    const hashed = hashPassword(newPassword);
    await this.pool.query(`UPDATE users SET password = ? WHERE user_id = ?`, [hashed, userId]);
  }

  async getProducts(category?: string, search?: string): Promise<Product[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (category && category !== 'ALL' && category !== 'Semua') {
      conditions.push('category = ?');
      params.push(category);
    }
    if (search && search.trim()) {
      conditions.push('product_name LIKE ?');
      params.push(`%${search.trim()}%`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT product_id, product_name, category, price, stock, image_url
       FROM products ${where ? `${where} AND is_active = 1` : 'WHERE is_active = 1'}
       ORDER BY product_id ASC`,
      params
    );

    return rows.map((r) => ({
      product_id: Number(r.product_id),
      product_name: String(r.product_name),
      category: r.category as ProductCategory,
      price: Number(r.price),
      stock: Number(r.stock),
      image_url: r.image_url ? String(r.image_url) : null,
    }));
  }

  async createProduct(input: CreateProductInput): Promise<Product> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO products (product_name, category, price, stock, image_url) VALUES (?, ?, ?, ?, ?)`,
      [input.product_name, input.category, input.price, input.stock, input.image_url]
    );
    return {
      product_id: res.insertId,
      product_name: input.product_name,
      category: input.category,
      price: input.price,
      stock: input.stock,
      image_url: input.image_url,
    };
  }

  async updateProduct(productId: number, input: UpdateProductInput): Promise<Product | null> {
    const fields: string[] = [];
    const params: unknown[] = [];

    if (input.product_name !== undefined) {
      fields.push('product_name = ?');
      params.push(input.product_name);
    }
    if (input.category !== undefined) {
      fields.push('category = ?');
      params.push(input.category);
    }
    if (input.price !== undefined) {
      fields.push('price = ?');
      params.push(input.price);
    }
    if (input.stock !== undefined) {
      fields.push('stock = ?');
      params.push(input.stock);
    }
    if (input.image_url !== undefined) {
      fields.push('image_url = ?');
      params.push(input.image_url);
    }

    if (fields.length > 0) {
      params.push(productId);
      await this.pool.query(`UPDATE products SET ${fields.join(', ')} WHERE product_id = ?`, params);
    }

    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT product_id, product_name, category, price, stock, image_url FROM products WHERE product_id = ?`,
      [productId]
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      product_id: Number(r.product_id),
      product_name: String(r.product_name),
      category: r.category as ProductCategory,
      price: Number(r.price),
      stock: Number(r.stock),
      image_url: r.image_url ? String(r.image_url) : null,
    };
  }

  async deleteProduct(productId: number): Promise<boolean> {
    const [res] = await this.pool.query<ResultSetHeader>(`DELETE FROM products WHERE product_id = ?`, [
      productId,
    ]);
    return res.affectedRows > 0;
  }

  async getProductReviews(productId: number): Promise<ProductReviewItem[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT review_id, product_id, user_id, reviewer_name, location, rating, comment, created_at
       FROM product_reviews
       WHERE product_id = ?
       ORDER BY review_id DESC`,
      [productId]
    );
    return rows.map((r) => ({
      review_id: Number(r.review_id),
      product_id: Number(r.product_id),
      user_id: r.user_id !== null ? Number(r.user_id) : null,
      reviewer_name: String(r.reviewer_name),
      location: String(r.location),
      rating: Number(r.rating),
      comment: String(r.comment),
      created_at: String(r.created_at),
    }));
  }

  async createProductReview(
    productId: number,
    userId: number,
    input: { rating: number; comment: string; location?: string }
  ): Promise<ProductReviewItem> {
    const user = await this.getUserById(userId);
    const reviewerName = user?.full_name || 'Pelanggan NZE ID';
    const location =
      input.location?.trim() ||
      user?.address_detail?.split(',')[0] ||
      'Bangka Belitung';
    const rating = Math.max(1, Math.min(5, Math.round(input.rating)));
    const comment = input.comment.trim();

    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO product_reviews (product_id, user_id, reviewer_name, location, rating, comment)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [productId, userId, reviewerName, location, rating, comment]
    );

    return {
      review_id: res.insertId,
      product_id: productId,
      user_id: userId,
      reviewer_name: reviewerName,
      location,
      rating,
      comment,
      created_at: new Date().toISOString(),
    };
  }

  async getVouchers(activeOnly = false): Promise<Voucher[]> {
    const where = activeOnly ? `WHERE active = 1` : '';
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT voucher_id, code, description, discount_type, discount_value, min_purchase, active
       FROM vouchers ${where}
       ORDER BY voucher_id ASC`
    );
    return rows.map((r) => ({
      voucher_id: Number(r.voucher_id),
      code: String(r.code),
      description: String(r.description),
      discount_type: r.discount_type as Voucher['discount_type'],
      discount_value: Number(r.discount_value),
      min_purchase: Number(r.min_purchase),
      active: Boolean(r.active),
    }));
  }

  async validateVoucher(
    code: string,
    subtotal: number,
    deliveryFee: number
  ): Promise<VoucherValidationResult> {
    const normalized = code.trim().toUpperCase();
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT voucher_id, code, description, discount_type, discount_value, min_purchase, active
       FROM vouchers WHERE UPPER(code) = ? LIMIT 1`,
      [normalized]
    );
    if (rows.length === 0) {
      return { valid: false, discount_amount: 0, message: `Kode promo "${normalized}" tidak ditemukan.` };
    }
    const r = rows[0];
    const voucher: Voucher = {
      voucher_id: Number(r.voucher_id),
      code: String(r.code),
      description: String(r.description),
      discount_type: r.discount_type as Voucher['discount_type'],
      discount_value: Number(r.discount_value),
      min_purchase: Number(r.min_purchase),
      active: Boolean(r.active),
    };
    return computeVoucherDiscount(voucher, subtotal, deliveryFee);
  }

  async createVoucher(input: CreateVoucherInput): Promise<Voucher> {
    const code = input.code.trim().toUpperCase();
    const [existing] = await this.pool.query<RowDataPacket[]>(
      `SELECT voucher_id FROM vouchers WHERE UPPER(code) = ? LIMIT 1`,
      [code]
    );
    if (existing.length > 0) {
      throw new Error(`Kode promo ${code} sudah terdaftar.`);
    }
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO vouchers (code, description, discount_type, discount_value, min_purchase, active)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        code,
        input.description.trim(),
        input.discount_type,
        Number(input.discount_value),
        Number(input.min_purchase),
        input.active ?? true ? 1 : 0,
      ]
    );
    return {
      voucher_id: res.insertId,
      code,
      description: input.description.trim(),
      discount_type: input.discount_type,
      discount_value: Number(input.discount_value),
      min_purchase: Number(input.min_purchase),
      active: input.active ?? true,
    };
  }

  async toggleVoucher(voucherId: number, active: boolean): Promise<Voucher | null> {
    await this.pool.query(`UPDATE vouchers SET active = ? WHERE voucher_id = ?`, [
      active ? 1 : 0,
      voucherId,
    ]);
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT voucher_id, code, description, discount_type, discount_value, min_purchase, active
       FROM vouchers WHERE voucher_id = ? LIMIT 1`,
      [voucherId]
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      voucher_id: Number(r.voucher_id),
      code: String(r.code),
      description: String(r.description),
      discount_type: r.discount_type as Voucher['discount_type'],
      discount_value: Number(r.discount_value),
      min_purchase: Number(r.min_purchase),
      active: Boolean(r.active),
    };
  }

  async getMarketZones(): Promise<MarketZone[]> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT zone_id, zone_name, delivery_fee, ST_AsText(boundary) AS boundary_wkt, created_at
       FROM market_zones
       ORDER BY zone_id ASC`
    );
    return rows.map((r) => {
      const wkt = String(r.boundary_wkt);
      return {
        zone_id: Number(r.zone_id),
        zone_name: String(r.zone_name),
        delivery_fee: Number(r.delivery_fee),
        boundary_wkt: wkt,
        boundary_coords: parsePolygonWktServer(wkt),
        created_at: String(r.created_at),
      };
    });
  }

  async updateMarketZone(
    zoneId: number,
    input: { zone_name?: string; delivery_fee?: number }
  ): Promise<MarketZone | null> {
    const fields: string[] = [];
    const params: unknown[] = [];
    if (input.zone_name !== undefined) {
      fields.push('zone_name = ?');
      params.push(input.zone_name.trim());
    }
    if (input.delivery_fee !== undefined) {
      fields.push('delivery_fee = ?');
      params.push(Number(input.delivery_fee));
    }
    if (fields.length > 0) {
      params.push(zoneId);
      await this.pool.query(`UPDATE market_zones SET ${fields.join(', ')} WHERE zone_id = ?`, params);
    }
    const zones = await this.getMarketZones();
    return zones.find((z) => z.zone_id === zoneId) ?? null;
  }

  async getCodSpots(activeOnly = false): Promise<CodSpot[]> {
    const where = activeOnly ? `WHERE status = 'ACTIVE'` : '';
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT spot_id, spot_name, ST_X(location) AS coord_x, ST_Y(location) AS coord_y, status
       FROM cod_spots ${where}
       ORDER BY spot_id ASC`
    );
    return rows.map((r) => ({
      spot_id: Number(r.spot_id),
      spot_name: String(r.spot_name),
      coord_x: Number(r.coord_x),
      coord_y: Number(r.coord_y),
      status: r.status as SpotStatus,
    }));
  }

  async createCodSpot(input: CreateCodSpotInput): Promise<CodSpot> {
    const status: SpotStatus = input.status ?? 'ACTIVE';
    const wkt = `POINT(${Number(input.coord_x)} ${Number(input.coord_y)})`;
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO cod_spots (spot_name, location, status) VALUES (?, ST_GeomFromText(?), ?)`,
      [input.spot_name, wkt, status]
    );
    return {
      spot_id: res.insertId,
      spot_name: input.spot_name,
      coord_x: Number(input.coord_x),
      coord_y: Number(input.coord_y),
      status,
    };
  }

  async updateCodSpot(
    spotId: number,
    input: { spot_name?: string; status?: SpotStatus }
  ): Promise<CodSpot | null> {
    const fields: string[] = [];
    const params: unknown[] = [];
    if (input.spot_name !== undefined) {
      fields.push('spot_name = ?');
      params.push(input.spot_name.trim());
    }
    if (input.status !== undefined) {
      fields.push('status = ?');
      params.push(input.status);
    }
    if (fields.length > 0) {
      params.push(spotId);
      await this.pool.query(`UPDATE cod_spots SET ${fields.join(', ')} WHERE spot_id = ?`, params);
    }
    const spots = await this.getCodSpots(false);
    return spots.find((s) => s.spot_id === spotId) ?? null;
  }

  async deleteCodSpot(spotId: number): Promise<boolean> {
    const [res] = await this.pool.query<ResultSetHeader>(`DELETE FROM cod_spots WHERE spot_id = ?`, [
      spotId,
    ]);
    return res.affectedRows > 0;
  }

  async createCompetitor(input: CreateCompetitorInput): Promise<Competitor> {
    const wkt = `POINT(${Number(input.coord_x)} ${Number(input.coord_y)})`;
    const [res] = await this.pool.query<ResultSetHeader>(
      `INSERT INTO competitors (store_name, location, zone_id) VALUES (?, ST_GeomFromText(?), ?)`,
      [input.store_name, wkt, input.zone_id]
    );
    const zones = await this.getMarketZones();
    const zone = input.zone_id ? zones.find((z) => z.zone_id === input.zone_id) : undefined;
    return {
      competitor_id: res.insertId,
      store_name: input.store_name,
      coord_x: Number(input.coord_x),
      coord_y: Number(input.coord_y),
      created_at: new Date().toISOString(),
      zone_id: input.zone_id,
      zone_name: zone?.zone_name ?? null,
    };
  }

  async deleteCompetitor(competitorId: number): Promise<boolean> {
    const [res] = await this.pool.query<ResultSetHeader>(
      `DELETE FROM competitors WHERE competitor_id = ?`,
      [competitorId]
    );
    return res.affectedRows > 0;
  }

  async getSpatialOverview(): Promise<SpatialOverview> {
    const [zones, codSpots, compRows, custRows] = await Promise.all([
      this.getMarketZones(),
      this.getCodSpots(false),
      this.pool.query<RowDataPacket[]>(
        `SELECT c.competitor_id, c.store_name, ST_X(c.location) AS coord_x, ST_Y(c.location) AS coord_y,
                c.created_at, c.zone_id, mz.zone_name
         FROM competitors c
         LEFT JOIN market_zones mz ON mz.zone_id = c.zone_id
         ORDER BY c.competitor_id ASC`
      ),
      this.pool.query<RowDataPacket[]>(
        `SELECT cust.customer_id, u.full_name, cust.address_detail,
                ST_X(cust.location) AS coord_x, ST_Y(cust.location) AS coord_y
         FROM customers cust
         INNER JOIN users u ON u.user_id = cust.user_id
         ORDER BY cust.customer_id ASC`
      ),
    ]);

    const competitors: Competitor[] = compRows[0].map((r) => ({
      competitor_id: Number(r.competitor_id),
      store_name: String(r.store_name),
      coord_x: Number(r.coord_x),
      coord_y: Number(r.coord_y),
      created_at: String(r.created_at),
      zone_id: r.zone_id ? Number(r.zone_id) : null,
      zone_name: r.zone_name ? String(r.zone_name) : null,
    }));

    const customers: CustomerSpatialPoint[] = custRows[0].map((r) => ({
      customer_id: Number(r.customer_id),
      full_name: String(r.full_name),
      address_detail: String(r.address_detail),
      coord_x: Number(r.coord_x),
      coord_y: Number(r.coord_y),
    }));

    return {
      zones,
      cod_spots: codSpots,
      competitors,
      customers,
      storage_engine: 'mysql',
    };
  }

  async createOrder(input: CreateOrderInput): Promise<Order> {
    if (!input.items || input.items.length === 0) {
      throw new Error('Keranjang belanja kosong.');
    }

    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();

      const [customerRows] = await conn.query<RowDataPacket[]>(
        `SELECT address_detail, ST_X(location) AS coord_x, ST_Y(location) AS coord_y
         FROM customers WHERE customer_id = ? FOR UPDATE`,
        [input.customer_id]
      );
      if (customerRows.length === 0) {
        throw new Error('Data pelanggan tidak ditemukan.');
      }

      const orderAddress =
        input.address_detail.trim() || String(customerRows[0].address_detail || '');
      if (input.address_detail && input.address_detail.trim()) {
        await conn.query(`UPDATE customers SET address_detail = ? WHERE customer_id = ?`, [
          input.address_detail.trim(),
          input.customer_id,
        ]);
      }

      let deliveryFee = 0;
      let resolvedZoneId: number | null = null;
      let resolvedSpotId: number | null = null;
      let deliveryLat = Number(customerRows[0].coord_x ?? NZE_STORE_LOCATION.lat);
      let deliveryLng = Number(customerRows[0].coord_y ?? NZE_STORE_LOCATION.lng);

      if (input.delivery_type === 'ONLINE_DELIVERY') {
        deliveryLat =
          input.delivery_lat !== undefined && input.delivery_lat !== null
            ? Number(input.delivery_lat)
            : deliveryLat;
        deliveryLng =
          input.delivery_lng !== undefined && input.delivery_lng !== null
            ? Number(input.delivery_lng)
            : deliveryLng;
        if (
          !Number.isFinite(deliveryLat) ||
          !Number.isFinite(deliveryLng) ||
          Math.abs(deliveryLat) > 90 ||
          Math.abs(deliveryLng) > 180
        ) {
          throw new Error('Koordinat alamat pengiriman tidak valid.');
        }

        const [zoneRows] = await conn.query<RowDataPacket[]>(
          `SELECT zone_id, zone_name, delivery_fee, ST_AsText(boundary) AS boundary_wkt
           FROM market_zones ORDER BY zone_id ASC`
        );
        const zones: MarketZone[] = zoneRows.map((zone) => {
          const boundaryWkt = String(zone.boundary_wkt);
          return {
            zone_id: Number(zone.zone_id),
            zone_name: String(zone.zone_name),
            delivery_fee: Number(zone.delivery_fee),
            boundary_wkt: boundaryWkt,
            boundary_coords: parsePolygonWktServer(boundaryWkt),
            created_at: '',
          };
        });
        const matchedZone = detectZoneForPoint(deliveryLat, deliveryLng, zones);
        resolvedZoneId = matchedZone?.zone_id ?? null;
        deliveryFee = matchedZone?.delivery_fee ?? calculateDistanceShipping(deliveryLat, deliveryLng).fee;
        const customerPointWkt = `POINT(${deliveryLat} ${deliveryLng})`;
        await conn.query(`UPDATE customers SET location = ST_GeomFromText(?) WHERE customer_id = ?`, [
          customerPointWkt,
          input.customer_id,
        ]);
      } else if (input.delivery_type === 'COD') {
        if (!input.spot_id) {
          throw new Error('Pilih titik COD aktif terlebih dahulu.');
        }
        const [spotRows] = await conn.query<RowDataPacket[]>(
          `SELECT spot_id, ST_X(location) AS coord_x, ST_Y(location) AS coord_y
           FROM cod_spots WHERE spot_id = ? AND status = 'ACTIVE' LIMIT 1`,
          [input.spot_id]
        );
        if (spotRows.length === 0) {
          throw new Error('Titik COD tidak tersedia atau sedang nonaktif.');
        }
        resolvedSpotId = Number(spotRows[0].spot_id);
        deliveryLat = Number(spotRows[0].coord_x);
        deliveryLng = Number(spotRows[0].coord_y);
      } else {
        deliveryLat = NZE_STORE_LOCATION.lat;
        deliveryLng = NZE_STORE_LOCATION.lng;
      }

      let productsSubtotal = 0;
      const requestedQuantities = new Map<number, number>();
      const lineItemsToInsert: Array<{
        product_id: number;
        quantity: number;
        subtotal: number;
        variant?: string | null;
      }> = [];

      for (const reqItem of input.items) {
        if (
          !Number.isInteger(reqItem.product_id) ||
          reqItem.product_id <= 0 ||
          !Number.isInteger(reqItem.quantity) ||
          reqItem.quantity <= 0
        ) {
          throw new Error('Jumlah produk harus lebih dari 0.');
        }
        const requestedQuantity =
          (requestedQuantities.get(reqItem.product_id) ?? 0) + reqItem.quantity;
        requestedQuantities.set(reqItem.product_id, requestedQuantity);
        const [prodRows] = await conn.query<RowDataPacket[]>(
          `SELECT product_id, product_name, price, stock FROM products WHERE product_id = ? FOR UPDATE`,
          [reqItem.product_id]
        );
        if (prodRows.length === 0) {
          throw new Error(`Produk ID ${reqItem.product_id} tidak ditemukan.`);
        }
        const prod = prodRows[0];
        const currentStock = Number(prod.stock);
        if (currentStock < requestedQuantity) {
          throw new Error(`Stok "${prod.product_name}" tersisa ${currentStock} pcs.`);
        }
        const unitPrice = Number(prod.price);
        const subtotal = unitPrice * reqItem.quantity;
        productsSubtotal += subtotal;
        lineItemsToInsert.push({
          product_id: Number(prod.product_id),
          quantity: reqItem.quantity,
          subtotal,
          variant: reqItem.variant ?? null,
        });
      }

      let discountAmount = 0;
      let appliedVoucherCode: string | null = null;
      if (input.voucher_code && input.voucher_code.trim()) {
        const validation = await this.validateVoucher(
          input.voucher_code,
          productsSubtotal,
          deliveryFee
        );
        if (!validation.valid || !validation.voucher) {
          throw new Error(validation.message);
        }
        discountAmount = validation.discount_amount;
        appliedVoucherCode = validation.voucher.code;
      }

      const totalAmount = Math.max(0, productsSubtotal + deliveryFee - discountAmount);

      const deliveryPointWkt = `POINT(${deliveryLat} ${deliveryLng})`;
      const [orderRes] = await conn.query<ResultSetHeader>(
        `INSERT INTO orders (customer_id, zone_id, total_amount, payment_status, fulfillment_status, delivery_type, payment_method, voucher_code, discount_amount, delivery_fee, spot_id, address_detail, delivery_location)
         VALUES (?, ?, ?, 'PENDING', 'MENUNGGU_BAYAR', ?, ?, ?, ?, ?, ?, ?, ST_GeomFromText(?))`,
        [
          input.customer_id,
          resolvedZoneId,
          totalAmount,
          input.delivery_type,
          input.payment_method,
          appliedVoucherCode,
          discountAmount,
          deliveryFee,
          resolvedSpotId,
          orderAddress,
          deliveryPointWkt,
        ]
      );
      const orderId = orderRes.insertId;

      for (const item of lineItemsToInsert) {
        await conn.query(
          `INSERT INTO order_items (order_id, product_id, quantity, subtotal, variant) VALUES (?, ?, ?, ?, ?)`,
          [orderId, item.product_id, item.quantity, item.subtotal, item.variant ?? null]
        );
        await conn.query(`UPDATE products SET stock = stock - ? WHERE product_id = ?`, [
          item.quantity,
          item.product_id,
        ]);
      }

      await conn.commit();

      const orders = await this.fetchOrdersWhere('o.order_id = ?', [orderId]);
      if (orders.length === 0) {
        throw new Error('Gagal memuat pesanan setelah dibuat.');
      }
      return orders[0];
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  private async fetchOrdersWhere(whereClause: string, params: unknown[]): Promise<Order[]> {
    const [orderRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT o.order_id, o.customer_id, o.zone_id, o.order_date, o.total_amount,
              o.payment_status, o.fulfillment_status, o.delivery_type,
              COALESCE(o.payment_method, 'BANK_TRANSFER') AS payment_method,
              o.payment_proof_note, o.voucher_code, COALESCE(o.discount_amount, 0) AS discount_amount,
              o.delivery_fee AS stored_delivery_fee, o.spot_id,
              u.full_name AS customer_name, u.phone_number AS customer_phone,
              COALESCE(o.address_detail, c.address_detail) AS address_detail,
              COALESCE(ST_X(o.delivery_location), ST_X(c.location)) AS delivery_lat,
              COALESCE(ST_Y(o.delivery_location), ST_Y(c.location)) AS delivery_lng,
              mz.zone_name, COALESCE(mz.delivery_fee, 0) AS zone_delivery_fee,
              cs.spot_name
       FROM orders o
       INNER JOIN customers c ON c.customer_id = o.customer_id
       INNER JOIN users u ON u.user_id = c.user_id
       LEFT JOIN market_zones mz ON mz.zone_id = o.zone_id
       LEFT JOIN cod_spots cs ON cs.spot_id = o.spot_id
       ${whereClause ? `WHERE ${whereClause}` : ''}
       ORDER BY o.order_id DESC`,
      params
    );

    if (orderRows.length === 0) return [];
    const orderIds = orderRows.map((o) => Number(o.order_id));

    const [itemRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT oi.item_id, oi.order_id, oi.product_id, oi.quantity, oi.subtotal, oi.variant,
              p.product_name, p.category, p.price AS unit_price, p.image_url
       FROM order_items oi
       INNER JOIN products p ON p.product_id = oi.product_id
       WHERE oi.order_id IN (?)
       ORDER BY oi.item_id ASC`,
      [orderIds]
    );

    const itemsMap = new Map<number, OrderItem[]>();
    for (const row of itemRows) {
      const oId = Number(row.order_id);
      const list = itemsMap.get(oId) ?? [];
      list.push({
        item_id: Number(row.item_id),
        order_id: oId,
        product_id: Number(row.product_id),
        product_name: String(row.product_name),
        category: row.category as ProductCategory,
        image_url: row.image_url ? String(row.image_url) : null,
        unit_price: Number(row.unit_price),
        quantity: Number(row.quantity),
        subtotal: Number(row.subtotal),
        variant: row.variant ? String(row.variant) : null,
      });
      itemsMap.set(oId, list);
    }

    return orderRows.map((o) => {
      const orderId = Number(o.order_id);
      const items = itemsMap.get(orderId) ?? [];
      const lat = o.delivery_lat !== null ? Number(o.delivery_lat) : null;
      const lng = o.delivery_lng !== null ? Number(o.delivery_lng) : null;
      const shipping =
        o.delivery_type === 'ONLINE_DELIVERY' && lat !== null && lng !== null
          ? calculateDistanceShipping(lat, lng)
          : null;
      const itemsSubtotal = items.reduce((s, it) => s + it.subtotal, 0);
      const discountAmount = Number(o.discount_amount ?? 0);
      const totalAmount = Number(o.total_amount);
      const storedFee = Number(o.stored_delivery_fee ?? 0);
      const amountImpliedFee = totalAmount + discountAmount - itemsSubtotal;
      const derivedFee =
        o.delivery_type === 'ONLINE_DELIVERY'
          ? storedFee > 0
            ? storedFee
            : amountImpliedFee >= 0
              ? amountImpliedFee
              : shipping?.fee ?? Number(o.zone_delivery_fee)
          : 0;
      const paymentStatus = o.payment_status as PaymentStatus;

      return {
        order_id: orderId,
        customer_id: Number(o.customer_id),
        customer_name: String(o.customer_name),
        customer_phone: String(o.customer_phone),
        address_detail: String(o.address_detail ?? ''),
        delivery_lat: lat,
        delivery_lng: lng,
        distance_km: shipping ? shipping.distanceKm : null,
        delivery_tier_label: shipping ? shipping.tierLabel : null,
        zone_id: o.zone_id ? Number(o.zone_id) : null,
        zone_name: o.zone_name ? String(o.zone_name) : null,
        delivery_fee: derivedFee,
        voucher_code: o.voucher_code ? String(o.voucher_code) : null,
        discount_amount: discountAmount,
        order_date: String(o.order_date),
        total_amount: totalAmount,
        payment_status: paymentStatus,
        fulfillment_status: deriveFulfillmentStatus(
          paymentStatus,
          o.fulfillment_status as FulfillmentStatus | undefined
        ),
        delivery_type: o.delivery_type as DeliveryType,
        payment_method: (o.payment_method as PaymentMethod) || 'BANK_TRANSFER',
        payment_proof_note: o.payment_proof_note ? String(o.payment_proof_note) : null,
        spot_id: o.spot_id ? Number(o.spot_id) : null,
        spot_name: o.spot_name ? String(o.spot_name) : null,
        items,
      };
    });
  }

  async getOrdersByCustomer(customerId: number): Promise<Order[]> {
    return this.fetchOrdersWhere('o.customer_id = ?', [customerId]);
  }

  async getAllOrders(): Promise<Order[]> {
    return this.fetchOrdersWhere('', []);
  }

  async updateOrderPaymentStatus(
    orderId: number,
    status: PaymentStatus,
    actorCustomerId?: number | null,
    isAdmin = false,
    paymentProofNote?: string | null
  ): Promise<Order | null> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT order_id, customer_id, payment_status, fulfillment_status FROM orders WHERE order_id = ? FOR UPDATE`,
        [orderId]
      );
      if (rows.length === 0) {
        await conn.rollback();
        return null;
      }
      const orderRow = rows[0];
      if (!isAdmin && Number(orderRow.customer_id) !== actorCustomerId) {
        throw new Error('Anda tidak memiliki izin memperbarui pesanan ini.');
      }

      const prevStatus = orderRow.payment_status as PaymentStatus;
      const prevFulfillment = orderRow.fulfillment_status as FulfillmentStatus;
      if (prevStatus === 'CANCELLED' && status !== 'CANCELLED') {
        throw new Error('Pesanan yang sudah dibatalkan tidak dapat diaktifkan kembali.');
      }
      if (prevStatus === 'PAID' && status === 'PENDING') {
        throw new Error('Pesanan yang sudah dibayar tidak dapat dikembalikan ke status menunggu.');
      }
      if (prevFulfillment === 'SELESAI' && status === 'CANCELLED') {
        throw new Error('Pesanan yang sudah selesai tidak dapat dibatalkan.');
      }
      if (prevStatus !== 'CANCELLED' && status === 'CANCELLED') {
        const [items] = await conn.query<RowDataPacket[]>(
          `SELECT product_id, quantity FROM order_items WHERE order_id = ?`,
          [orderId]
        );
        for (const item of items) {
          await conn.query(`UPDATE products SET stock = stock + ? WHERE product_id = ?`, [
            Number(item.quantity),
            Number(item.product_id),
          ]);
        }
      }

      let nextFulfillment = orderRow.fulfillment_status as FulfillmentStatus;
      if (status === 'PAID' && (!nextFulfillment || nextFulfillment === 'MENUNGGU_BAYAR')) {
        nextFulfillment = 'DIPROSES';
      } else if (status === 'CANCELLED') {
        nextFulfillment = 'DIBATALKAN';
      } else if (status === 'PENDING') {
        nextFulfillment = 'MENUNGGU_BAYAR';
      }

      if (paymentProofNote !== undefined) {
        await conn.query(
          `UPDATE orders SET payment_status = ?, fulfillment_status = ?, payment_proof_note = ? WHERE order_id = ?`,
          [status, nextFulfillment, paymentProofNote?.trim() || null, orderId]
        );
      } else {
        await conn.query(
          `UPDATE orders SET payment_status = ?, fulfillment_status = ? WHERE order_id = ?`,
          [status, nextFulfillment, orderId]
        );
      }

      await conn.commit();

      const updated = await this.fetchOrdersWhere('o.order_id = ?', [orderId]);
      return updated[0] ?? null;
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  async updateOrderFulfillmentStatus(
    orderId: number,
    fulfillmentStatus?: FulfillmentStatus,
    paymentStatus?: PaymentStatus
  ): Promise<Order | null> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT payment_status, fulfillment_status FROM orders WHERE order_id = ? FOR UPDATE`,
        [orderId]
      );
      if (rows.length === 0) {
        await conn.rollback();
        return null;
      }

      const previousPayment = rows[0].payment_status as PaymentStatus;
      const previousFulfillment = rows[0].fulfillment_status as FulfillmentStatus;
      let nextPayment =
        paymentStatus ??
        (fulfillmentStatus === 'DIBATALKAN' ? 'CANCELLED' : previousPayment);
      let nextFulfillment = fulfillmentStatus ?? previousFulfillment;

      if (!fulfillmentStatus && paymentStatus) {
        if (paymentStatus === 'CANCELLED') nextFulfillment = 'DIBATALKAN';
        else if (paymentStatus === 'PENDING') nextFulfillment = 'MENUNGGU_BAYAR';
        else if (previousFulfillment === 'MENUNGGU_BAYAR') nextFulfillment = 'DIPROSES';
      }
      if (nextFulfillment === 'DIBATALKAN') {
        if (paymentStatus && paymentStatus !== 'CANCELLED') {
          throw new Error('Status pesanan dibatalkan harus disertai status pembayaran dibatalkan.');
        }
        nextPayment = 'CANCELLED';
      }

      if (previousPayment === 'CANCELLED' && nextPayment !== 'CANCELLED') {
        throw new Error('Pesanan yang sudah dibatalkan tidak dapat diaktifkan kembali.');
      }
      if (previousPayment === 'PAID' && nextPayment === 'PENDING') {
        throw new Error('Pesanan yang sudah dibayar tidak dapat dikembalikan ke status menunggu.');
      }
      if (previousFulfillment === 'SELESAI' && nextFulfillment !== 'SELESAI') {
        throw new Error('Pesanan yang sudah selesai tidak dapat dibuka kembali.');
      }
      if (nextPayment === 'CANCELLED' && nextFulfillment !== 'DIBATALKAN') {
        throw new Error('Pesanan batal harus memiliki status pengiriman dibatalkan.');
      }
      if (nextPayment === 'PENDING' && nextFulfillment !== 'MENUNGGU_BAYAR') {
        throw new Error('Pesanan menunggu pembayaran harus menunggu pembayaran terlebih dahulu.');
      }
      if (nextPayment === 'PAID' && nextFulfillment === 'MENUNGGU_BAYAR') {
        throw new Error('Pesanan yang sudah dibayar harus mulai diproses.');
      }
      if (
        (nextFulfillment === 'DIKIRIM' || nextFulfillment === 'SELESAI') &&
        nextPayment !== 'PAID'
      ) {
        throw new Error('Pesanan harus dibayar sebelum dikirim atau diselesaikan.');
      }

      if (previousPayment !== 'CANCELLED' && nextPayment === 'CANCELLED') {
        const [items] = await conn.query<RowDataPacket[]>(
          `SELECT product_id, quantity FROM order_items WHERE order_id = ?`,
          [orderId]
        );
        for (const item of items) {
          await conn.query(`UPDATE products SET stock = stock + ? WHERE product_id = ?`, [
            Number(item.quantity),
            Number(item.product_id),
          ]);
        }
      }
      await conn.query(
        `UPDATE orders SET payment_status = ?, fulfillment_status = ? WHERE order_id = ?`,
        [nextPayment, nextFulfillment, orderId]
      );
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
    const updated = await this.fetchOrdersWhere('o.order_id = ?', [orderId]);
    return updated[0] ?? null;
  }

  async getAdminAnalytics(): Promise<AdminAnalytics> {
    const [orders, custRows] = await Promise.all([
      this.getAllOrders(),
      this.pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS cnt FROM customers`),
    ]);
    const totalCustomers = Number(custRows[0][0]?.cnt ?? 0);
    return computeAnalytics(orders, totalCustomers);
  }
}

// ---------------------------------------------------------------------------
// Local Persistent Store Fallback (mirrors full Bangka dataset)
// ---------------------------------------------------------------------------

class LocalFallbackRepository implements NzeRepository {
  readonly engine = 'local_fallback' as const;
  private filePath: string;
  private data: StoreSchema;

  constructor(dataDir = path.resolve(process.cwd(), '.data')) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.filePath = path.join(dataDir, 'nze_fashion_store.json');
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as StoreSchema;
        if (parsed.seed_version !== CURRENT_SEED_VERSION) {
          this.data = structuredClone(DEFAULT_SEED_DATA);
          this.persist();
        } else {
          this.data = {
            ...structuredClone(DEFAULT_SEED_DATA),
            ...parsed,
          };
        }
      } catch {
        this.data = structuredClone(DEFAULT_SEED_DATA);
        this.persist();
      }
    } else {
      this.data = structuredClone(DEFAULT_SEED_DATA);
      this.persist();
    }
  }

  private persist(): void {
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
  }

  private toAuthUser(user: StoreSchema['users'][number]): AuthUser {
    const customer = this.data.customers.find((c) => c.user_id === user.user_id) ?? null;
    return {
      user_id: user.user_id,
      full_name: user.full_name,
      phone_number: user.phone_number,
      role: user.role,
      created_at: user.created_at,
      customer_id: customer ? customer.customer_id : null,
      address_detail: customer ? customer.address_detail : null,
      coord_x: customer ? customer.coord_x : null,
      coord_y: customer ? customer.coord_y : null,
    };
  }

  async login(phoneNumber: string, password: string): Promise<AuthUser | null> {
    const user = this.data.users.find((u) => u.phone_number === phoneNumber);
    if (!user) return null;
    if (!verifyPassword(password, user.password)) return null;
    return this.toAuthUser(user);
  }

  async registerCustomer(input: {
    full_name: string;
    phone_number: string;
    password: string;
    address_detail: string;
  }): Promise<AuthUser> {
    const existing = this.data.users.find((u) => u.phone_number === input.phone_number);
    if (existing) {
      throw new Error('Nomor HP sudah terdaftar. Silakan masuk.');
    }
    const nextUserId = this.data.users.reduce((m, u) => Math.max(m, u.user_id), 0) + 1;
    const nextCustId = this.data.customers.reduce((m, c) => Math.max(m, c.customer_id), 0) + 1;

    const newUser: StoreSchema['users'][number] = {
      user_id: nextUserId,
      full_name: input.full_name,
      phone_number: input.phone_number,
      password: hashPassword(input.password),
      role: 'CUSTOMER',
      created_at: new Date().toISOString(),
    };
    const newCustomer: StoreSchema['customers'][number] = {
      customer_id: nextCustId,
      user_id: nextUserId,
      address_detail: input.address_detail || 'Pangkalpinang, Bangka Belitung',
      coord_x: -2.1315,
      coord_y: 106.113,
    };
    this.data.users.push(newUser);
    this.data.customers.push(newCustomer);
    this.persist();
    return this.toAuthUser(newUser);
  }

  async getUserById(userId: number): Promise<AuthUser | null> {
    const user = this.data.users.find((u) => u.user_id === userId);
    return user ? this.toAuthUser(user) : null;
  }

  async updateCustomerProfile(userId: number, input: UpdateProfileInput): Promise<AuthUser | null> {
    const user = this.data.users.find((u) => u.user_id === userId);
    if (!user) return null;
    if (input.full_name && input.full_name.trim()) {
      user.full_name = input.full_name.trim();
    }
    const customer = this.data.customers.find((c) => c.user_id === userId);
    if (customer) {
      if (input.address_detail !== undefined) {
        customer.address_detail = input.address_detail.trim();
      }
      if (
        input.coord_x !== undefined &&
        input.coord_y !== undefined &&
        !Number.isNaN(input.coord_x) &&
        !Number.isNaN(input.coord_y)
      ) {
        customer.coord_x = Number(input.coord_x);
        customer.coord_y = Number(input.coord_y);
      }
    }
    this.persist();
    return this.toAuthUser(user);
  }

  async changePassword(userId: number, currentPassword: string, newPassword: string): Promise<void> {
    const user = this.data.users.find((u) => u.user_id === userId);
    if (!user) throw new Error('Pengguna tidak ditemukan.');
    if (!verifyPassword(currentPassword, user.password)) {
      throw new Error('Kata sandi saat ini tidak sesuai.');
    }
    user.password = hashPassword(newPassword);
    this.persist();
  }

  async getProducts(category?: string, search?: string): Promise<Product[]> {
    return this.data.products.filter((p) => {
      const catOk = !category || category === 'ALL' || category === 'Semua' || p.category === category;
      const searchOk =
        !search || !search.trim() || p.product_name.toLowerCase().includes(search.trim().toLowerCase());
      return catOk && searchOk;
    });
  }

  async createProduct(input: CreateProductInput): Promise<Product> {
    const nextId = this.data.products.reduce((m, p) => Math.max(m, p.product_id), 0) + 1;
    const created: Product = {
      product_id: nextId,
      product_name: input.product_name,
      category: input.category,
      price: Number(input.price),
      stock: Number(input.stock),
      image_url: input.image_url,
    };
    this.data.products.push(created);
    this.persist();
    return created;
  }

  async updateProduct(productId: number, input: UpdateProductInput): Promise<Product | null> {
    const product = this.data.products.find((p) => p.product_id === productId);
    if (!product) return null;
    if (input.product_name !== undefined) product.product_name = input.product_name;
    if (input.category !== undefined) product.category = input.category;
    if (input.price !== undefined) product.price = Number(input.price);
    if (input.stock !== undefined) product.stock = Number(input.stock);
    if (input.image_url !== undefined) product.image_url = input.image_url;
    this.persist();
    return product;
  }

  async deleteProduct(productId: number): Promise<boolean> {
    const before = this.data.products.length;
    this.data.products = this.data.products.filter((p) => p.product_id !== productId);
    const deleted = this.data.products.length < before;
    if (deleted) this.persist();
    return deleted;
  }

  async getProductReviews(productId: number): Promise<ProductReviewItem[]> {
    return this.data.reviews
      .filter((r) => r.product_id === productId)
      .sort((a, b) => b.review_id - a.review_id);
  }

  async createProductReview(
    productId: number,
    userId: number,
    input: { rating: number; comment: string; location?: string }
  ): Promise<ProductReviewItem> {
    const product = this.data.products.find((p) => p.product_id === productId);
    if (!product) throw new Error('Produk tidak ditemukan.');
    const user = this.data.users.find((u) => u.user_id === userId);
    const customer = this.data.customers.find((c) => c.user_id === userId);
    const nextId = this.data.reviews.reduce((m, r) => Math.max(m, r.review_id), 0) + 1;

    const created: ProductReviewItem = {
      review_id: nextId,
      product_id: productId,
      user_id: userId,
      reviewer_name: user?.full_name || 'Pelanggan NZE ID',
      location:
        input.location?.trim() ||
        customer?.address_detail.split(',')[0] ||
        'Bangka Belitung',
      rating: Math.max(1, Math.min(5, Math.round(input.rating))),
      comment: input.comment.trim(),
      created_at: new Date().toISOString(),
    };
    this.data.reviews.push(created);
    this.persist();
    return created;
  }

  async getVouchers(activeOnly = false): Promise<Voucher[]> {
    return activeOnly ? this.data.vouchers.filter((v) => v.active) : this.data.vouchers;
  }

  async validateVoucher(
    code: string,
    subtotal: number,
    deliveryFee: number
  ): Promise<VoucherValidationResult> {
    const normalized = code.trim().toUpperCase();
    const voucher = this.data.vouchers.find((v) => v.code.toUpperCase() === normalized);
    if (!voucher) {
      return { valid: false, discount_amount: 0, message: `Kode promo "${normalized}" tidak ditemukan.` };
    }
    return computeVoucherDiscount(voucher, subtotal, deliveryFee);
  }

  async createVoucher(input: CreateVoucherInput): Promise<Voucher> {
    const code = input.code.trim().toUpperCase();
    if (this.data.vouchers.some((v) => v.code.toUpperCase() === code)) {
      throw new Error(`Kode promo ${code} sudah ada.`);
    }
    const nextId = this.data.vouchers.reduce((m, v) => Math.max(m, v.voucher_id), 0) + 1;
    const created: Voucher = {
      voucher_id: nextId,
      code,
      description: input.description.trim(),
      discount_type: input.discount_type,
      discount_value: Number(input.discount_value),
      min_purchase: Number(input.min_purchase),
      active: input.active ?? true,
    };
    this.data.vouchers.push(created);
    this.persist();
    return created;
  }

  async toggleVoucher(voucherId: number, active: boolean): Promise<Voucher | null> {
    const voucher = this.data.vouchers.find((v) => v.voucher_id === voucherId);
    if (!voucher) return null;
    voucher.active = active;
    this.persist();
    return voucher;
  }

  async getMarketZones(): Promise<MarketZone[]> {
    return this.data.market_zones;
  }

  async updateMarketZone(
    zoneId: number,
    input: { zone_name?: string; delivery_fee?: number }
  ): Promise<MarketZone | null> {
    const zone = this.data.market_zones.find((z) => z.zone_id === zoneId);
    if (!zone) return null;
    if (input.zone_name !== undefined && input.zone_name.trim()) {
      zone.zone_name = input.zone_name.trim();
    }
    if (input.delivery_fee !== undefined && !Number.isNaN(input.delivery_fee)) {
      zone.delivery_fee = Number(input.delivery_fee);
    }
    this.persist();
    return zone;
  }

  async getCodSpots(activeOnly = false): Promise<CodSpot[]> {
    return activeOnly ? this.data.cod_spots.filter((s) => s.status === 'ACTIVE') : this.data.cod_spots;
  }

  async createCodSpot(input: CreateCodSpotInput): Promise<CodSpot> {
    const nextId = this.data.cod_spots.reduce((m, s) => Math.max(m, s.spot_id), 0) + 1;
    const spot: CodSpot = {
      spot_id: nextId,
      spot_name: input.spot_name,
      coord_x: Number(input.coord_x),
      coord_y: Number(input.coord_y),
      status: input.status ?? 'ACTIVE',
    };
    this.data.cod_spots.push(spot);
    this.persist();
    return spot;
  }

  async updateCodSpot(
    spotId: number,
    input: { spot_name?: string; status?: SpotStatus }
  ): Promise<CodSpot | null> {
    const spot = this.data.cod_spots.find((s) => s.spot_id === spotId);
    if (!spot) return null;
    if (input.spot_name !== undefined && input.spot_name.trim()) {
      spot.spot_name = input.spot_name.trim();
    }
    if (input.status !== undefined) {
      spot.status = input.status;
    }
    this.persist();
    return spot;
  }

  async deleteCodSpot(spotId: number): Promise<boolean> {
    const before = this.data.cod_spots.length;
    this.data.cod_spots = this.data.cod_spots.filter((s) => s.spot_id !== spotId);
    const deleted = this.data.cod_spots.length < before;
    if (deleted) this.persist();
    return deleted;
  }

  async createCompetitor(input: CreateCompetitorInput): Promise<Competitor> {
    const nextId = this.data.competitors.reduce((m, c) => Math.max(m, c.competitor_id), 0) + 1;
    const comp = {
      competitor_id: nextId,
      store_name: input.store_name,
      coord_x: Number(input.coord_x),
      coord_y: Number(input.coord_y),
      created_at: new Date().toISOString(),
      zone_id: input.zone_id,
    };
    this.data.competitors.push(comp);
    this.persist();
    return {
      ...comp,
      zone_name: this.data.market_zones.find((z) => z.zone_id === comp.zone_id)?.zone_name ?? null,
    };
  }

  async deleteCompetitor(competitorId: number): Promise<boolean> {
    const before = this.data.competitors.length;
    this.data.competitors = this.data.competitors.filter((c) => c.competitor_id !== competitorId);
    const deleted = this.data.competitors.length < before;
    if (deleted) this.persist();
    return deleted;
  }

  async getSpatialOverview(): Promise<SpatialOverview> {
    return {
      zones: this.data.market_zones,
      cod_spots: this.data.cod_spots,
      competitors: this.data.competitors.map((c) => ({
        ...c,
        zone_name: this.data.market_zones.find((z) => z.zone_id === c.zone_id)?.zone_name ?? null,
      })),
      customers: this.data.customers.map((c) => ({
        customer_id: c.customer_id,
        full_name: this.data.users.find((u) => u.user_id === c.user_id)?.full_name ?? 'Pelanggan',
        address_detail: c.address_detail,
        coord_x: c.coord_x,
        coord_y: c.coord_y,
      })),
      storage_engine: 'local_fallback',
    };
  }

  async createOrder(input: CreateOrderInput): Promise<Order> {
    if (!input.items || input.items.length === 0) {
      throw new Error('Keranjang belanja kosong.');
    }
    const customer = this.data.customers.find((c) => c.customer_id === input.customer_id);
    if (!customer) {
      throw new Error('Profil pelanggan tidak ditemukan.');
    }

    let deliveryFee = 0;
    let resolvedZoneId: number | null = null;
    let resolvedSpotId: number | null = null;
    let distanceKm: number | null = null;
    let deliveryTierLabel: string | null = null;

    const effectiveLat =
      input.delivery_lat !== undefined && input.delivery_lat !== null
        ? Number(input.delivery_lat)
        : customer.coord_x;
    const effectiveLng =
      input.delivery_lng !== undefined && input.delivery_lng !== null
        ? Number(input.delivery_lng)
        : customer.coord_y;

    if (input.delivery_type === 'ONLINE_DELIVERY') {
      const shipping = calculateDistanceShipping(effectiveLat, effectiveLng);
      deliveryFee = shipping.fee;
      distanceKm = shipping.distanceKm;
      deliveryTierLabel = shipping.tierLabel;
      const detectedZone = detectZoneForPoint(effectiveLat, effectiveLng, this.data.market_zones);
      resolvedZoneId = detectedZone?.zone_id ?? input.zone_id ?? null;
    } else if (input.delivery_type === 'COD') {
      const spot = this.data.cod_spots.find((s) => s.spot_id === input.spot_id && s.status === 'ACTIVE');
      if (!spot) throw new Error('Pilih titik COD aktif terlebih dahulu.');
      resolvedSpotId = spot.spot_id;
    }

    let subtotalSum = 0;
    const stagedItems: Array<{
      product: Product;
      quantity: number;
      subtotal: number;
      variant?: string | null;
    }> = [];

    for (const reqItem of input.items) {
      if (reqItem.quantity <= 0) throw new Error('Jumlah produk harus lebih dari 0.');
      const product = this.data.products.find((p) => p.product_id === reqItem.product_id);
      if (!product) throw new Error(`Produk ID ${reqItem.product_id} tidak ditemukan.`);
      if (product.stock < reqItem.quantity) {
        throw new Error(`Stok "${product.product_name}" tersisa ${product.stock} pcs.`);
      }
      const subtotal = product.price * reqItem.quantity;
      subtotalSum += subtotal;
      stagedItems.push({
        product,
        quantity: reqItem.quantity,
        subtotal,
        variant: reqItem.variant ?? null,
      });
    }

    let discountAmount = 0;
    let appliedVoucherCode: string | null = null;
    if (input.voucher_code && input.voucher_code.trim()) {
      const validation = await this.validateVoucher(input.voucher_code, subtotalSum, deliveryFee);
      if (!validation.valid || !validation.voucher) {
        throw new Error(validation.message);
      }
      discountAmount = validation.discount_amount;
      appliedVoucherCode = validation.voucher.code;
    }

    if (input.address_detail && input.address_detail.trim()) {
      customer.address_detail = input.address_detail.trim();
    }

    if (
      input.delivery_lat !== undefined &&
      input.delivery_lat !== null &&
      input.delivery_lng !== undefined &&
      input.delivery_lng !== null
    ) {
      customer.coord_x = Number(input.delivery_lat);
      customer.coord_y = Number(input.delivery_lng);
    }

    const nextOrderId = this.data.orders.reduce((m, o) => Math.max(m, o.order_id), 0) + 1;
    let nextItemId = this.data.order_items.reduce((m, i) => Math.max(m, i.item_id), 0) + 1;

    const spotCoords =
      resolvedSpotId !== null
        ? this.data.cod_spots.find((s) => s.spot_id === resolvedSpotId)
        : undefined;

    const newOrder: StoreSchema['orders'][number] = {
      order_id: nextOrderId,
      customer_id: input.customer_id,
      zone_id: resolvedZoneId,
      order_date: new Date().toISOString(),
      total_amount: Math.max(0, subtotalSum + deliveryFee - discountAmount),
      payment_status: 'PENDING',
      fulfillment_status: 'MENUNGGU_BAYAR',
      delivery_type: input.delivery_type,
      payment_method: input.payment_method,
      payment_proof_note: null,
      voucher_code: appliedVoucherCode,
      discount_amount: discountAmount,
      spot_id: resolvedSpotId,
      delivery_lat: input.delivery_lat ?? spotCoords?.coord_x ?? customer.coord_x,
      delivery_lng: input.delivery_lng ?? spotCoords?.coord_y ?? customer.coord_y,
      distance_km: distanceKm,
      delivery_tier_label: deliveryTierLabel,
      delivery_fee: deliveryFee,
    };
    this.data.orders.push(newOrder);

    for (const staged of stagedItems) {
      staged.product.stock -= staged.quantity;
      this.data.order_items.push({
        item_id: nextItemId++,
        order_id: nextOrderId,
        product_id: staged.product.product_id,
        quantity: staged.quantity,
        subtotal: staged.subtotal,
        variant: staged.variant ?? null,
      });
    }

    this.persist();
    return this.hydrateOrder(newOrder);
  }

  private hydrateOrder(o: StoreSchema['orders'][number]): Order {
    const customer = this.data.customers.find((c) => c.customer_id === o.customer_id);
    const user = customer ? this.data.users.find((u) => u.user_id === customer.user_id) : undefined;
    const zone = o.zone_id ? this.data.market_zones.find((z) => z.zone_id === o.zone_id) : undefined;
    const spot = o.spot_id ? this.data.cod_spots.find((s) => s.spot_id === o.spot_id) : undefined;

    const items: OrderItem[] = this.data.order_items
      .filter((i) => i.order_id === o.order_id)
      .map((i) => {
        const p = this.data.products.find((pr) => pr.product_id === i.product_id);
        return {
          item_id: i.item_id,
          order_id: i.order_id,
          product_id: i.product_id,
          product_name: p?.product_name ?? `Produk #${i.product_id}`,
          category: p?.category ?? 'OTHER',
          image_url: p?.image_url ?? null,
          unit_price: p?.price ?? Math.round(i.subtotal / Math.max(1, i.quantity)),
          quantity: i.quantity,
          subtotal: i.subtotal,
          variant: i.variant ?? null,
        };
      });

    const lat = o.delivery_lat ?? customer?.coord_x ?? null;
    const lng = o.delivery_lng ?? customer?.coord_y ?? null;
    const shipping =
      o.delivery_type === 'ONLINE_DELIVERY' && lat !== null && lng !== null
        ? calculateDistanceShipping(lat, lng)
        : null;

    return {
      order_id: o.order_id,
      customer_id: o.customer_id,
      customer_name: user?.full_name ?? 'Pelanggan',
      customer_phone: user?.phone_number ?? '-',
      address_detail: customer?.address_detail ?? '-',
      delivery_lat: lat,
      delivery_lng: lng,
      distance_km: o.distance_km ?? shipping?.distanceKm ?? null,
      delivery_tier_label: o.delivery_tier_label ?? shipping?.tierLabel ?? null,
      zone_id: o.zone_id,
      zone_name: zone?.zone_name ?? null,
      delivery_fee:
        o.delivery_type === 'ONLINE_DELIVERY'
          ? o.delivery_fee ?? shipping?.fee ?? zone?.delivery_fee ?? 0
          : 0,
      voucher_code: o.voucher_code ?? null,
      discount_amount: o.discount_amount ?? 0,
      order_date: o.order_date,
      total_amount: o.total_amount,
      payment_status: o.payment_status,
      fulfillment_status: deriveFulfillmentStatus(o.payment_status, o.fulfillment_status),
      delivery_type: o.delivery_type,
      payment_method: o.payment_method ?? 'BANK_TRANSFER',
      payment_proof_note: o.payment_proof_note ?? null,
      spot_id: o.spot_id,
      spot_name: spot?.spot_name ?? null,
      items,
    };
  }

  async getOrdersByCustomer(customerId: number): Promise<Order[]> {
    return this.data.orders
      .filter((o) => o.customer_id === customerId)
      .sort((a, b) => b.order_id - a.order_id)
      .map((o) => this.hydrateOrder(o));
  }

  async getAllOrders(): Promise<Order[]> {
    return [...this.data.orders]
      .sort((a, b) => b.order_id - a.order_id)
      .map((o) => this.hydrateOrder(o));
  }

  async updateOrderPaymentStatus(
    orderId: number,
    status: PaymentStatus,
    actorCustomerId?: number | null,
    isAdmin = false,
    paymentProofNote?: string | null
  ): Promise<Order | null> {
    const order = this.data.orders.find((o) => o.order_id === orderId);
    if (!order) return null;
    if (!isAdmin && order.customer_id !== actorCustomerId) {
      throw new Error('Anda tidak memiliki izin memperbarui pesanan ini.');
    }

    if (order.payment_status !== 'CANCELLED' && status === 'CANCELLED') {
      const items = this.data.order_items.filter((i) => i.order_id === orderId);
      for (const item of items) {
        const prod = this.data.products.find((p) => p.product_id === item.product_id);
        if (prod) prod.stock += item.quantity;
      }
    }

    order.payment_status = status;
    if (paymentProofNote !== undefined) {
      order.payment_proof_note = paymentProofNote?.trim() || null;
    }
    if (status === 'PAID' && (!order.fulfillment_status || order.fulfillment_status === 'MENUNGGU_BAYAR')) {
      order.fulfillment_status = 'DIPROSES';
    } else if (status === 'CANCELLED') {
      order.fulfillment_status = 'DIBATALKAN';
    } else if (status === 'PENDING') {
      order.fulfillment_status = 'MENUNGGU_BAYAR';
    }

    this.persist();
    return this.hydrateOrder(order);
  }

  async updateOrderFulfillmentStatus(
    orderId: number,
    fulfillmentStatus?: FulfillmentStatus,
    paymentStatus?: PaymentStatus
  ): Promise<Order | null> {
    const order = this.data.orders.find((o) => o.order_id === orderId);
    if (!order) return null;

    const targetPaymentStatus =
      paymentStatus ?? (fulfillmentStatus === 'DIBATALKAN' ? 'CANCELLED' : undefined);
    if (targetPaymentStatus) {
      await this.updateOrderPaymentStatus(orderId, targetPaymentStatus, null, true);
    }
    if (fulfillmentStatus) {
      order.fulfillment_status = fulfillmentStatus;
      this.persist();
    }
    return this.hydrateOrder(order);
  }

  async getAdminAnalytics(): Promise<AdminAnalytics> {
    const orders = await this.getAllOrders();
    return computeAnalytics(orders, this.data.customers.length);
  }
}

let cachedRepo: NzeRepository | null = null;

export async function getRepository(): Promise<NzeRepository> {
  if (cachedRepo) return cachedRepo;

  const host = process.env.MYSQL_HOST || '127.0.0.1';
  const port = Number(process.env.MYSQL_PORT || '3306');
  const user = process.env.MYSQL_USER || 'root';
  const password = process.env.MYSQL_PASSWORD || '';
  const database = process.env.MYSQL_DATABASE || 'nze_fashion';

  const pool = mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 10,
    connectTimeout: 2500,
  });
  try {
    await pool.query('SELECT 1');
    const mysqlRepo = new MysqlRepository(pool);
    await mysqlRepo.initSchema();
    cachedRepo = mysqlRepo;
    return cachedRepo;
  } catch (error) {
    try {
      await pool.end();
    } catch {
      // Preserve the original connection or schema error.
    }
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `MySQL "${database}" pada ${host}:${port} tidak dapat digunakan. Periksa konfigurasi dan jalankan migration_nze_fashion.sql. Detail: ${detail}`
    );
  }
}
