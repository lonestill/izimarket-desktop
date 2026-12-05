export interface Money {
  amount_minor: number;
  currency: string;
}

export interface Page<T> {
  items: T[];
  has_next_page?: boolean;
  next_cursor?: string | null;
}

export interface KeyInfo {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  expires_at: string | null;
  expired: boolean;
}

export interface Me {
  user_id: string;
  username: string;
  key: KeyInfo;
}

export interface AvatarInfo {
  original?: string | null;
  medium?: string | null;
  thumb?: string | null;
}

export type AvatarSource = AvatarInfo | string | null;

export interface Account {
  id: string;
  number: number;
  username: string;
  custom_title: string | null;
  registered_at: string;
  avatar: AvatarSource;
  stats: { products: number; sales: number };
  rating: { average: number | null; reviews_count: number };
}

export interface Balance {
  balance: Money;
  held: Money;
  available: Money;
  spend_only: Money;
  currency: string;
}

export interface Subcategory {
  id: number;
  slug: string;
  name: string;
  type: string;
  unit_name: string | null;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  subcategories: Subcategory[];
}

export type ProductStatus =
  | "active"
  | "pending"
  | "draft"
  | "hidden"
  | "rejected"
  | "blocked"
  | string;

export interface ProductImage {
  id: string;
  url?: string | null;
  thumb_url?: string | null;
  original_url?: string | null;
  status?: string;
  order?: number;
}

export interface ProductParameterOption {
  id?: string;
  label_ru?: string;
  label_en?: string;
  price_delta_minor?: number;
  is_default?: boolean;
}

export interface ProductParameter {
  id?: string;
  type: string;
  title_ru?: string;
  title_en?: string;
  required?: boolean;
  options?: ProductParameterOption[];
}

export interface ShopState {
  open: boolean;
  opens_at?: string | null;
  closes_at?: string | null;
  closed_until?: string | null;
}

export interface Product {
  id: string;
  title: string;
  status: ProductStatus;
  version: number;
  price: Money;
  listed_price?: Money | null;
  quantity: number;
  low_stock_threshold: number | null;
  min_order_quantity: number | null;
  subcategory_id: number;
  deleted: boolean;
  sales: number;
  auto_delivery: boolean;
  delivery_mode: string;
  stock_managed?: boolean;
  effective_min_order_quantity?: number;
  needs_update?: boolean;
  rejection_reason?: string | null;
  published_at?: string | null;
  pricing_mode?: string;
  shop?: ShopState | null;
  description?: string | null;
  translations?: Record<string, { title?: string; description?: string }>;
  attrs?: Record<string, unknown>;
  images?: ProductImage[];
  url?: string | null;
  hidden_by_verification?: boolean;
  hidden_by_sales_restriction?: boolean;
  parameters?: ProductParameter[];
  group_id?: string | null;
}

export interface StockItem {
  id: number;
  status: "available" | "sold" | string;
  content: string | null;
  fields: Record<string, string> | null;
  order_id: string | null;
  created_at: string;
  sold_at: string | null;
}

export interface StockPage extends Page<StockItem> {
  available?: number;
  sold?: number;
}

export interface StockAddResult {
  added: number;
  available: number;
  rejected?: { line: number; reason: string; product_id?: string | null }[];
}

export type OrderStatus =
  | "paid"
  | "delivered"
  | "completed"
  | "cancelled"
  | "refunded"
  | "dispute"
  | string;

export interface BuyerParameters {
  [key: string]: unknown;
}

export interface Order {
  id: string;
  status: OrderStatus;
  product_id: string;
  quantity: number;
  amount: Money;
  commission: Money | null;
  seller_amount: Money | null;
  refund: Money | null;
  created_at: string;
  deliver_due_at: string | null;
  delivered_at: string | null;
  confirm_due_at: string | null;
  closed_at: string | null;
  buyer?: {
    id?: string;
    username?: string;
    number?: number;
    parameters?: BuyerParameters;
  } | null;
  product?: { id?: string; title?: string } | null;
  title?: string | null;
  fields?: Record<string, string> | null;
  [key: string]: unknown;
}

export interface ChatCounterpart {
  id: string;
  number: number;
  username: string;
  verified_seller: boolean;
  avatar?: AvatarSource;
}

export interface ChatOrderRef {
  id: string;
  title: string | null;
  role: "seller" | "buyer" | string;
}

export interface ChatMessageImage {
  id: string;
  url?: string | null;
  thumb_url?: string | null;
  width?: number;
  height?: number;
}

export interface ChatSystemEvent {
  event?: string;
  label?: string | null;
  [key: string]: unknown;
}

export interface ChatLastMessage {
  id: string;
  seq: number;
  type: string;
  author?: string;
  text?: string | null;
  system?: ChatSystemEvent | null;
  created_at?: string;
  deleted?: boolean;
  redacted?: boolean;
}

export interface Chat {
  id: string;
  type: "order" | "personal" | string;
  created_at: string;
  counterpart: ChatCounterpart;
  order?: ChatOrderRef | null;
  last_seq: number;
  last_read_seq: number;
  counterpart_last_read_seq: number;
  unread_count: number;
  last_message?: ChatLastMessage | null;
  write_blocked_reason?: string | null;
  images_blocked_reason?: string | null;
}

export interface ChatMessage {
  id: string;
  seq: number;
  type: string;
  author: "me" | "counterpart" | "system" | "staff" | string;
  staff_role?: string | null;
  text?: string | null;
  images?: ChatMessageImage[];
  attachments?: unknown[];
  reply_to?: { id: string; seq: number } | null;
  automatic?: boolean;
  edited_at?: string | null;
  deleted: boolean;
  redacted: boolean;
  withheld: boolean;
  visibility?: string;
  system?: ChatSystemEvent | null;
  read_by_counterpart?: boolean | null;
  client_message_id?: string | null;
  created_at: string;
}

export type MetricValue = number | Money | null;

export interface AnalyticsPeriod {
  from: string;
  to: string;
  days: number;
  previous_from: string;
  previous_to: string;
  timezone: string;
}

export interface AnalyticsDay {
  date: string;
  earned?: Money;
  sales?: number;
  turnover?: Money;
  average_check?: Money;
  commission?: Money;
  [key: string]: unknown;
}

export interface TopProduct {
  product_id?: string;
  id?: string;
  title?: string;
  sales?: number;
  earned?: Money;
  turnover?: Money;
  [key: string]: unknown;
}

export interface Analytics {
  period: AnalyticsPeriod;
  metrics?: string[];
  sections?: string[];
  current: Record<string, MetricValue>;
  previous?: Record<string, MetricValue>;
  days?: AnalyticsDay[];
  top_products?: TopProduct[];
  top?: TopProduct[];
}

export interface Webhook {
  url: string | null;
  events: string[];
  enabled: boolean;
  disabled_reason: string | null;
  failing_since: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface DeliveryAttempt {
  response_status: number | null;
  duration_ms?: number | null;
  failure?: string | null;
  outcome?: string | null;
  created_at?: string;
}

export interface Delivery {
  id: string;
  event_id: string;
  type: string;
  status: "pending" | "sent" | "delivered" | "failed" | "dead" | string;
  attempts: number;
  url: string;
  occurred_at: string;
  created_at: string;
  last_attempt_at: string | null;
  next_attempt_at: string | null;
  delivered_at: string | null;
  last_attempt: DeliveryAttempt | null;
}

export interface DeliveryDetail {
  delivery: Delivery;
  event: Record<string, unknown>;
}

export interface WebhookPingResult {
  event_id: string;
  delivered: boolean;
  response_status: number | null;
  duration_ms: number | null;
  failure: string | null;
  response_body: string | null;
}
