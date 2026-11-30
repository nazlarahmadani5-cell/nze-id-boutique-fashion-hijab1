import { Router } from 'express';
import { getRepository } from './db.ts';
import {
  requireAdmin,
  requireAuth,
  signToken,
  type AuthenticatedRequest,
} from './auth.ts';
import type {
  DeliveryType,
  FulfillmentStatus,
  PaymentMethod,
  PaymentStatus,
  ProductCategory,
  SpotStatus,
} from '../../shared/types.ts';

const VALID_CATEGORIES: ProductCategory[] = ['HIJAB', 'BAJU', 'CELANA', 'ROK', 'OUTER', 'OTHER'];
const VALID_DELIVERY_TYPES: DeliveryType[] = ['ONLINE_DELIVERY', 'COD', 'PICKUP_STORE'];
const VALID_PAYMENT_METHODS: PaymentMethod[] = ['BANK_TRANSFER', 'QRIS', 'COD_CASH'];
const VALID_PAYMENT_STATUSES: PaymentStatus[] = ['PENDING', 'PAID', 'CANCELLED'];
const VALID_FULFILLMENT_STATUSES: FulfillmentStatus[] = [
  'MENUNGGU_BAYAR',
  'DIPROSES',
  'DIKIRIM',
  'SELESAI',
  'DIBATALKAN',
];

export const apiRouter = Router();

apiRouter.get('/health', async (_req, res) => {
  const repo = await getRepository();
  res.json({ ok: true, engine: repo.engine });
});

// ---------------------------------------------------------------------------
// Auth & Account Profile Routes
// ---------------------------------------------------------------------------

apiRouter.post('/auth/login', async (req, res) => {
  try {
    const { phone_number, password } = req.body as { phone_number?: string; password?: string };
    if (!phone_number?.trim() || !password) {
      res.status(400).json({ error: 'Nomor HP dan kata sandi wajib diisi.' });
      return;
    }
    const repo = await getRepository();
    const user = await repo.login(phone_number.trim(), password);
    if (!user) {
      res.status(401).json({ error: 'Nomor HP atau kata sandi tidak sesuai.' });
      return;
    }
    const token = signToken({
      user_id: user.user_id,
      role: user.role,
      customer_id: user.customer_id,
    });
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memproses login.' });
  }
});

apiRouter.post('/auth/register', async (req, res) => {
  try {
    const { full_name, phone_number, password, address_detail } = req.body as {
      full_name?: string;
      phone_number?: string;
      password?: string;
      address_detail?: string;
    };
    if (!full_name?.trim() || !phone_number?.trim() || !password) {
      res.status(400).json({ error: 'Nama lengkap, nomor HP, dan kata sandi wajib diisi.' });
      return;
    }
    if (password.length < 4) {
      res.status(400).json({ error: 'Kata sandi minimal 4 karakter.' });
      return;
    }
    const repo = await getRepository();
    const user = await repo.registerCustomer({
      full_name: full_name.trim(),
      phone_number: phone_number.trim(),
      password,
      address_detail: address_detail?.trim() || 'Pangkalpinang, Bangka Belitung',
    });
    const token = signToken({
      user_id: user.user_id,
      role: user.role,
      customer_id: user.customer_id,
    });
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Pendaftaran gagal.' });
  }
});

apiRouter.get('/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const repo = await getRepository();
    const user = await repo.getUserById(req.auth!.user_id);
    if (!user) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat profil.' });
  }
});

apiRouter.post('/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { current_password, new_password } = req.body as {
      current_password?: string;
      new_password?: string;
    };
    if (!current_password || !new_password || new_password.length < 4) {
      res.status(400).json({ error: 'Kata sandi lama dan kata sandi baru (min. 4 karakter) wajib diisi.' });
      return;
    }
    const repo = await getRepository();
    await repo.changePassword(req.auth!.user_id, current_password, new_password);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal mengganti kata sandi.' });
  }
});

apiRouter.get('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const repo = await getRepository();
    const user = await repo.getUserById(req.auth!.user_id);
    if (!user) {
      res.status(404).json({ error: 'Profil tidak ditemukan.' });
      return;
    }
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat profil.' });
  }
});

apiRouter.patch('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { full_name, address_detail, coord_x, coord_y } = req.body as {
      full_name?: string;
      address_detail?: string;
      coord_x?: number;
      coord_y?: number;
    };
    const repo = await getRepository();
    const user = await repo.updateCustomerProfile(req.auth!.user_id, {
      full_name,
      address_detail,
      coord_x: coord_x !== undefined ? Number(coord_x) : undefined,
      coord_y: coord_y !== undefined ? Number(coord_y) : undefined,
    });
    if (!user) {
      res.status(404).json({ error: 'Profil tidak ditemukan.' });
      return;
    }
    res.json({ user });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal memperbarui profil.' });
  }
});

// ---------------------------------------------------------------------------
// Products & Reviews Routes
// ---------------------------------------------------------------------------

apiRouter.get('/products', async (req, res) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const repo = await getRepository();
    const products = await repo.getProducts(category, search);
    res.json({ products });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat katalog produk.' });
  }
});

apiRouter.post('/products', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { product_name, category, price, stock, image_url } = req.body as {
      product_name?: string;
      category?: ProductCategory;
      price?: number;
      stock?: number;
      image_url?: string | null;
    };
    if (!product_name?.trim() || !category || !VALID_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Nama produk dan kategori valid wajib diisi.' });
      return;
    }
    const numericPrice = Number(price);
    const numericStock = Number(stock ?? 0);
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      res.status(400).json({ error: 'Harga produk harus lebih dari Rp 0.' });
      return;
    }
    if (Number.isNaN(numericStock) || numericStock < 0) {
      res.status(400).json({ error: 'Stok produk tidak boleh negatif.' });
      return;
    }
    const repo = await getRepository();
    const product = await repo.createProduct({
      product_name: product_name.trim(),
      category,
      price: numericPrice,
      stock: numericStock,
      image_url: image_url?.trim() || null,
    });
    res.status(201).json({ product });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal menambah produk.' });
  }
});

apiRouter.patch('/products/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const productId = Number(req.params.id);
    if (Number.isNaN(productId)) {
      res.status(400).json({ error: 'ID produk tidak valid.' });
      return;
    }
    const { product_name, category, price, stock, image_url } = req.body as {
      product_name?: string;
      category?: ProductCategory;
      price?: number;
      stock?: number;
      image_url?: string | null;
    };
    if (category && !VALID_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Kategori produk tidak valid.' });
      return;
    }
    const repo = await getRepository();
    const updated = await repo.updateProduct(productId, {
      product_name: product_name?.trim(),
      category,
      price: price !== undefined ? Number(price) : undefined,
      stock: stock !== undefined ? Number(stock) : undefined,
      image_url: image_url !== undefined ? (image_url ? image_url.trim() : null) : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }
    res.json({ product: updated });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memperbarui produk.' });
  }
});

apiRouter.delete('/products/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const productId = Number(req.params.id);
    if (Number.isNaN(productId)) {
      res.status(400).json({ error: 'ID produk tidak valid.' });
      return;
    }
    const repo = await getRepository();
    const deleted = await repo.deleteProduct(productId);
    if (!deleted) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal menghapus produk.' });
  }
});

apiRouter.get('/products/:id/reviews', async (req, res) => {
  try {
    const productId = Number(req.params.id);
    if (Number.isNaN(productId)) {
      res.status(400).json({ error: 'ID produk tidak valid.' });
      return;
    }
    const repo = await getRepository();
    const reviews = await repo.getProductReviews(productId);
    res.json({ reviews });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat ulasan produk.' });
  }
});

apiRouter.post('/products/:id/reviews', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const productId = Number(req.params.id);
    const { rating, comment, location } = req.body as {
      rating?: number;
      comment?: string;
      location?: string;
    };
    if (Number.isNaN(productId) || !comment?.trim()) {
      res.status(400).json({ error: 'Ulasan produk tidak boleh kosong.' });
      return;
    }
    const repo = await getRepository();
    const review = await repo.createProductReview(productId, req.auth!.user_id, {
      rating: Number(rating ?? 5),
      comment: comment.trim(),
      location,
    });
    res.status(201).json({ review });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal mengirim ulasan.' });
  }
});

// ---------------------------------------------------------------------------
// Vouchers & Promo Routes
// ---------------------------------------------------------------------------

apiRouter.post('/vouchers/validate', async (req, res) => {
  try {
    const { code, subtotal, delivery_fee } = req.body as {
      code?: string;
      subtotal?: number;
      delivery_fee?: number;
    };
    if (!code?.trim()) {
      res.status(400).json({ error: 'Masukkan kode promo terlebih dahulu.' });
      return;
    }
    const repo = await getRepository();
    const result = await repo.validateVoucher(
      code,
      Number(subtotal ?? 0),
      Number(delivery_fee ?? 0)
    );
    if (!result.valid) {
      res.status(400).json({ error: result.message, ...result });
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal memvalidasi promo.' });
  }
});

apiRouter.get('/vouchers', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const repo = await getRepository();
    const vouchers = await repo.getVouchers(false);
    res.json({ vouchers });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat daftar promo.' });
  }
});

apiRouter.post('/vouchers', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { code, description, discount_type, discount_value, min_purchase } = req.body as {
      code?: string;
      description?: string;
      discount_type?: 'PERCENT' | 'FIXED' | 'FREE_SHIPPING';
      discount_value?: number;
      min_purchase?: number;
    };
    if (!code?.trim() || !description?.trim() || !discount_type) {
      res.status(400).json({ error: 'Kode promo, deskripsi, dan tipe diskon wajib diisi.' });
      return;
    }
    const repo = await getRepository();
    const voucher = await repo.createVoucher({
      code,
      description,
      discount_type,
      discount_value: Number(discount_value ?? 0),
      min_purchase: Number(min_purchase ?? 0),
    });
    res.status(201).json({ voucher });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal membuat kode promo.' });
  }
});

apiRouter.patch('/vouchers/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const voucherId = Number(req.params.id);
    const { active } = req.body as { active?: boolean };
    if (Number.isNaN(voucherId) || typeof active !== 'boolean') {
      res.status(400).json({ error: 'Data pembaruan promo tidak valid.' });
      return;
    }
    const repo = await getRepository();
    const voucher = await repo.toggleVoucher(voucherId, active);
    if (!voucher) {
      res.status(404).json({ error: 'Kode promo tidak ditemukan.' });
      return;
    }
    res.json({ voucher });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal mengubah status promo.' });
  }
});

// ---------------------------------------------------------------------------
// Spatial & Delivery Options Routes
// ---------------------------------------------------------------------------

apiRouter.get('/spatial/zones', async (_req, res) => {
  try {
    const repo = await getRepository();
    const zones = await repo.getMarketZones();
    res.json({ zones });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat zona pengiriman.' });
  }
});

apiRouter.patch('/spatial/zones/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const zoneId = Number(req.params.id);
    const { zone_name, delivery_fee } = req.body as { zone_name?: string; delivery_fee?: number };
    if (Number.isNaN(zoneId)) {
      res.status(400).json({ error: 'ID zona tidak valid.' });
      return;
    }
    const repo = await getRepository();
    const zone = await repo.updateMarketZone(zoneId, {
      zone_name,
      delivery_fee: delivery_fee !== undefined ? Number(delivery_fee) : undefined,
    });
    if (!zone) {
      res.status(404).json({ error: 'Zona tidak ditemukan.' });
      return;
    }
    res.json({ zone });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal memperbarui zona.' });
  }
});

apiRouter.get('/spatial/cod-spots', async (req, res) => {
  try {
    const activeOnly = req.query.activeOnly === 'true';
    const repo = await getRepository();
    const cod_spots = await repo.getCodSpots(activeOnly);
    res.json({ cod_spots });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat titik COD.' });
  }
});

apiRouter.post('/spatial/cod-spots', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { spot_name, coord_x, coord_y, status } = req.body as {
      spot_name?: string;
      coord_x?: number;
      coord_y?: number;
      status?: SpotStatus;
    };
    if (!spot_name?.trim() || coord_x === undefined || coord_y === undefined) {
      res.status(400).json({ error: 'Nama titik COD dan koordinat wajib diisi.' });
      return;
    }
    const repo = await getRepository();
    const spot = await repo.createCodSpot({
      spot_name: spot_name.trim(),
      coord_x: Number(coord_x),
      coord_y: Number(coord_y),
      status: status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    });
    res.status(201).json({ spot });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal menambah titik COD.' });
  }
});

apiRouter.patch('/spatial/cod-spots/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const spotId = Number(req.params.id);
    const { spot_name, status } = req.body as { spot_name?: string; status?: SpotStatus };
    if (Number.isNaN(spotId)) {
      res.status(400).json({ error: 'ID titik COD tidak valid.' });
      return;
    }
    const repo = await getRepository();
    const spot = await repo.updateCodSpot(spotId, { spot_name, status });
    if (!spot) {
      res.status(404).json({ error: 'Titik COD tidak ditemukan.' });
      return;
    }
    res.json({ spot });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal memperbarui titik COD.' });
  }
});

apiRouter.delete('/spatial/cod-spots/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const spotId = Number(req.params.id);
    if (Number.isNaN(spotId)) {
      res.status(400).json({ error: 'ID titik COD tidak valid.' });
      return;
    }
    const repo = await getRepository();
    const deleted = await repo.deleteCodSpot(spotId);
    if (!deleted) {
      res.status(404).json({ error: 'Titik COD tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal menghapus titik COD.' });
  }
});

apiRouter.post('/spatial/competitors', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { store_name, coord_x, coord_y, zone_id } = req.body as {
      store_name?: string;
      coord_x?: number;
      coord_y?: number;
      zone_id?: number | null;
    };
    if (!store_name?.trim() || coord_x === undefined || coord_y === undefined) {
      res.status(400).json({ error: 'Nama toko kompetitor dan koordinat wajib diisi.' });
      return;
    }
    const repo = await getRepository();
    const competitor = await repo.createCompetitor({
      store_name: store_name.trim(),
      coord_x: Number(coord_x),
      coord_y: Number(coord_y),
      zone_id: zone_id ? Number(zone_id) : null,
    });
    res.status(201).json({ competitor });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal menambah kompetitor.' });
  }
});

apiRouter.delete('/spatial/competitors/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const competitorId = Number(req.params.id);
    if (Number.isNaN(competitorId)) {
      res.status(400).json({ error: 'ID kompetitor tidak valid.' });
      return;
    }
    const repo = await getRepository();
    const deleted = await repo.deleteCompetitor(competitorId);
    if (!deleted) {
      res.status(404).json({ error: 'Kompetitor tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal menghapus kompetitor.' });
  }
});

apiRouter.get('/spatial/overview', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const repo = await getRepository();
    const overview = await repo.getSpatialOverview();
    res.json(overview);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat data spasial.' });
  }
});

// ---------------------------------------------------------------------------
// Orders & Analytics Routes
// ---------------------------------------------------------------------------

apiRouter.post('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const customerId = req.auth?.customer_id;
    if (!customerId) {
      res.status(400).json({
        error: 'Gunakan akun pelanggan untuk melakukan pemesanan.',
      });
      return;
    }
    const {
      address_detail,
      delivery_type,
      payment_method,
      zone_id,
      spot_id,
      delivery_lat,
      delivery_lng,
      voucher_code,
      items,
    } = req.body as {
      address_detail?: string;
      delivery_type?: DeliveryType;
      payment_method?: PaymentMethod;
      zone_id?: number | null;
      spot_id?: number | null;
      delivery_lat?: number | null;
      delivery_lng?: number | null;
      voucher_code?: string | null;
      items?: Array<{ product_id: number; quantity: number; variant?: string | null }>;
    };

    if (!delivery_type || !VALID_DELIVERY_TYPES.includes(delivery_type)) {
      res.status(400).json({ error: 'Metode pengiriman tidak valid.' });
      return;
    }

    const resolvedPaymentMethod: PaymentMethod =
      payment_method && VALID_PAYMENT_METHODS.includes(payment_method)
        ? payment_method
        : 'BANK_TRANSFER';

    const repo = await getRepository();
    const order = await repo.createOrder({
      customer_id: customerId,
      address_detail: address_detail?.trim() || '',
      delivery_type,
      payment_method: resolvedPaymentMethod,
      zone_id: zone_id ? Number(zone_id) : null,
      spot_id: spot_id ? Number(spot_id) : null,
      delivery_lat: delivery_lat !== undefined && delivery_lat !== null ? Number(delivery_lat) : null,
      delivery_lng: delivery_lng !== undefined && delivery_lng !== null ? Number(delivery_lng) : null,
      voucher_code: voucher_code?.trim() || null,
      items: Array.isArray(items) ? items : [],
    });

    const refreshedUser = await repo.getUserById(req.auth!.user_id);
    res.status(201).json({ order, user: refreshedUser });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal membuat pesanan.' });
  }
});

apiRouter.get('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const repo = await getRepository();
    const scope = req.query.scope;
    if (scope === 'all') {
      if (req.auth?.role !== 'ADMIN') {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }
      const orders = await repo.getAllOrders();
      res.json({ orders });
      return;
    }

    if (!req.auth?.customer_id) {
      res.json({ orders: [] });
      return;
    }
    const orders = await repo.getOrdersByCustomer(req.auth.customer_id);
    res.json({ orders });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat riwayat pesanan.' });
  }
});

apiRouter.patch('/orders/:id/pay', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const orderId = Number(req.params.id);
    if (Number.isNaN(orderId)) {
      res.status(400).json({ error: 'ID pesanan tidak valid.' });
      return;
    }
    const { payment_proof_note } = (req.body ?? {}) as { payment_proof_note?: string };
    const repo = await getRepository();
    const order = await repo.updateOrderPaymentStatus(
      orderId,
      'PAID',
      req.auth?.customer_id,
      req.auth?.role === 'ADMIN',
      payment_proof_note
    );
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    res.json({ order });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal mengonfirmasi pembayaran.' });
  }
});

apiRouter.patch('/orders/:id/status', requireAuth, requireAdmin, async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { payment_status, fulfillment_status } = req.body as {
      payment_status?: PaymentStatus;
      fulfillment_status?: FulfillmentStatus;
    };
    if (Number.isNaN(orderId)) {
      res.status(400).json({ error: 'ID pesanan tidak valid.' });
      return;
    }
    if (payment_status && !VALID_PAYMENT_STATUSES.includes(payment_status)) {
      res.status(400).json({ error: 'Status pembayaran tidak valid.' });
      return;
    }
    if (fulfillment_status && !VALID_FULFILLMENT_STATUSES.includes(fulfillment_status)) {
      res.status(400).json({ error: 'Status pengiriman tidak valid.' });
      return;
    }
    if (!payment_status && !fulfillment_status) {
      res.status(400).json({ error: 'Pilih status yang ingin diperbarui.' });
      return;
    }
    const repo = await getRepository();
    const order = await repo.updateOrderFulfillmentStatus(
      orderId,
      fulfillment_status,
      payment_status
    );
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    res.json({ order });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message || 'Gagal mengubah status pesanan.' });
  }
});

apiRouter.get('/admin/analytics', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const repo = await getRepository();
    const analytics = await repo.getAdminAnalytics();
    res.json(analytics);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Gagal memuat analitik toko.' });
  }
});
