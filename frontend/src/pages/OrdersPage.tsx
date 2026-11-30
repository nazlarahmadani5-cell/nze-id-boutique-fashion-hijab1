import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, MapPin, PackageCheck } from 'lucide-react';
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
import type { FulfillmentStatus, Order } from '../types.ts';

const TRACKING_STEPS: Array<{ key: FulfillmentStatus; label: string }> = [
  { key: 'MENUNGGU_BAYAR', label: 'Menunggu Bayar' },
  { key: 'DIPROSES', label: 'Dikemas' },
  { key: 'DIKIRIM', label: 'Dikirim' },
  { key: 'SELESAI', label: 'Selesai' },
];

export function OrdersPage() {
  const { user, openAuthModal, notify } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<number | null>(null);
  const [notesByOrder, setNotesByOrder] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest<{ orders: Order[] }>('/api/orders')
      .then((res) => {
        setOrders(res.orders);
        setError(null);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [user]);

  const handleConfirmPayment = async (orderId: number) => {
    setPayingId(orderId);
    try {
      const res = await apiRequest<{ order: Order }>(`/api/orders/${orderId}/pay`, {
        method: 'PATCH',
        body: JSON.stringify({
          payment_proof_note: notesByOrder[orderId]?.trim() || undefined,
        }),
      });
      setOrders((prev) => prev.map((o) => (o.order_id === orderId ? res.order : o)));
      notify(`Pembayaran Pesanan #${orderId} dikonfirmasi!`);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setPayingId(null);
    }
  };

  if (!user) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-[#E7E5E4] rounded-xl p-10">
          <h1 className="font-editorial text-2xl font-semibold text-[#1C1917]">Pesanan Saya</h1>
          <p className="text-sm text-[#57534E] mt-2">
            Masuk atau daftar akun pelanggan untuk melihat riwayat transaksi dan melacak status pengiriman pesanan Anda.
          </p>
          <button
            type="button"
            onClick={() => openAuthModal('/orders', 'login')}
            className="mt-6 px-6 py-3 rounded-lg bg-[#C26D53] hover:bg-[#A85840] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Masuk / Daftar Akun
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-[#1C1917]">Pesanan Saya</h1>
          <p className="text-sm text-[#57534E] mt-1">
            Riwayat pembelian, pelacakan pengiriman, dan konfirmasi pembayaran atas nama {user.full_name}.
          </p>
        </div>
        <Link
          to="/"
          className="px-4 py-2 rounded-lg border border-[#E7E5E4] bg-white hover:bg-[#FAF8F5] text-sm font-medium text-[#1C1917] transition-colors whitespace-nowrap shrink-0 self-start"
        >
          Belanja Lagi
        </Link>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white border border-[#E7E5E4] rounded-xl p-6 h-40 animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="bg-white border border-[#E11D48]/30 rounded-xl p-6 text-sm text-[#E11D48]">
          {error}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-[#E7E5E4] rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-[#FAF8F5] border border-[#E7E5E4] flex items-center justify-center mx-auto mb-4">
            <PackageCheck className="w-6 h-6 text-[#78716C]" strokeWidth={1.5} />
          </div>
          <p className="text-base font-medium text-[#1C1917]">Belum ada pesanan</p>
          <p className="text-sm text-[#78716C] mt-1">
            Pesanan yang Anda buat melalui checkout akan muncul di halaman ini.
          </p>
          <Link
            to="/"
            className="inline-block mt-5 px-5 py-2.5 rounded-lg bg-[#C26D53] hover:bg-[#A85840] text-white text-sm font-medium transition-colors"
          >
            Lihat Katalog Produk
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const statusMeta = getPaymentStatusMeta(order.payment_status);
            const fulfillmentMeta = getFulfillmentStatusMeta(order.fulfillment_status);
            const activeStepIdx = TRACKING_STEPS.findIndex(
              (s) => s.key === order.fulfillment_status
            );

            return (
              <article
                key={order.order_id}
                className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-[#E7E5E4] bg-[#FAF8F5]/60 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="font-mono tabular-nums font-semibold text-[#1C1917]">
                      Order #{order.order_id}
                    </span>
                    <span className="text-[#D6D3D1]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#57534E] tabular-nums">
                      {formatOrderDate(order.order_date)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold ${fulfillmentMeta.className}`}
                    >
                      {fulfillmentMeta.label}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-semibold ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                </div>

                {/* 4-Step Progress Tracker */}
                {order.fulfillment_status !== 'DIBATALKAN' && (
                  <div className="px-6 py-3.5 border-b border-[#E7E5E4] bg-white">
                    <div className="grid grid-cols-4 gap-2">
                      {TRACKING_STEPS.map((step, idx) => {
                        const reached = activeStepIdx >= idx;
                        return (
                          <div key={step.key} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                reached ? 'bg-[#C26D53]' : 'bg-[#E7E5E4]'
                              }`}
                            />
                            <p
                              className={`text-[11px] font-medium ${
                                reached ? 'text-[#1C1917]' : 'text-[#78716C]'
                              }`}
                            >
                              {step.label}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                    {/* Order Items */}
                    <div className="md:col-span-7 divide-y divide-[#E7E5E4]">
                      {order.items.map((item) => (
                        <div
                          key={item.item_id}
                          className="py-3 first:pt-0 last:pb-0 flex items-center gap-4"
                        >
                          <div className="w-14 h-16 rounded-lg overflow-hidden bg-[#FAF8F5] border border-[#E7E5E4] shrink-0">
                            <ProductImage
                              src={item.image_url}
                              alt={item.product_name}
                              category={item.category}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-[#1C1917] truncate">
                              {item.product_name}
                            </p>
                            <p className="text-xs text-[#78716C] mt-0.5 tabular-nums">
                              {item.category}
                              {item.variant ? ` · ${item.variant}` : ''} · {item.quantity} pcs ×{' '}
                              {formatRupiah(item.unit_price)}
                            </p>
                          </div>
                          <span className="text-sm font-mono tabular-nums font-medium text-[#1C1917]">
                            {formatRupiah(item.subtotal)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Delivery & Total */}
                    <div className="md:col-span-5 md:border-l md:border-[#E7E5E4] md:pl-6 flex flex-col justify-between">
                      <div className="space-y-2.5 text-sm">
                        <div>
                          <span className="text-xs text-[#78716C] block">Metode Pengiriman</span>
                          <span className="font-medium text-[#1C1917]">
                            {getDeliveryLabel(order.delivery_type)}
                          </span>
                          {order.delivery_type === 'ONLINE_DELIVERY' &&
                            order.distance_km !== null &&
                            order.distance_km !== undefined && (
                              <span className="block text-xs text-[#57534E] mt-0.5 tabular-nums">
                                Jarak: <span className="font-mono">{order.distance_km.toFixed(1)} km</span>{' '}
                                ({order.delivery_tier_label || order.zone_name || 'Kurir Zona'}) · +
                                {formatRupiah(order.delivery_fee)}
                              </span>
                            )}
                          {order.spot_name && (
                            <span className="block text-xs text-[#57534E] mt-0.5">
                              Titik COD: {order.spot_name}
                            </span>
                          )}
                        </div>

                        <div>
                          <span className="text-xs text-[#78716C] block">Metode Pembayaran</span>
                          <span className="text-xs font-medium text-[#1C1917]">
                            {getPaymentMethodLabel(order.payment_method)}
                          </span>
                          {order.payment_proof_note && (
                            <span className="block text-xs text-[#059669] mt-0.5">
                              Catatan: {order.payment_proof_note}
                            </span>
                          )}
                        </div>

                        {order.voucher_code && order.discount_amount ? (
                          <div className="text-xs text-[#059669]">
                            Promo {order.voucher_code}: -{formatRupiah(order.discount_amount)}
                          </div>
                        ) : null}

                        {order.address_detail && (
                          <div>
                            <span className="text-xs text-[#78716C] block">Alamat</span>
                            <span className="text-xs text-[#57534E]">{order.address_detail}</span>
                          </div>
                        )}

                        {order.delivery_lat !== null &&
                          order.delivery_lat !== undefined &&
                          order.delivery_lng !== null &&
                          order.delivery_lng !== undefined && (
                            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[#57534E] bg-[#FAF8F5] border border-[#E7E5E4] px-2 py-1 rounded">
                              <MapPin className="w-3 h-3 text-[#C26D53]" />
                              <span>{formatWktPoint(order.delivery_lat, order.delivery_lng)}</span>
                            </div>
                          )}
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#E7E5E4] space-y-3">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-xs text-[#78716C]">Total Bayar</span>
                          <span className="text-lg font-mono tabular-nums font-semibold text-[#1C1917]">
                            {formatRupiah(order.total_amount)}
                          </span>
                        </div>

                        {order.payment_status === 'PENDING' && (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={notesByOrder[order.order_id] ?? ''}
                              onChange={(e) =>
                                setNotesByOrder((prev) => ({
                                  ...prev,
                                  [order.order_id]: e.target.value,
                                }))
                              }
                              placeholder="Catatan / nama pengirim transfer (opsional)"
                              className="w-full px-3 py-1.5 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] text-xs focus:bg-white focus:outline-none focus:border-[#C26D53]"
                            />
                            <button
                              type="button"
                              disabled={payingId === order.order_id}
                              onClick={() => handleConfirmPayment(order.order_id)}
                              className="w-full px-4 py-2 rounded-lg bg-[#C26D53] hover:bg-[#A85840] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {payingId === order.order_id
                                  ? 'Memproses...'
                                  : 'Konfirmasi Sudah Bayar'}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
