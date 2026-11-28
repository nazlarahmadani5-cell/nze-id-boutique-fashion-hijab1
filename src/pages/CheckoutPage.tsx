import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Copy,
  CreditCard,
  MapPin,
  Navigation,
  QrCode,
  Store,
  Tag,
  Truck,
  X,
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
import {
  NZE_STORE_LOCATION,
  calculateDistanceShipping,
  detectZoneForPoint,
  formatWktPoint,
} from '../lib/geo.ts';
import { useApp } from '../context/AppContext.tsx';
import { ProductImage } from '../components/ProductImage.tsx';
import { CheckoutLeafletMap } from '../components/CheckoutLeafletMap.tsx';
import type {
  AuthUser,
  CodSpot,
  DeliveryType,
  MarketZone,
  Order,
  PaymentMethod,
  Voucher,
} from '../types.ts';

function buildVirtualAccount(bank: 'BCA' | 'BRI', phone: string, orderId?: number): string {
  const digits = phone.replace(/\D/g, '').slice(-10).padStart(10, '0');
  const prefix = bank === 'BCA' ? '8820' : '1120';
  const suffix = orderId ? String(orderId).padStart(2, '0') : '01';
  return `${prefix} ${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8)}${suffix}`;
}

export function CheckoutPage() {
  const {
    user,
    cart,
    cartSubtotal,
    clearCart,
    updateUser,
    openAuthModal,
    notify,
  } = useApp();
  const navigate = useNavigate();

  const [addressDetail, setAddressDetail] = useState(user?.address_detail || '');
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('ONLINE_DELIVERY');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [selectedBank, setSelectedBank] = useState<'BCA' | 'BRI'>('BCA');
  const [zones, setZones] = useState<MarketZone[]>([]);
  const [codSpots, setCodSpots] = useState<CodSpot[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<number | ''>('');
  const [selectedSpotId, setSelectedSpotId] = useState<number | ''>('');
  const [pinLat, setPinLat] = useState<number>(user?.coord_x ?? -2.071);
  const [pinLng, setPinLng] = useState<number>(user?.coord_y ?? 106.088);

  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<{
    voucher: Voucher;
    discount_amount: number;
  } | null>(null);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [validatingVoucher, setValidatingVoucher] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [paymentProofNote, setPaymentProofNote] = useState('');
  const [confirmingPay, setConfirmingPay] = useState(false);

  useEffect(() => {
    if (user?.address_detail) {
      setAddressDetail(user.address_detail);
    }
    if (user?.coord_x && user?.coord_y) {
      setPinLat(user.coord_x);
      setPinLng(user.coord_y);
    }
  }, [user?.address_detail, user?.coord_x, user?.coord_y]);

  useEffect(() => {
    Promise.all([
      apiRequest<{ zones: MarketZone[] }>('/api/spatial/zones'),
      apiRequest<{ cod_spots: CodSpot[] }>('/api/spatial/cod-spots?activeOnly=true'),
    ])
      .then(([zRes, sRes]) => {
        setZones(zRes.zones);
        setCodSpots(sRes.cod_spots);
        const detected = detectZoneForPoint(pinLat, pinLng, zRes.zones);
        if (detected) {
          setSelectedZoneId(detected.zone_id);
        } else {
          setSelectedZoneId('');
        }
        if (sRes.cod_spots.length > 0) setSelectedSpotId(sRes.cod_spots[0].spot_id);
      })
      .catch((err) => {
        setError((err as Error).message);
      });
  }, []);

  const handlePinMove = useCallback(
    (lat: number, lng: number) => {
      setPinLat(lat);
      setPinLng(lng);
      if (zones.length > 0) {
        const detected = detectZoneForPoint(lat, lng, zones);
        if (detected) {
          setSelectedZoneId(detected.zone_id);
        } else {
          setSelectedZoneId('');
        }
      }
    },
    [zones]
  );

  const distanceShipping = useMemo(
    () => calculateDistanceShipping(pinLat, pinLng),
    [pinLat, pinLng]
  );

  const selectedZone = zones.find((zone) => zone.zone_id === Number(selectedZoneId));
  const selectedSpot = codSpots.find((s) => s.spot_id === Number(selectedSpotId));
  const deliveryFee =
    deliveryType === 'ONLINE_DELIVERY'
      ? selectedZone?.delivery_fee ?? distanceShipping.fee
      : 0;

  // Recompute discount dynamically when deliveryFee or subtotal changes
  const activeDiscount = useMemo(() => {
    if (!appliedVoucher) return 0;
    const v = appliedVoucher.voucher;
    if (cartSubtotal < v.min_purchase) return 0;
    if (v.discount_type === 'PERCENT') return Math.round((cartSubtotal * v.discount_value) / 100);
    if (v.discount_type === 'FIXED') return Math.min(cartSubtotal, v.discount_value);
    if (v.discount_type === 'FREE_SHIPPING') return deliveryFee;
    return 0;
  }, [appliedVoucher, cartSubtotal, deliveryFee]);

  const totalAmount = Math.max(0, cartSubtotal + deliveryFee - activeDiscount);

  const previewVa = useMemo(
    () => buildVirtualAccount(selectedBank, user?.phone_number || '081200000000'),
    [selectedBank, user?.phone_number]
  );

  if (!user) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-[#E7E5E4] rounded-xl p-10">
          <h1 className="font-editorial text-2xl font-semibold text-[#1C1917]">
            Masuk atau Daftar untuk Checkout
          </h1>
          <p className="text-sm text-[#57534E] mt-2">
            Keranjang Anda aman tersimpan. Silakan masuk atau buat akun pembeli baru agar alamat dan pesanan Anda tercatat.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('/checkout', 'login')}
            className="mt-6 px-6 py-3 rounded-lg bg-[#C26D53] hover:bg-[#A85840] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Masuk / Daftar Sekarang
          </button>
        </div>
      </main>
    );
  }

  if (cart.length === 0 && !receiptOrder) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-[#E7E5E4] rounded-xl p-10">
          <h1 className="font-editorial text-2xl font-semibold text-[#1C1917]">
            Keranjang Belanja Kosong
          </h1>
          <p className="text-sm text-[#57534E] mt-2">
            Tambahkan produk dari katalog terlebih dahulu sebelum melakukan checkout.
          </p>
          <Link
            to="/"
            className="inline-block mt-6 px-6 py-3 rounded-lg bg-[#1C1917] hover:bg-[#292524] text-white text-sm font-semibold transition-colors"
          >
            Kembali ke Katalog
          </Link>
        </div>
      </main>
    );
  }

  const handleApplyVoucher = async () => {
    setVoucherError(null);
    if (!voucherInput.trim()) return;
    setValidatingVoucher(true);
    try {
      const res = await apiRequest<{
        valid: boolean;
        voucher: Voucher;
        discount_amount: number;
        message: string;
      }>('/api/vouchers/validate', {
        method: 'POST',
        body: JSON.stringify({
          code: voucherInput.trim(),
          subtotal: cartSubtotal,
          delivery_fee: deliveryFee,
        }),
      });
      setAppliedVoucher({ voucher: res.voucher, discount_amount: res.discount_amount });
      notify(res.message);
    } catch (err) {
      setAppliedVoucher(null);
      setVoucherError((err as Error).message);
    } finally {
      setValidatingVoucher(false);
    }
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    let resolvedLat = pinLat;
    let resolvedLng = pinLng;
    if (deliveryType === 'COD' && selectedSpot) {
      resolvedLat = selectedSpot.coord_x;
      resolvedLng = selectedSpot.coord_y;
    } else if (deliveryType === 'PICKUP_STORE') {
      resolvedLat = NZE_STORE_LOCATION.lat;
      resolvedLng = NZE_STORE_LOCATION.lng;
    }

    try {
      const res = await apiRequest<{ order: Order; user: AuthUser | null }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          address_detail: addressDetail,
          delivery_type: deliveryType,
          payment_method: paymentMethod,
          zone_id: deliveryType === 'ONLINE_DELIVERY' && selectedZoneId ? Number(selectedZoneId) : null,
          spot_id: deliveryType === 'COD' ? Number(selectedSpotId) : null,
          delivery_lat: resolvedLat,
          delivery_lng: resolvedLng,
          voucher_code: appliedVoucher ? appliedVoucher.voucher.code : null,
          items: cart.map((c) => ({
            product_id: c.product.product_id,
            quantity: c.quantity,
            variant: c.variant ?? null,
          })),
        }),
      });
      if (res.user) {
        updateUser(res.user);
      }
      clearCart();
      setReceiptOrder(res.order);
      setPaymentProofNote('');
      notify(`Pesanan #${res.order.order_id} berhasil dibuat!`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPaymentModal = async () => {
    if (!receiptOrder) return;
    setConfirmingPay(true);
    try {
      const res = await apiRequest<{ order: Order }>(`/api/orders/${receiptOrder.order_id}/pay`, {
        method: 'PATCH',
        body: JSON.stringify({
          payment_proof_note: paymentProofNote.trim() || undefined,
        }),
      });
      setReceiptOrder(res.order);
      notify(`Pembayaran Pesanan #${res.order.order_id} berhasil dikonfirmasi!`);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setConfirmingPay(false);
    }
  };

  const copyVaNumber = async (va: string) => {
    try {
      await navigator.clipboard.writeText(va.replace(/\s+/g, ''));
      notify('Nomor Virtual Account disalin.');
    } catch {
      notify('Gagal menyalin nomor VA.', 'error');
    }
  };

  const receiptSubtotal = receiptOrder
    ? receiptOrder.items.reduce((sum, it) => sum + it.subtotal, 0)
    : 0;
  const receiptVa = receiptOrder
    ? buildVirtualAccount(selectedBank, user.phone_number, receiptOrder.order_id)
    : previewVa;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <div className="mb-8">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] mb-3"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog</span>
        </Link>
        <h1 className="font-editorial text-3xl font-semibold text-[#1C1917]">
          Checkout &amp; Pembayaran
        </h1>
        <p className="text-sm text-[#57534E] mt-1">
          Ongkos kirim dihitung otomatis berdasarkan jarak Haversine dari toko kami di Jln. Kampung Melayu, Pangkalpinang.
        </p>
      </div>

      {!user.customer_id && (
        <div className="mb-6 p-4 rounded-xl border border-[#D97706]/40 bg-[#D97706]/10 text-sm text-[#1C1917]">
          Akun pengelola toko tidak dapat digunakan untuk melakukan transaksi belanja. Silakan masuk menggunakan akun pelanggan.
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-xl border border-[#E11D48]/30 bg-[#E11D48]/5 text-sm text-[#E11D48]">
          {error}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Data Penerima */}
          <section className="bg-white border border-[#E7E5E4] rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#1C1917] mb-1">1. Data Penerima</h2>
            <p className="text-xs text-[#78716C] mb-4">
              {user.full_name} · <span className="font-mono tabular-nums">{user.phone_number}</span>
            </p>
            <label className="block text-xs font-medium text-[#57534E] mb-1.5">
              Detail Alamat Tujuan
            </label>
            <textarea
              rows={2}
              required
              value={addressDetail}
              onChange={(e) => setAddressDetail(e.target.value)}
              placeholder="Contoh: Kampus UBB Balunijuk, Kabupaten Bangka"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C26D53]/40 focus:border-[#C26D53] text-sm"
            />
          </section>

          {/* 2. Delivery Method Radio Cards */}
          <section className="bg-white border border-[#E7E5E4] rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#1C1917] mb-4">
              2. Metode Pengiriman &amp; Tarif Jarak
            </h2>

            <div className="space-y-3">
              {/* ONLINE_DELIVERY */}
              <label
                className={`block p-4 rounded-xl border transition-colors cursor-pointer ${
                  deliveryType === 'ONLINE_DELIVERY'
                    ? 'border-[#C26D53] bg-[#C26D53]/5'
                    : 'border-[#E7E5E4] bg-[#FAF8F5] hover:bg-white'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="delivery_type"
                    value="ONLINE_DELIVERY"
                    checked={deliveryType === 'ONLINE_DELIVERY'}
                    onChange={() => setDeliveryType('ONLINE_DELIVERY')}
                    className="mt-1 accent-[#C26D53]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
                        <Truck className="w-4 h-4 text-[#C26D53]" />
                        Kurir Rumah (Tarif Otomatis Jarak)
                      </span>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#C26D53]">
                        +{formatRupiah(distanceShipping.fee)}
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] mt-1">
                      Geser pin merah di peta atau gunakan GPS untuk menghitung jarak dari Butik NZE ID.
                    </p>

                    {deliveryType === 'ONLINE_DELIVERY' && (
                      <div className="mt-3 space-y-2.5">
                        <div className="p-3 rounded-lg bg-white border border-[#C26D53]/30 flex items-center gap-2.5 text-xs text-[#1C1917]">
                          <Navigation className="w-4 h-4 text-[#C26D53] shrink-0" />
                          <span>
                            Jarak pengiriman dari toko:{' '}
                            <strong className="font-mono tabular-nums">
                              {distanceShipping.distanceKm.toFixed(1)} km
                            </strong>{' '}
                            ({selectedZone?.zone_name ?? distanceShipping.tierLabel}) — Ongkir:{' '}
                            <strong className="font-mono tabular-nums text-[#C26D53]">
                              {formatRupiah(distanceShipping.fee)}
                            </strong>
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[#57534E]">
                          <div
                            className={`p-2 rounded border ${
                              distanceShipping.distanceKm <= 3
                                ? 'border-[#C26D53] bg-white text-[#1C1917] font-semibold'
                                : 'border-[#E7E5E4] bg-[#FAF8F5]'
                            }`}
                          >
                            <span className="block">&le; 3 km</span>
                            <span className="font-mono tabular-nums">Rp 5.000</span>
                          </div>
                          <div
                            className={`p-2 rounded border ${
                              distanceShipping.distanceKm > 3 && distanceShipping.distanceKm <= 10
                                ? 'border-[#C26D53] bg-white text-[#1C1917] font-semibold'
                                : 'border-[#E7E5E4] bg-[#FAF8F5]'
                            }`}
                          >
                            <span className="block">3 – 10 km</span>
                            <span className="font-mono tabular-nums">Rp 10.000</span>
                          </div>
                          <div
                            className={`p-2 rounded border ${
                              distanceShipping.distanceKm > 10 && distanceShipping.distanceKm <= 25
                                ? 'border-[#C26D53] bg-white text-[#1C1917] font-semibold'
                                : 'border-[#E7E5E4] bg-[#FAF8F5]'
                            }`}
                          >
                            <span className="block">10 – 25 km</span>
                            <span className="font-mono tabular-nums">Rp 15.000</span>
                          </div>
                          <div
                            className={`p-2 rounded border ${
                              distanceShipping.distanceKm > 25
                                ? 'border-[#C26D53] bg-white text-[#1C1917] font-semibold'
                                : 'border-[#E7E5E4] bg-[#FAF8F5]'
                            }`}
                          >
                            <span className="block">&gt; 25 km</span>
                            <span className="font-mono tabular-nums">Rp 25.000</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </label>

              {/* COD */}
              <label
                className={`block p-4 rounded-xl border transition-colors cursor-pointer ${
                  deliveryType === 'COD'
                    ? 'border-[#C26D53] bg-[#C26D53]/5'
                    : 'border-[#E7E5E4] bg-[#FAF8F5] hover:bg-white'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="delivery_type"
                    value="COD"
                    checked={deliveryType === 'COD'}
                    onChange={() => {
                      setDeliveryType('COD');
                      setPaymentMethod('COD_CASH');
                    }}
                    className="mt-1 accent-[#C26D53]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
                        <MapPin className="w-4 h-4 text-[#059669]" />
                        Cash on Delivery (COD)
                      </span>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#059669]">
                        Rp 0
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] mt-1">
                      Klik penanda hijau di peta atau pilih titik temu COD resmi NZE ID (gratis ongkir).
                    </p>

                    {deliveryType === 'COD' && (
                      <div className="mt-3">
                        <select
                          value={selectedSpotId}
                          onChange={(e) => setSelectedSpotId(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-lg border border-[#E7E5E4] bg-white text-sm text-[#1C1917] focus:outline-none focus:border-[#C26D53]"
                        >
                          {codSpots.map((s) => (
                            <option key={s.spot_id} value={s.spot_id}>
                              {s.spot_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              </label>

              {/* PICKUP_STORE */}
              <label
                className={`block p-4 rounded-xl border transition-colors cursor-pointer ${
                  deliveryType === 'PICKUP_STORE'
                    ? 'border-[#C26D53] bg-[#C26D53]/5'
                    : 'border-[#E7E5E4] bg-[#FAF8F5] hover:bg-white'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="delivery_type"
                    value="PICKUP_STORE"
                    checked={deliveryType === 'PICKUP_STORE'}
                    onChange={() => setDeliveryType('PICKUP_STORE')}
                    className="mt-1 accent-[#C26D53]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
                        <Store className="w-4 h-4 text-[#1C1917]" />
                        Ambil di Toko (Jln. Kampung Melayu)
                      </span>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#059669]">
                        Rp 0
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E] mt-1">
                      Ambil pesanan terjadwal langsung di titik pusat NZE ID tanpa biaya kirim.
                    </p>
                  </div>
                </div>
              </label>
            </div>
          </section>

          {/* 3. Interactive Leaflet Map Section */}
          <section className="bg-white border border-[#E7E5E4] rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#1C1917] mb-3">
              3. Peta Jarak &amp; Lokasi Pengantaran
            </h2>
            <CheckoutLeafletMap
              deliveryType={deliveryType}
              zones={zones}
              codSpots={codSpots}
              selectedZoneId={selectedZoneId}
              selectedSpotId={selectedSpotId}
              pinLat={pinLat}
              pinLng={pinLng}
              onPinMove={handlePinMove}
              onSelectSpot={(id) => setSelectedSpotId(id)}
            />
          </section>

          {/* 4. Sistem Pembayaran */}
          <section className="bg-white border border-[#E7E5E4] rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#1C1917] mb-4">
              4. Sistem Pembayaran
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label
                className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex flex-col gap-2 ${
                  paymentMethod === 'BANK_TRANSFER'
                    ? 'border-[#C26D53] bg-[#C26D53]/5'
                    : 'border-[#E7E5E4] bg-[#FAF8F5] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <CreditCard className="w-4 h-4 text-[#C26D53]" />
                  <input
                    type="radio"
                    name="payment_method"
                    value="BANK_TRANSFER"
                    checked={paymentMethod === 'BANK_TRANSFER'}
                    onChange={() => setPaymentMethod('BANK_TRANSFER')}
                    className="accent-[#C26D53]"
                  />
                </div>
                <div>
                  <span className="block text-xs font-semibold text-[#1C1917]">
                    Transfer Bank
                  </span>
                  <span className="block text-[11px] text-[#78716C]">VA BCA / BRI</span>
                </div>
              </label>

              <label
                className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex flex-col gap-2 ${
                  paymentMethod === 'QRIS'
                    ? 'border-[#C26D53] bg-[#C26D53]/5'
                    : 'border-[#E7E5E4] bg-[#FAF8F5] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <QrCode className="w-4 h-4 text-[#C26D53]" />
                  <input
                    type="radio"
                    name="payment_method"
                    value="QRIS"
                    checked={paymentMethod === 'QRIS'}
                    onChange={() => setPaymentMethod('QRIS')}
                    className="accent-[#C26D53]"
                  />
                </div>
                <div>
                  <span className="block text-xs font-semibold text-[#1C1917]">QRIS Instan</span>
                  <span className="block text-[11px] text-[#78716C]">Semua e-wallet</span>
                </div>
              </label>

              <label
                className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex flex-col gap-2 ${
                  paymentMethod === 'COD_CASH'
                    ? 'border-[#C26D53] bg-[#C26D53]/5'
                    : 'border-[#E7E5E4] bg-[#FAF8F5] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Banknote className="w-4 h-4 text-[#059669]" />
                  <input
                    type="radio"
                    name="payment_method"
                    value="COD_CASH"
                    checked={paymentMethod === 'COD_CASH'}
                    onChange={() => setPaymentMethod('COD_CASH')}
                    className="accent-[#C26D53]"
                  />
                </div>
                <div>
                  <span className="block text-xs font-semibold text-[#1C1917]">
                    Bayar di Tempat
                  </span>
                  <span className="block text-[11px] text-[#78716C]">Tunai saat COD</span>
                </div>
              </label>
            </div>

            {paymentMethod === 'BANK_TRANSFER' && (
              <div className="mt-4 p-4 rounded-xl bg-[#FAF8F5] border border-[#E7E5E4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#57534E]">Pilih Bank VA:</span>
                    <button
                      type="button"
                      onClick={() => setSelectedBank('BCA')}
                      className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                        selectedBank === 'BCA'
                          ? 'bg-[#1C1917] text-white'
                          : 'bg-white border border-[#E7E5E4] text-[#57534E]'
                      }`}
                    >
                      BCA
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedBank('BRI')}
                      className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                        selectedBank === 'BRI'
                          ? 'bg-[#1C1917] text-white'
                          : 'bg-white border border-[#E7E5E4] text-[#57534E]'
                      }`}
                    >
                      BRI
                    </button>
                  </div>
                  <p className="text-xs text-[#78716C]">
                    Nomor Virtual Account otomatis dibuat saat pesanan dikonfirmasi:
                  </p>
                </div>
                <div className="font-mono tabular-nums text-sm font-semibold text-[#1C1917] bg-white border border-[#E7E5E4] px-3 py-2 rounded-lg">
                  {previewVa}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right column: Itemized Cost Summary + Voucher */}
        <aside className="lg:col-span-5 bg-white border border-[#E7E5E4] rounded-xl p-6 sticky top-24">
          <h2 className="text-base font-semibold text-[#1C1917] mb-4">Ringkasan Tagihan</h2>

          <ul className="divide-y divide-[#E7E5E4] mb-5">
            {cart.map(({ product, quantity, variant }) => (
              <li
                key={`${product.product_id}-${variant || 'default'}`}
                className="py-3 flex items-center gap-3"
              >
                <div className="w-12 h-14 rounded-md overflow-hidden bg-[#FAF8F5] border border-[#E7E5E4] shrink-0">
                  <ProductImage
                    src={product.image_url}
                    alt={product.product_name}
                    category={product.category}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#1C1917] truncate">
                    {product.product_name}
                  </p>
                  <p className="text-xs text-[#78716C] tabular-nums">
                    {quantity} × {formatRupiah(product.price)}
                    {variant ? ` · ${variant}` : ''}
                  </p>
                </div>
                <span className="text-sm font-mono tabular-nums font-medium text-[#1C1917]">
                  {formatRupiah(product.price * quantity)}
                </span>
              </li>
            ))}
          </ul>

          {/* Voucher Promo Input */}
          <div className="mb-4 pt-4 border-t border-[#E7E5E4]">
            <label className="block text-xs font-medium text-[#57534E] mb-1.5 inline-flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#C26D53]" />
              <span>Kode Promo / Voucher (opsional)</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={voucherInput}
                onChange={(e) => {
                  setVoucherInput(e.target.value.toUpperCase());
                  setVoucherError(null);
                }}
                placeholder="Masukkan kode promo"
                className="flex-1 px-3 py-2 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-xs font-mono uppercase focus:bg-white focus:outline-none focus:border-[#C26D53]"
              />
              <button
                type="button"
                disabled={validatingVoucher || !voucherInput.trim()}
                onClick={handleApplyVoucher}
                className="px-3.5 py-2 rounded-lg border border-[#E7E5E4] bg-white hover:border-[#1C1917] disabled:opacity-50 text-xs font-semibold text-[#1C1917] cursor-pointer whitespace-nowrap"
              >
                {validatingVoucher ? 'Cek...' : 'Pakai'}
              </button>
            </div>
            {voucherError && <p className="text-xs text-[#E11D48] mt-1.5">{voucherError}</p>}
            {appliedVoucher && (
              <div className="mt-2 px-3 py-2 rounded-lg bg-[#059669]/10 border border-[#059669]/25 flex items-center justify-between gap-2 text-xs text-[#059669]">
                <span className="font-medium">
                  {appliedVoucher.voucher.code} aktif ({appliedVoucher.voucher.description})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAppliedVoucher(null);
                    setVoucherInput('');
                  }}
                  className="font-semibold underline cursor-pointer shrink-0"
                >
                  Hapus
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#E7E5E4] text-sm">
            <div className="flex items-center justify-between text-[#57534E]">
              <span>Subtotal Produk</span>
              <span className="font-mono tabular-nums text-[#1C1917]">
                {formatRupiah(cartSubtotal)}
              </span>
            </div>
            {deliveryType === 'ONLINE_DELIVERY' && (
              <div className="flex items-center justify-between text-[#57534E]">
                <span>Jarak Pengiriman</span>
                <span className="font-mono tabular-nums text-[#1C1917]">
                  {distanceShipping.distanceKm.toFixed(1)} km
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-[#57534E]">
              <span>Ongkos Kirim</span>
              <span className="font-mono tabular-nums text-[#1C1917]">
                {formatRupiah(deliveryFee)}
              </span>
            </div>
            {activeDiscount > 0 && (
              <div className="flex items-center justify-between text-[#059669]">
                <span>Potongan Promo ({appliedVoucher?.voucher.code})</span>
                <span className="font-mono tabular-nums font-medium">
                  -{formatRupiah(activeDiscount)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-[#57534E]">
              <span>Pembayaran</span>
              <span className="font-medium text-[#1C1917]">
                {getPaymentMethodLabel(paymentMethod)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[#E7E5E4] text-base font-semibold text-[#1C1917]">
              <span>Total Bayar</span>
              <span className="text-xl font-mono tabular-nums text-[#C26D53]">
                {formatRupiah(totalAmount)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !user.customer_id}
            className="w-full mt-6 py-3.5 px-5 rounded-lg bg-[#C26D53] hover:bg-[#A85840] disabled:bg-[#E7E5E4] disabled:text-[#78716C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{submitting ? 'Memproses Transaksi...' : 'Buat Pesanan Sekarang'}</span>
          </button>
        </aside>
      </form>

      {/* Official Digital Order Receipt / Payment Confirmation Modal */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/55 backdrop-blur-[2px]">
          <div className="bg-white border border-[#E7E5E4] rounded-xl max-w-lg w-full p-6 sm:p-8 shadow-xl relative max-h-[92vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => navigate('/orders')}
              aria-label="Tutup struk pesanan"
              className="absolute top-4 right-4 p-2 rounded-lg text-[#57534E] hover:text-[#1C1917] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-[#059669]/10 text-[#059669] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
                  Struk Resmi Pesanan #{receiptOrder.order_id}
                </h2>
                <p className="text-xs text-[#78716C] tabular-nums">
                  {formatOrderDate(receiptOrder.order_date)}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-[#FAF8F5] border border-[#E7E5E4] space-y-2 text-xs mb-4">
              <div className="flex justify-between gap-4">
                <span className="text-[#78716C]">Status Pembayaran</span>
                <span
                  className={`px-2 py-0.5 rounded border font-semibold ${
                    getPaymentStatusMeta(receiptOrder.payment_status).className
                  }`}
                >
                  {getPaymentStatusMeta(receiptOrder.payment_status).label}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#78716C]">Status Proses</span>
                <span
                  className={`px-2 py-0.5 rounded border font-semibold ${
                    getFulfillmentStatusMeta(receiptOrder.fulfillment_status).className
                  }`}
                >
                  {getFulfillmentStatusMeta(receiptOrder.fulfillment_status).label}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#78716C]">Penerima</span>
                <span className="font-medium text-[#1C1917] text-right">
                  {receiptOrder.customer_name} · {receiptOrder.customer_phone}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#78716C]">Alamat Tujuan</span>
                <span className="text-[#1C1917] text-right max-w-[260px]">
                  {receiptOrder.address_detail}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#78716C]">Pengiriman</span>
                <span className="font-medium text-[#1C1917] text-right">
                  {getDeliveryLabel(receiptOrder.delivery_type)}
                </span>
              </div>
              {receiptOrder.delivery_type === 'ONLINE_DELIVERY' &&
                receiptOrder.distance_km !== null &&
                receiptOrder.distance_km !== undefined && (
                  <div className="flex justify-between gap-4">
                    <span className="text-[#78716C]">Jarak &amp; Zona</span>
                    <span className="font-medium text-[#1C1917] text-right font-mono tabular-nums">
                      {receiptOrder.distance_km.toFixed(1)} km ·{' '}
                      <span className="font-sans font-normal">
                        {receiptOrder.delivery_tier_label || receiptOrder.zone_name}
                      </span>
                    </span>
                  </div>
                )}
              {receiptOrder.spot_name && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#78716C]">Titik COD</span>
                  <span className="font-medium text-[#1C1917] text-right">
                    {receiptOrder.spot_name}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <span className="text-[#78716C]">Metode Pembayaran</span>
                <span className="font-medium text-[#1C1917]">
                  {getPaymentMethodLabel(receiptOrder.payment_method)}
                </span>
              </div>
            </div>

            {/* Itemized cost breakdown */}
            <div className="border border-[#E7E5E4] rounded-lg p-4 mb-4 text-xs space-y-2">
              <p className="font-semibold text-[#1C1917]">Rincian Item &amp; Biaya</p>
              <div className="divide-y divide-[#E7E5E4]">
                {receiptOrder.items.map((it) => (
                  <div key={it.item_id} className="py-1.5 flex justify-between gap-2">
                    <span className="text-[#57534E]">
                      {it.product_name}
                      {it.variant ? ` (${it.variant})` : ''} × {it.quantity}
                    </span>
                    <span className="font-mono tabular-nums text-[#1C1917]">
                      {formatRupiah(it.subtotal)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-[#E7E5E4] space-y-1">
                <div className="flex justify-between text-[#57534E]">
                  <span>Subtotal Produk</span>
                  <span className="font-mono tabular-nums">{formatRupiah(receiptSubtotal)}</span>
                </div>
                <div className="flex justify-between text-[#57534E]">
                  <span>
                    Ongkos Kirim
                    {receiptOrder.distance_km ? ` (${receiptOrder.distance_km.toFixed(1)} km)` : ''}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(receiptOrder.delivery_fee)}
                  </span>
                </div>
                {receiptOrder.discount_amount && receiptOrder.discount_amount > 0 ? (
                  <div className="flex justify-between text-[#059669]">
                    <span>Diskon ({receiptOrder.voucher_code})</span>
                    <span className="font-mono tabular-nums">
                      -{formatRupiah(receiptOrder.discount_amount)}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between pt-1.5 border-t border-[#E7E5E4] text-sm font-semibold">
                  <span className="text-[#1C1917]">Total Bayar</span>
                  <span className="font-mono tabular-nums text-[#C26D53]">
                    {formatRupiah(receiptOrder.total_amount)}
                  </span>
                </div>
              </div>
            </div>

            {receiptOrder.payment_status === 'PENDING' && (
              <div className="p-3.5 rounded-lg border border-[#D97706]/30 bg-[#D97706]/5 text-xs text-[#57534E] mb-4 space-y-3">
                {receiptOrder.payment_method === 'BANK_TRANSFER' && (
                  <div>
                    <p>
                      Transfer ke Virtual Account <strong>{selectedBank}</strong> a.n.{' '}
                      <strong>NZE ID Boutique</strong>:
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2 bg-white border border-[#E7E5E4] rounded-md px-3 py-2">
                      <span className="font-mono tabular-nums font-semibold text-[#1C1917] text-sm">
                        {receiptVa}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyVaNumber(receiptVa)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#C26D53] hover:underline cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin VA</span>
                      </button>
                    </div>
                  </div>
                )}
                {receiptOrder.payment_method === 'QRIS' && (
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white border border-[#E7E5E4] rounded-lg shrink-0">
                      <QrCode className="w-12 h-12 text-[#1C1917]" />
                    </div>
                    <span>
                      Pindai kode <strong>QRIS NZE ID Pangkalpinang</strong> melalui aplikasi bank/e-wallet Anda, lalu konfirmasi pembayaran di bawah.
                    </span>
                  </div>
                )}
                {receiptOrder.payment_method === 'COD_CASH' && (
                  <span>
                    Siapkan uang tunai pas sebesar{' '}
                    <strong className="font-mono">{formatRupiah(receiptOrder.total_amount)}</strong>{' '}
                    saat bertemu kurir di titik COD.
                  </span>
                )}

                <div>
                  <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                    Catatan / Nama Pengirim Transfer (opsional)
                  </label>
                  <input
                    type="text"
                    value={paymentProofNote}
                    onChange={(e) => setPaymentProofNote(e.target.value)}
                    placeholder="Contoh: Transfer a.n. Siti Aisyah BCA"
                    className="w-full px-3 py-2 rounded-md border border-[#E7E5E4] bg-white text-xs text-[#1C1917] focus:outline-none focus:border-[#C26D53]"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              {receiptOrder.payment_status === 'PENDING' && (
                <button
                  type="button"
                  disabled={confirmingPay}
                  onClick={handleConfirmPaymentModal}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-[#C26D53] hover:bg-[#A85840] text-white text-sm font-semibold cursor-pointer"
                >
                  {confirmingPay ? 'Memproses...' : 'Konfirmasi Sudah Bayar'}
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/orders')}
                className="flex-1 py-2.5 px-4 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] hover:bg-white text-sm font-semibold text-[#1C1917] cursor-pointer"
              >
                Lihat Pesanan Saya
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
