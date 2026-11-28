import type {
  DeliveryType,
  FulfillmentStatus,
  PaymentMethod,
  PaymentStatus,
  ProductCategory,
} from '../types.ts';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatOrderDate(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function getDeliveryLabel(type: DeliveryType): string {
  switch (type) {
    case 'ONLINE_DELIVERY':
      return 'Kurir Rumah (Ongkir Jarak)';
    case 'COD':
      return 'Cash on Delivery (COD)';
    case 'PICKUP_STORE':
      return 'Ambil di Toko';
  }
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'BANK_TRANSFER':
      return 'Transfer Bank (BCA / BRI)';
    case 'QRIS':
      return 'QRIS Instan';
    case 'COD_CASH':
      return 'Bayar di Tempat (COD)';
  }
}

export function getPaymentStatusMeta(status: PaymentStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'PAID':
      return {
        label: 'Lunas (PAID)',
        className: 'text-[#059669] bg-[#059669]/10 border-[#059669]/25',
      };
    case 'PENDING':
      return {
        label: 'Menunggu Bayar',
        className: 'text-[#D97706] bg-[#D97706]/10 border-[#D97706]/25',
      };
    case 'CANCELLED':
      return {
        label: 'Dibatalkan',
        className: 'text-[#E11D48] bg-[#E11D48]/10 border-[#E11D48]/25',
      };
  }
}

export function getFulfillmentStatusMeta(status: FulfillmentStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'MENUNGGU_BAYAR':
      return {
        label: 'Menunggu Pembayaran',
        className: 'text-[#D97706] bg-[#D97706]/10 border-[#D97706]/25',
      };
    case 'DIPROSES':
      return {
        label: 'Sedang Dikemas',
        className: 'text-[#C26D53] bg-[#C26D53]/10 border-[#C26D53]/25',
      };
    case 'DIKIRIM':
      return {
        label: 'Dalam Pengiriman',
        className: 'text-[#2563EB] bg-[#2563EB]/10 border-[#2563EB]/25',
      };
    case 'SELESAI':
      return {
        label: 'Pesanan Selesai',
        className: 'text-[#059669] bg-[#059669]/10 border-[#059669]/25',
      };
    case 'DIBATALKAN':
      return {
        label: 'Dibatalkan',
        className: 'text-[#E11D48] bg-[#E11D48]/10 border-[#E11D48]/25',
      };
  }
}

export const CATEGORY_FALLBACK_IMAGES: Record<ProductCategory, string> = {
  HIJAB: '/src/assets/images/product_square_bergo_1794985444014.jpg',
  BAJU: '/src/assets/images/product_tunik_kemeja_1794985443873.jpg',
  CELANA: '/src/assets/images/product_culotte_linen_1794975949141.jpg',
  ROK: '/src/assets/images/product_rok_plisket_1794985444535.jpg',
  OUTER: '/src/assets/images/product_outer_cardigan_1794985444913.jpg',
  OTHER: '/src/assets/images/product_hijab_accessories_1794985445307.jpg',
};

export function resolveProductImage(
  imageUrl: string | null | undefined,
  category: ProductCategory
): string {
  if (imageUrl && imageUrl.trim()) {
    return imageUrl;
  }
  return CATEGORY_FALLBACK_IMAGES[category] || CATEGORY_FALLBACK_IMAGES.OTHER;
}
