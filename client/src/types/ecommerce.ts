export type ApiUser = {
  id: number;
  email: string;
  name: string;
  first_name: string;
  last_name: string;
  phone_number: string;
  role: "customer" | "seller" | "staff" | "admin";
};

export type ApiReview = {
  id: string;
  rating: number;
  review: string;
  productId: string;
  user: { name: string; image: string };
  createdAt: string;
  updatedAt: string;
};

export type ApiStore = {
  id: string;
  name: string;
  username: string;
  description: string;
  address: string;
  logo: string;
  email: string;
  contact: string;
  user: { id: string; name: string; email: string; image: string };
};

export type ManagedStore = ApiStore & {
  owner: number;
  status: "pending" | "approved" | "rejected";
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ApiCategory = {
  id: string;
  name: string;
  slug: string;
  description: string;
};

export type ApiCoupon = {
  id: number;
  code: string;
  description: string;
  discount_type: "percent" | "fixed";
  discount_value: string;
  minimum_order_amount: string;
  valid_from: string;
  valid_until: string;
  usage_limit: number | null;
  usage_count: number;
  is_active: boolean;
};

export type AdminDashboard = {
  products: number;
  revenue: string;
  orders: number;
  stores: number;
  allOrders: { createdAt: string; total: string }[];
};

export type SellerReview = ApiReview & {
  product: { id: string; name: string; category: string };
};

export type SellerDashboard = {
  storeId: string;
  storeUsername: string;
  totalProducts: number;
  totalEarnings: string;
  cashOnDeliveryDue: string;
  totalOrders: number;
  ratings: SellerReview[];
};

export type SellerFulfillment = {
  fulfillment_id: string;
  fulfillment_status: "CONFIRMED" | "PROCESSING" | "SHIPPED" | "DELIVERED";
  tracking_number: string;
  order: ApiOrder;
  orderItems: ApiOrderItem[];
};

export type ApiProduct = {
  id: string;
  name: string;
  slug: string;
  description: string;
  condition: "new" | "used";
  sku: string;
  mrp: number;
  price: number;
  images: string[];
  category: string;
  storeId: string;
  store: ApiStore;
  stock_quantity: number;
  inStock: boolean;
  is_active: boolean;
  is_featured: boolean;
  rating: ApiReview[];
  created_at: string;
  updated_at: string;
};

export type ApiAddress = {
  id: string;
  userId: number;
  name: string;
  email: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  phone: string;
  is_default: boolean;
  createdAt: string;
};

export type ApiCartItem = {
  id: string;
  product: ApiProduct;
  quantity: number;
  line_total: string;
};

export type ApiCart = {
  id: string;
  items: ApiCartItem[];
  subtotal: string;
  shipping_estimate: string;
  total_estimate: string;
  total_quantity: number;
  currency: string;
};

export type ApiWishlistItem = {
  id: string;
  product: ApiProduct;
  created_at: string;
};

export type ApiOrderItem = {
  id: string;
  productId: string | null;
  product_name: string;
  sku: string;
  price: string;
  quantity: number;
  subtotal: string;
  product: ApiProduct | { id: null; name: string; images: string[] };
};

export type ApiOrder = {
  id: string;
  order_number: string;
  total: string;
  subtotal: string;
  shipping_cost: string;
  discount: string;
  status: string;
  payment_status: string;
  userId: number;
  storeId: string | null;
  addressId: string;
  isPaid: boolean;
  paymentMethod: "COD" | "MPESA";
  isCouponUsed: boolean;
  created_at: string;
  updated_at: string;
  orderItems: ApiOrderItem[];
  address: Pick<ApiAddress, "name" | "email" | "street" | "city" | "state" | "zip" | "country" | "phone">;
  currency: string;
};

export type ApiPayment = {
  id: string;
  order: string;
  provider: "COD" | "MPESA";
  amount: string;
  status: "INITIATING" | "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED" | "EXPIRED";
  payment_reference: string;
  transaction_id: string | null;
  phone_number: string;
  failure_reason: string;
  callback_received_at: string | null;
  verified_at: string | null;
  transaction_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Paginated<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export function normalizeProduct(product: ApiProduct): ApiProduct {
  return {
    ...product,
    price: Number(product.price),
    mrp: Number(product.mrp),
  };
}

export function normalizeCart(cart: ApiCart): ApiCart {
  return {
    ...cart,
    items: cart.items.map((item) => ({
      ...item,
      product: normalizeProduct(item.product),
    })),
  };
}
