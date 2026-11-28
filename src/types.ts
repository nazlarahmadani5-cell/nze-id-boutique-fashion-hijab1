export type UserRole = 'CUSTOMER' | 'ADMIN' | 'COURIER';

export type ProductCategory = 'HIJAB' | 'BAJU' | 'CELANA' | 'ROK' | 'OUTER' | 'OTHER';

export type PaymentStatus = 'PENDING' | 'PAID' | 'CANCELLED';

export type FulfillmentStatus =
  | 'MENUNGGU_BAYAR'
  | 'DIPROSES'
  | 'DIKIRIM'
  | 'SELESAI'
  | 'DIBATALKAN';

export type DeliveryType = 'ONLINE_DELIVERY' | 'COD' | 'PICKUP_STORE';

export type PaymentMethod = 'BANK_TRANSFER' | 'QRIS' | 'COD_CASH';

export type SpotStatus = 'ACTIVE' | 'INACTIVE';

export interface AuthUser {
  user_id: number;
  full_name: string;
  phone_number: string;
  role: UserRole;
  created_at: string;
  customer_id: number | null;
  address_detail: string | null;
  coord_x?: number | null;
  coord_y?: number | null;
}

export interface Product {
  product_id: number;
  product_name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  image_url: string | null;
}

export interface ProductReviewItem {
  review_id: number;
  product_id: number;
  user_id: number | null;
  reviewer_name: string;
  location: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface Voucher {
  voucher_id: number;
  code: string;
  description: string;
  discount_type: 'PERCENT' | 'FIXED' | 'FREE_SHIPPING';
  discount_value: number;
  min_purchase: number;
  active: boolean;
}

export interface MarketZone {
  zone_id: number;
  zone_name: string;
  delivery_fee: number;
  boundary_wkt: string;
  boundary_coords: Array<[number, number]>;
  created_at: string;
}

export interface CodSpot {
  spot_id: number;
  spot_name: string;
  coord_x: number;
  coord_y: number;
  status: SpotStatus;
}

export interface Competitor {
  competitor_id: number;
  store_name: string;
  coord_x: number;
  coord_y: number;
  created_at: string;
  zone_id: number | null;
  zone_name?: string | null;
}

export interface CustomerSpatialPoint {
  customer_id: number;
  full_name: string;
  address_detail: string;
  coord_x: number;
  coord_y: number;
}

export interface OrderItem {
  item_id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  category: ProductCategory;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  subtotal: number;
  variant?: string | null;
}

export interface Order {
  order_id: number;
  customer_id: number;
  customer_name?: string;
  customer_phone?: string;
  address_detail?: string;
  delivery_lat?: number | null;
  delivery_lng?: number | null;
  distance_km?: number | null;
  delivery_tier_label?: string | null;
  zone_id: number | null;
  zone_name: string | null;
  delivery_fee: number;
  voucher_code?: string | null;
  discount_amount?: number;
  order_date: string;
  total_amount: number;
  payment_status: PaymentStatus;
  fulfillment_status: FulfillmentStatus;
  delivery_type: DeliveryType;
  payment_method: PaymentMethod;
  payment_proof_note?: string | null;
  spot_id: number | null;
  spot_name: string | null;
  items: OrderItem[];
}

export interface SpatialOverview {
  zones: MarketZone[];
  cod_spots: CodSpot[];
  competitors: Competitor[];
  customers: CustomerSpatialPoint[];
  storage_engine: 'mysql' | 'local_fallback';
}

export interface AdminAnalytics {
  total_revenue: number;
  paid_orders_count: number;
  pending_orders_count: number;
  total_customers: number;
  category_breakdown: Array<{
    category: ProductCategory;
    units_sold: number;
    revenue: number;
  }>;
  top_products: Array<{
    product_id: number;
    product_name: string;
    category: ProductCategory;
    units_sold: number;
    revenue: number;
  }>;
  payment_breakdown: Array<{
    payment_method: PaymentMethod;
    count: number;
    total: number;
  }>;
}

export interface CartItem {
  product: Product;
  quantity: number;
  variant?: string;
}
