import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Compass,
  Download,
  Lock,
  MapPin,
  Package,
  Plus,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  formatOrderDate,
  formatRupiah,
  getDeliveryLabel,
  getFulfillmentStatusMeta,
  getPaymentMethodLabel,
  getPaymentStatusMeta,
} from '../lib/format.ts';
import { formatWktPoint } from '../lib/geo.ts';
import { useApp } from '../context/AppContext.tsx';
import { ProductImage } from '../components/ProductImage.tsx';
import { AdminIntelligenceMap } from '../components/AdminIntelligenceMap.tsx';
import type {
  AdminAnalytics,
  AuthUser,
  CodSpot,
  Competitor,
  FulfillmentStatus,
  Order,
  PaymentStatus,
  Product,
  ProductCategory,
  SpatialOverview,
  SpotStatus,
  Voucher,
} from '../types.ts';

type AdminTab = 'analytics' | 'spatial' | 'orders' | 'catalog';

const PRODUCT_CATEGORIES: ProductCategory[] = [
  'HIJAB',
  'BAJU',
  'CELANA',
  'ROK',
  'OUTER',
  'OTHER',
];

const FULFILLMENT_OPTIONS: Array<{ value: FulfillmentStatus; label: string }> = [
  { value: 'MENUNGGU_BAYAR', label: 'Menunggu Pembayaran' },
  { value: 'DIPROSES', label: 'Sedang Dikemas' },
  { value: 'DIKIRIM', label: 'Dalam Pengiriman' },
  { value: 'SELESAI', label: 'Pesanan Selesai' },
  { value: 'DIBATALKAN', label: 'Dibatalkan' },
];

export function AdminPage() {
  const { user, setSession, notify } = useApp();
  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');

  // Private Admin Login Portal state (never prefilled, no demo buttons)
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard state
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [spatial, setSpatial] = useState<SpatialOverview | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);

  // Order filters
  const [orderFilterStatus, setOrderFilterStatus] = useState<'ALL' | PaymentStatus>('ALL');
  const [orderSearch, setOrderSearch] = useState('');

  // Create Product state
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<ProductCategory>('HIJAB');
  const [newPrice, setNewPrice] = useState('');
  const [newStock, setNewStock] = useState('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [creatingProduct, setCreatingProduct] = useState(false);

  // Edit Product state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<ProductCategory>('HIJAB');
  const [editStock, setEditStock] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Create Voucher state
  const [vCode, setVCode] = useState('');
  const [vDesc, setVDesc] = useState('');
  const [vType, setVType] = useState<'PERCENT' | 'FIXED' | 'FREE_SHIPPING'>('PERCENT');
  const [vValue, setVValue] = useState('');
  const [vMinPurchase, setVMinPurchase] = useState('50000');
  const [creatingVoucher, setCreatingVoucher] = useState(false);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [pRes, oRes, sRes, aRes, vRes] = await Promise.all([
        apiRequest<{ products: Product[] }>('/api/products'),
        apiRequest<{ orders: Order[] }>('/api/orders?scope=all'),
        apiRequest<SpatialOverview>('/api/spatial/overview'),
        apiRequest<AdminAnalytics>('/api/admin/analytics'),
        apiRequest<{ vouchers: Voucher[] }>('/api/vouchers'),
      ]);
      setProducts(pRes.products);
      setOrders(oRes.orders);
      setSpatial(sRes);
      setAnalytics(aRes);
      setVouchers(vRes.vouchers);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      loadAdminData();
    } else {
      setLoading(false);
    }
  }, [user?.role]);

  const handleAdminPortalLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          phone_number: adminPhone.trim(),
          password: adminPassword,
        }),
      });
      if (res.user.role !== 'ADMIN') {
        setLoginError('Akun ini bukan akun pengelola/Admin NZE ID.');
        return;
      }
      setSession(res.token, res.user);
      setAdminPhone('');
      setAdminPassword('');
      notify(`Selamat datang di Dashboard Admin, ${res.user.full_name}.`);
    } catch (err) {
      setLoginError((err as Error).message);
    } finally {
      setLoginLoading(false);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const statusOk = orderFilterStatus === 'ALL' || o.payment_status === orderFilterStatus;
      const q = orderSearch.trim().toLowerCase();
      const searchOk =
        !q ||
        String(o.order_id).includes(q) ||
        (o.customer_name || '').toLowerCase().includes(q) ||
        (o.customer_phone || '').toLowerCase().includes(q);
      return statusOk && searchOk;
    });
  }, [orders, orderFilterStatus, orderSearch]);

  // Private Admin Gate (no shortcuts, no demo credentials shown)
  if (!user || user.role !== 'ADMIN') {
    return (
      <main className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white border border-[#E7E5E4] rounded-xl p-8 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-[#FAF8F5] border border-[#E7E5E4] flex items-center justify-center mb-5 text-[#1C1917]">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-editorial text-2xl font-semibold text-[#1C1917]">
            Portal Admin NZE ID
          </h1>
          <p className="text-xs text-[#57534E] mt-1.5 leading-relaxed">
            Halaman ini khusus untuk pemilik dan pengelola butik. Silakan masuk menggunakan kredensial Admin Anda.
          </p>

          {user && user.role !== 'ADMIN' && (
            <div className="mt-4 px-3.5 py-2.5 rounded-lg bg-[#D97706]/10 border border-[#D97706]/30 text-xs text-[#1C1917]">
              Anda saat ini masuk sebagai pelanggan ({user.full_name}). Masuk dengan akun Admin di bawah untuk membuka panel pengelola.
            </div>
          )}

          {loginError && (
            <div className="mt-4 px-3.5 py-2.5 rounded-lg border border-[#E11D48]/30 bg-[#E11D48]/5 text-xs text-[#E11D48]">
              {loginError}
            </div>
          )}

          <form onSubmit={handleAdminPortalLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#1C1917] mb-1">
                Nomor HP Admin
              </label>
              <input
                type="tel"
                required
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm font-mono tabular-nums focus:bg-white focus:outline-none focus:border-[#1C1917]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1C1917] mb-1">Kata Sandi</label>
              <input
                type="password"
                required
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Masukkan kata sandi admin"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#1C1917]"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#1C1917] hover:bg-[#292524] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {loginLoading ? 'Memverifikasi...' : 'Masuk ke Portal Admin'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  const refreshAnalytics = async () => {
    const aRes = await apiRequest<AdminAnalytics>('/api/admin/analytics');
    setAnalytics(aRes);
  };

  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingProduct(true);
    try {
      const res = await apiRequest<{ product: Product }>('/api/products', {
        method: 'POST',
        body: JSON.stringify({
          product_name: newName,
          category: newCategory,
          price: Number(newPrice),
          stock: Number(newStock),
          image_url: newImageUrl.trim() || null,
        }),
      });
      setProducts((prev) => [...prev, res.product]);
      setNewName('');
      setNewPrice('');
      setNewStock('');
      setNewImageUrl('');
      notify(`Produk "${res.product.product_name}" berhasil ditambahkan.`);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setCreatingProduct(false);
    }
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setEditName(p.product_name);
    setEditCategory(p.category);
    setEditStock(String(p.stock));
    setEditPrice(String(p.price));
    setEditImageUrl(p.image_url || '');
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingEdit(true);
    try {
      const res = await apiRequest<{ product: Product }>(
        `/api/products/${editingProduct.product_id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            product_name: editName.trim(),
            category: editCategory,
            stock: Number(editStock),
            price: Number(editPrice),
            image_url: editImageUrl.trim() || null,
          }),
        }
      );
      setProducts((prev) =>
        prev.map((p) => (p.product_id === res.product.product_id ? res.product : p))
      );
      setEditingProduct(null);
      notify(`Produk "${res.product.product_name}" diperbarui.`);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      await apiRequest<{ ok: boolean }>(`/api/products/${product.product_id}`, {
        method: 'DELETE',
      });
      setProducts((prev) => prev.filter((p) => p.product_id !== product.product_id));
      notify(`Produk "${product.product_name}" dihapus dari katalog.`);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleOrderUpdate = async (
    orderId: number,
    payload: { payment_status?: PaymentStatus; fulfillment_status?: FulfillmentStatus }
  ) => {
    try {
      const res = await apiRequest<{ order: Order }>(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setOrders((prev) => prev.map((o) => (o.order_id === orderId ? res.order : o)));
      if (payload.payment_status === 'CANCELLED' || payload.fulfillment_status === 'DIBATALKAN') {
        const pRes = await apiRequest<{ products: Product[] }>('/api/products');
        setProducts(pRes.products);
      }
      await refreshAnalytics();
      notify(`Pesanan #${orderId} diperbarui.`);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleExportOrdersCsv = () => {
    const header = [
      'Order ID',
      'Tanggal',
      'Pelanggan',
      'Telepon',
      'Alamat',
      'Pengiriman',
      'Pembayaran',
      'Status Bayar',
      'Status Proses',
      'Total (IDR)',
    ];
    const rows = filteredOrders.map((o) => [
      o.order_id,
      o.order_date,
      `"${(o.customer_name || '').replace(/"/g, '""')}"`,
      o.customer_phone || '',
      `"${(o.address_detail || '').replace(/"/g, '""')}"`,
      o.delivery_type,
      o.payment_method,
      o.payment_status,
      o.fulfillment_status,
      o.total_amount,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nze-id-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Laporan pesanan CSV berhasil diunduh.');
  };

  const handleToggleCodSpot = async (spot: CodSpot) => {
    const nextStatus: SpotStatus = spot.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await apiRequest<{ spot: CodSpot }>(`/api/spatial/cod-spots/${spot.spot_id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setSpatial((prev) =>
        prev
          ? {
              ...prev,
              cod_spots: prev.cod_spots.map((s) => (s.spot_id === spot.spot_id ? res.spot : s)),
            }
          : prev
      );
      notify(`Titik COD "${spot.spot_name}" diubah menjadi ${nextStatus}.`);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeleteCodSpot = async (spot: CodSpot) => {
    try {
      await apiRequest<{ ok: boolean }>(`/api/spatial/cod-spots/${spot.spot_id}`, {
        method: 'DELETE',
      });
      setSpatial((prev) =>
        prev
          ? { ...prev, cod_spots: prev.cod_spots.filter((s) => s.spot_id !== spot.spot_id) }
          : prev
      );
      notify(`Titik COD "${spot.spot_name}" dihapus.`);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeleteCompetitor = async (comp: Competitor) => {
    try {
      await apiRequest<{ ok: boolean }>(`/api/spatial/competitors/${comp.competitor_id}`, {
        method: 'DELETE',
      });
      setSpatial((prev) =>
        prev
          ? {
              ...prev,
              competitors: prev.competitors.filter((c) => c.competitor_id !== comp.competitor_id),
            }
          : prev
      );
      notify(`Kompetitor "${comp.store_name}" dihapus.`);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleCreateVoucher = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingVoucher(true);
    try {
      const res = await apiRequest<{ voucher: Voucher }>('/api/vouchers', {
        method: 'POST',
        body: JSON.stringify({
          code: vCode,
          description: vDesc,
          discount_type: vType,
          discount_value: Number(vValue || 0),
          min_purchase: Number(vMinPurchase || 0),
        }),
      });
      setVouchers((prev) => [...prev, res.voucher]);
      setVCode('');
      setVDesc('');
      setVValue('');
      notify(`Voucher ${res.voucher.code} berhasil ditambahkan.`);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setCreatingVoucher(false);
    }
  };

  const handleToggleVoucher = async (voucher: Voucher) => {
    try {
      const res = await apiRequest<{ voucher: Voucher }>(`/api/vouchers/${voucher.voucher_id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !voucher.active }),
      });
      setVouchers((prev) =>
        prev.map((v) => (v.voucher_id === voucher.voucher_id ? res.voucher : v))
      );
      notify(`Voucher ${voucher.code} ${res.voucher.active ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleSpotAdded = (spot: CodSpot) => {
    setSpatial((prev) => (prev ? { ...prev, cod_spots: [...prev.cod_spots, spot] } : prev));
  };

  const handleCompetitorAdded = (comp: Competitor) => {
    setSpatial((prev) =>
      prev ? { ...prev, competitors: [...prev.competitors, comp] } : prev
    );
  };

  const totalRevenue =
    analytics?.total_revenue ??
    orders.filter((o) => o.payment_status === 'PAID').reduce((sum, o) => sum + o.total_amount, 0);
  const activeCodSpotsCount =
    spatial?.cod_spots.filter((s) => s.status === 'ACTIVE').length ?? 0;
  const registeredCustomersCount = analytics?.total_customers ?? spatial?.customers.length ?? 0;
  const lowStockProducts = products.filter((p) => p.stock <= 15);
  const maxCategoryRevenue = Math.max(
    1,
    ...(analytics?.category_breakdown.map((c) => c.revenue) ?? [1])
  );

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#78716C]">
            Portal Pengelola · {user.full_name}
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#1C1917] mt-1">
            Dashboard Admin NZE ID
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E7E5E4] rounded-lg overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-[#1C1917] text-white'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Ringkasan &amp; Analitik</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('spatial')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'spatial'
                ? 'bg-[#1C1917] text-white'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Peta &amp; Wilayah</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-[#1C1917] text-white'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Kelola Pesanan</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-[#1C1917] text-white'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Produk &amp; Promo</span>
          </button>
        </div>
      </div>

      {/* 5 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        <div className="bg-white border border-[#E7E5E4] rounded-xl p-5">
          <span className="text-xs text-[#78716C]">Total Pendapatan (PAID)</span>
          <p className="text-xl font-mono tabular-nums font-semibold text-[#059669] mt-1">
            {formatRupiah(totalRevenue)}
          </p>
          <p className="text-xs text-[#78716C] mt-1">
            {orders.filter((o) => o.payment_status === 'PAID').length} pesanan lunas
          </p>
        </div>

        <div className="bg-white border border-[#E7E5E4] rounded-xl p-5">
          <span className="text-xs text-[#78716C]">Total Pesanan</span>
          <p className="text-xl font-mono tabular-nums font-semibold text-[#1C1917] mt-1">
            {orders.length}
          </p>
          <p className="text-xs text-[#D97706] mt-1 tabular-nums">
            {orders.filter((o) => o.payment_status === 'PENDING').length} menunggu bayar
          </p>
        </div>

        <div className="bg-white border border-[#E7E5E4] rounded-xl p-5">
          <span className="text-xs text-[#78716C]">Pelanggan Terdaftar</span>
          <p className="text-xl font-mono tabular-nums font-semibold text-[#1C1917] mt-1">
            {registeredCustomersCount}
          </p>
          <p className="text-xs text-[#78716C] mt-1">Profil pelanggan aktif</p>
        </div>

        <div className="bg-white border border-[#E7E5E4] rounded-xl p-5">
          <span className="text-xs text-[#78716C]">Titik COD Aktif</span>
          <p className="text-xl font-mono tabular-nums font-semibold text-[#1C1917] mt-1">
            {activeCodSpotsCount}
          </p>
          <p className="text-xs text-[#78716C] mt-1">
            {spatial?.zones.length ?? 0} zona · {spatial?.competitors.length ?? 0} kompetitor
          </p>
        </div>

        <div className="bg-white border border-[#E7E5E4] rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#78716C]">Stok Menipis</span>
            {lowStockProducts.length > 0 && (
              <AlertTriangle className="w-4 h-4 text-[#D97706]" />
            )}
          </div>
          <p
            className={`text-xl font-mono tabular-nums font-semibold mt-1 ${
              lowStockProducts.length > 0 ? 'text-[#D97706]' : 'text-[#059669]'
            }`}
          >
            {lowStockProducts.length} SKU
          </p>
          <p className="text-xs text-[#57534E] mt-1 truncate">
            {lowStockProducts.length > 0
              ? lowStockProducts.map((p) => p.product_name).join(', ')
              : 'Semua stok aman'}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-[#E7E5E4] rounded-xl p-12 text-center text-sm text-[#78716C]">
          Memuat data dashboard...
        </div>
      ) : activeTab === 'analytics' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Category Breakdown */}
          <section className="lg:col-span-5 bg-white border border-[#E7E5E4] rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#1C1917]">Penjualan per Kategori</h2>
              <p className="text-xs text-[#78716C] mt-0.5">
                Akumulasi pendapatan dari pesanan aktif dan selesai
              </p>
            </div>
            {analytics && analytics.category_breakdown.length > 0 ? (
              <div className="space-y-4">
                {analytics.category_breakdown.map((cat) => (
                  <div key={cat.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#1C1917]">
                        {cat.category}{' '}
                        <span className="font-normal text-[#78716C]">({cat.units_sold} pcs)</span>
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#C26D53]">
                        {formatRupiah(cat.revenue)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#FAF8F5] border border-[#E7E5E4] overflow-hidden">
                      <div
                        className="h-full bg-[#C26D53] rounded-full"
                        style={{
                          width: `${Math.max(8, Math.round((cat.revenue / maxCategoryRevenue) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#78716C]">Belum ada data penjualan kategori.</p>
            )}
          </section>

          {/* Top Products */}
          <section className="lg:col-span-4 bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7E5E4]">
              <h2 className="text-base font-semibold text-[#1C1917]">Produk Terlaris</h2>
            </div>
            <div className="divide-y divide-[#E7E5E4]">
              {analytics && analytics.top_products.length > 0 ? (
                analytics.top_products.map((tp, idx) => (
                  <div key={tp.product_id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1C1917] truncate">
                        {idx + 1}. {tp.product_name}
                      </p>
                      <p className="text-xs text-[#78716C] tabular-nums">
                        {tp.category} · {tp.units_sold} pcs terjual
                      </p>
                    </div>
                    <span className="text-xs font-mono tabular-nums font-semibold text-[#1C1917] shrink-0">
                      {formatRupiah(tp.revenue)}
                    </span>
                  </div>
                ))
              ) : (
                <p className="p-6 text-xs text-[#78716C]">Belum ada transaksi produk.</p>
              )}
            </div>
          </section>

          {/* Payment Method Breakdown */}
          <section className="lg:col-span-3 bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E7E5E4]">
              <h2 className="text-base font-semibold text-[#1C1917]">Metode Pembayaran</h2>
            </div>
            <div className="divide-y divide-[#E7E5E4]">
              {analytics && analytics.payment_breakdown.length > 0 ? (
                analytics.payment_breakdown.map((pm) => (
                  <div key={pm.payment_method} className="p-5">
                    <p className="text-xs font-semibold text-[#1C1917]">
                      {getPaymentMethodLabel(pm.payment_method)}
                    </p>
                    <div className="flex items-baseline justify-between mt-1.5">
                      <span className="text-xs text-[#78716C] tabular-nums">{pm.count} transaksi</span>
                      <span className="text-sm font-mono tabular-nums font-semibold text-[#059669]">
                        {formatRupiah(pm.total)}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="p-6 text-xs text-[#78716C]">Belum ada data pembayaran.</p>
              )}
            </div>
          </section>
        </div>
      ) : activeTab === 'spatial' ? (
        <div className="space-y-6">
          <section className="bg-white border border-[#E7E5E4] rounded-xl p-6">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-[#1C1917]">
                Peta Persebaran &amp; Analisis Wilayah (Pangkalpinang – Sungailiat)
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                Aktifkan/nonaktifkan layer atau klik peta untuk menambah Titik COD &amp; Kompetitor baru secara langsung.
              </p>
            </div>

            {spatial && (
              <AdminIntelligenceMap
                spatial={spatial}
                onSpotAdded={handleSpotAdded}
                onCompetitorAdded={handleCompetitorAdded}
                notify={notify}
              />
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E7E5E4]">
                <h3 className="text-sm font-semibold text-[#1C1917]">Zona Pengiriman</h3>
              </div>
              <div className="divide-y divide-[#E7E5E4]">
                {spatial?.zones.map((z) => (
                  <div key={z.zone_id} className="p-5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-semibold text-[#1C1917]">
                        #{z.zone_id} {z.zone_name}
                      </span>
                      <span className="text-sm font-mono tabular-nums font-semibold text-[#C26D53]">
                        {formatRupiah(z.delivery_fee)}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[#78716C] mt-2 break-all bg-[#FAF8F5] p-2.5 rounded border border-[#E7E5E4]">
                      {z.boundary_wkt}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <div className="space-y-6">
              <section className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E7E5E4] flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#1C1917] inline-flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#059669]" />
                    Titik COD Resmi
                  </h3>
                </div>
                <div className="divide-y divide-[#E7E5E4]">
                  {spatial?.cod_spots.map((spot) => (
                    <div key={spot.spot_id} className="p-5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#1C1917]">{spot.spot_name}</p>
                        <p className="text-xs font-mono tabular-nums text-[#57534E] mt-1">
                          Lat: {spot.coord_x.toFixed(4)} · Lng: {spot.coord_y.toFixed(4)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleCodSpot(spot)}
                          className={`px-2.5 py-1 rounded-md border text-xs font-semibold cursor-pointer ${
                            spot.status === 'ACTIVE'
                              ? 'text-[#059669] bg-[#059669]/10 border-[#059669]/25'
                              : 'text-[#78716C] bg-[#FAF8F5] border-[#E7E5E4]'
                          }`}
                        >
                          {spot.status}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCodSpot(spot)}
                          aria-label={`Hapus ${spot.spot_name}`}
                          className="p-1.5 rounded-md border border-[#E7E5E4] text-[#78716C] hover:text-[#E11D48] hover:border-[#E11D48]/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E7E5E4]">
                  <h3 className="text-sm font-semibold text-[#1C1917] inline-flex items-center gap-2">
                    <Store className="w-4 h-4 text-[#E11D48]" />
                    Pemetaan Kompetitor
                  </h3>
                </div>
                <div className="divide-y divide-[#E7E5E4]">
                  {spatial?.competitors.map((comp) => (
                    <div
                      key={comp.competitor_id}
                      className="p-5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#1C1917]">{comp.store_name}</p>
                        <p className="text-xs font-mono tabular-nums text-[#57534E] mt-1">
                          Lat: {comp.coord_x.toFixed(4)} · Lng: {comp.coord_y.toFixed(4)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-[#78716C]">
                          {comp.zone_name ? comp.zone_name : 'Luar Zona'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteCompetitor(comp)}
                          aria-label={`Hapus ${comp.store_name}`}
                          className="p-1.5 rounded-md border border-[#E7E5E4] text-[#78716C] hover:text-[#E11D48] hover:border-[#E11D48]/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </div>
      ) : activeTab === 'orders' ? (
        <div className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E7E5E4] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#1C1917]">Kelola Pesanan Pelanggan</h2>
              <p className="text-xs text-[#78716C] tabular-nums">
                Menampilkan {filteredOrders.length} dari {orders.length} pesanan
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Cari Order ID / pelanggan..."
                className="px-3 py-1.5 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-xs focus:bg-white focus:outline-none focus:border-[#C26D53]"
              />
              <select
                value={orderFilterStatus}
                onChange={(e) => setOrderFilterStatus(e.target.value as 'ALL' | PaymentStatus)}
                className="px-3 py-1.5 rounded-lg border border-[#E7E5E4] bg-white text-xs font-medium text-[#1C1917]"
              >
                <option value="ALL">Semua Status</option>
                <option value="PENDING">Menunggu Bayar</option>
                <option value="PAID">Lunas (PAID)</option>
                <option value="CANCELLED">Dibatalkan</option>
              </select>
              <button
                type="button"
                onClick={handleExportOrdersCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E7E5E4] bg-white hover:border-[#1C1917] text-xs font-semibold text-[#1C1917] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor CSV</span>
              </button>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="p-12 text-center text-sm text-[#78716C]">
              Tidak ada pesanan yang cocok dengan filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E5E4] bg-[#FAF8F5] text-xs font-medium text-[#57534E]">
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Pelanggan &amp; Koordinat</th>
                    <th className="py-3 px-4">Pengiriman &amp; Pembayaran</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4">Pembayaran</th>
                    <th className="py-3 px-4">Proses Pengiriman</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E4] text-sm">
                  {filteredOrders.map((o) => {
                    const meta = getPaymentStatusMeta(o.payment_status);
                    const fMeta = getFulfillmentStatusMeta(o.fulfillment_status);
                    return (
                      <tr key={o.order_id} className="hover:bg-[#FAF8F5]/60">
                        <td className="py-3.5 px-4 align-top">
                          <span className="font-mono tabular-nums font-semibold text-[#1C1917]">
                            #{o.order_id}
                          </span>
                          <span className="block text-xs text-[#78716C] mt-0.5 tabular-nums">
                            {formatOrderDate(o.order_date)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <p className="font-medium text-[#1C1917]">{o.customer_name}</p>
                          <p className="text-xs text-[#78716C] font-mono tabular-nums">
                            {o.customer_phone}
                          </p>
                          <p className="text-xs text-[#57534E] mt-0.5 max-w-xs truncate">
                            {o.address_detail}
                          </p>
                          {o.delivery_lat !== null &&
                            o.delivery_lat !== undefined &&
                            o.delivery_lng !== null &&
                            o.delivery_lng !== undefined && (
                              <p className="text-[11px] font-mono text-[#78716C] mt-1">
                                {formatWktPoint(o.delivery_lat, o.delivery_lng)}
                              </p>
                            )}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <p className="font-medium text-[#1C1917]">
                            {getDeliveryLabel(o.delivery_type)}
                          </p>
                          <p className="text-xs text-[#57534E] mt-0.5">
                            {o.delivery_type === 'ONLINE_DELIVERY' &&
                            o.distance_km !== null &&
                            o.distance_km !== undefined
                              ? `${o.distance_km.toFixed(1)} km · ${o.delivery_tier_label || o.zone_name || 'Kurir'}`
                              : o.spot_name || 'Butik NZE ID'}
                          </p>
                          <p className="text-xs text-[#78716C] mt-0.5">
                            {getPaymentMethodLabel(o.payment_method)}
                          </p>
                          {o.payment_proof_note && (
                            <p className="text-[11px] text-[#059669] mt-0.5">
                              Catatan: {o.payment_proof_note}
                            </p>
                          )}
                          {o.voucher_code && (
                            <p className="text-[11px] text-[#C26D53] mt-0.5">
                              Promo: {o.voucher_code}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#1C1917] align-top">
                          {formatRupiah(o.total_amount)}
                        </td>
                        <td className="py-3.5 px-4 align-top space-y-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                          <select
                            value={o.payment_status}
                            onChange={(e) =>
                              handleOrderUpdate(o.order_id, {
                                payment_status: e.target.value as PaymentStatus,
                              })
                            }
                            aria-label={`Ubah status bayar pesanan #${o.order_id}`}
                            className="block w-full px-2 py-1 rounded-md border border-[#E7E5E4] bg-white text-xs font-medium text-[#1C1917]"
                          >
                            <option value="PENDING">PENDING</option>
                            <option value="PAID">PAID</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4 align-top space-y-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${fMeta.className}`}
                          >
                            {fMeta.label}
                          </span>
                          <select
                            value={o.fulfillment_status}
                            onChange={(e) =>
                              handleOrderUpdate(o.order_id, {
                                fulfillment_status: e.target.value as FulfillmentStatus,
                              })
                            }
                            aria-label={`Ubah status proses pesanan #${o.order_id}`}
                            className="block w-full px-2 py-1 rounded-md border border-[#E7E5E4] bg-white text-xs font-medium text-[#1C1917]"
                          >
                            {FULFILLMENT_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleCreateProduct}
              className="lg:col-span-4 bg-white border border-[#E7E5E4] rounded-xl p-6 space-y-4"
            >
              <h2 className="text-base font-semibold text-[#1C1917]">Tambah Produk Baru</h2>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  Nama Produk
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Gamis Linen Premium"
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    Kategori
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    Stok Awal
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    placeholder="25"
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm font-mono tabular-nums focus:bg-white focus:outline-none focus:border-[#C26D53]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  Harga (IDR)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="95000"
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm font-mono tabular-nums focus:bg-white focus:outline-none focus:border-[#C26D53]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  URL Gambar (opsional)
                </label>
                <input
                  type="text"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="https://... atau kosongkan"
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
                />
              </div>

              <button
                type="submit"
                disabled={creatingProduct}
                className="w-full py-2.5 px-4 rounded-lg bg-[#C26D53] hover:bg-[#A85840] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{creatingProduct ? 'Menyimpan...' : 'Simpan Produk'}</span>
              </button>
            </form>

            <div className="lg:col-span-8 bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E7E5E4] flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#1C1917]">Inventaris Produk &amp; Stok</h2>
                <span className="text-xs text-[#78716C] tabular-nums">
                  {products.length} item terdaftar
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E7E5E4] bg-[#FAF8F5] text-xs font-medium text-[#57534E]">
                      <th className="py-3 px-4">Produk</th>
                      <th className="py-3 px-4">Kategori</th>
                      <th className="py-3 px-4 text-right">Harga</th>
                      <th className="py-3 px-4 text-right">Stok</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E5E4] text-sm">
                    {products.map((p) => (
                      <tr key={p.product_id} className="hover:bg-[#FAF8F5]/60">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-12 rounded overflow-hidden bg-[#FAF8F5] border border-[#E7E5E4] shrink-0">
                              <ProductImage
                                src={p.image_url}
                                alt={p.product_name}
                                category={p.category}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="font-medium text-[#1C1917]">{p.product_name}</p>
                              <p className="text-xs text-[#78716C] font-mono">ID #{p.product_id}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#57534E] font-medium">
                          {p.category}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#1C1917]">
                          {formatRupiah(p.price)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                            p.stock <= 0
                              ? 'text-[#E11D48]'
                              : p.stock <= 15
                              ? 'text-[#D97706]'
                              : 'text-[#059669]'
                          }`}
                        >
                          {p.stock}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditProduct(p)}
                              className="px-3 py-1.5 rounded-md border border-[#E7E5E4] hover:border-[#1C1917] text-xs font-medium text-[#1C1917] transition-colors cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p)}
                              aria-label={`Hapus ${p.product_name}`}
                              className="p-1.5 rounded-md border border-[#E7E5E4] text-[#78716C] hover:text-[#E11D48] hover:border-[#E11D48]/40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Vouchers & Promo Management */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleCreateVoucher}
              className="lg:col-span-4 bg-white border border-[#E7E5E4] rounded-xl p-6 space-y-4"
            >
              <h2 className="text-base font-semibold text-[#1C1917] inline-flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#C26D53]" />
                <span>Buat Kode Promo Baru</span>
              </h2>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Kode Promo</label>
                <input
                  type="text"
                  required
                  value={vCode}
                  onChange={(e) => setVCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: LEBARAN20"
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm font-mono uppercase focus:bg-white focus:outline-none focus:border-[#C26D53]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Deskripsi</label>
                <input
                  type="text"
                  required
                  value={vDesc}
                  onChange={(e) => setVDesc(e.target.value)}
                  placeholder="Diskon 20% koleksi hijab"
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm focus:bg-white focus:outline-none focus:border-[#C26D53]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Tipe</label>
                  <select
                    value={vType}
                    onChange={(e) =>
                      setVType(e.target.value as 'PERCENT' | 'FIXED' | 'FREE_SHIPPING')
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-xs focus:bg-white"
                  >
                    <option value="PERCENT">Persentase (%)</option>
                    <option value="FIXED">Nominal (Rp)</option>
                    <option value="FREE_SHIPPING">Gratis Ongkir</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    Nilai Diskon
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={vValue}
                    onChange={(e) => setVValue(e.target.value)}
                    placeholder={vType === 'PERCENT' ? '15' : '20000'}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  Minimal Belanja (IDR)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={vMinPurchase}
                  onChange={(e) => setVMinPurchase(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm font-mono tabular-nums"
                />
              </div>

              <button
                type="submit"
                disabled={creatingVoucher}
                className="w-full py-2.5 px-4 rounded-lg bg-[#1C1917] hover:bg-[#292524] text-white text-sm font-semibold cursor-pointer"
              >
                {creatingVoucher ? 'Menyimpan...' : 'Aktifkan Kode Promo'}
              </button>
            </form>

            <div className="lg:col-span-8 bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E7E5E4] flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#1C1917]">Daftar Voucher Promo</h2>
                <span className="text-xs text-[#78716C] tabular-nums">{vouchers.length} promo</span>
              </div>
              <div className="divide-y divide-[#E7E5E4]">
                {vouchers.map((v) => (
                  <div key={v.voucher_id} className="p-5 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-sm font-semibold text-[#1C1917]">{v.code}</p>
                      <p className="text-xs text-[#57534E] mt-0.5">{v.description}</p>
                      <p className="text-[11px] text-[#78716C] mt-1 tabular-nums">
                        Min. belanja {formatRupiah(v.min_purchase)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleVoucher(v)}
                      className={`px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                        v.active
                          ? 'text-[#059669] bg-[#059669]/10 border-[#059669]/25'
                          : 'text-[#78716C] bg-[#FAF8F5] border-[#E7E5E4]'
                      }`}
                    >
                      {v.active ? 'ACTIVE' : 'INACTIVE'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/40 backdrop-blur-[2px]">
          <div className="bg-white border border-[#E7E5E4] rounded-xl max-w-md w-full p-6 shadow-xl">
            <h3 className="font-editorial text-xl font-semibold text-[#1C1917]">
              Edit Produk #{editingProduct.product_id}
            </h3>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">
                  Nama Produk
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">Kategori</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as ProductCategory)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">
                    Harga (IDR)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] mb-1">Stok</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editStock}
                    onChange={(e) => setEditStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E] mb-1">URL Gambar</label>
                <input
                  type="text"
                  value={editImageUrl}
                  onChange={(e) => setEditImageUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 rounded-lg border border-[#E7E5E4] text-sm font-medium text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-lg bg-[#C26D53] hover:bg-[#A85840] text-white text-sm font-semibold cursor-pointer"
                >
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
