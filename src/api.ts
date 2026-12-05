import { invoke } from "@tauri-apps/api/core";
import type {
  Account,
  Analytics,
  Balance,
  Category,
  Chat,
  ChatMessage,
  Delivery,
  DeliveryDetail,
  Me,
  Order,
  Page,
  Product,
  StockAddResult,
  StockPage,
  Webhook,
  WebhookPingResult,
} from "./types";

export interface ApiError {
  status: number;
  code: string;
  message: string;
  data?: unknown;
  retry_after?: number;
  rate?: RateInfo;
}

export interface RateInfo {
  limit?: number;
  remaining?: number;
  reset?: number;
  retry_after?: number;
}

export interface RateSnapshot extends RateInfo {
  updatedAt: number;
}

export type RateKind = "read" | "write";

export interface RateState {
  read?: RateSnapshot;
  write?: RateSnapshot;
}

let rateState: RateState = {};
const rateListeners = new Set<() => void>();
const cooldownUntil: Record<RateKind, number> = { read: 0, write: 0 };

export function rateKindOf(method: string): RateKind {
  const verb = method.toUpperCase();
  return verb === "GET" || verb === "HEAD" ? "read" : "write";
}

export function getRateState(): RateState {
  return rateState;
}

export function subscribeRate(listener: () => void): () => void {
  rateListeners.add(listener);
  return () => {
    rateListeners.delete(listener);
  };
}

function publishRate(method: string, info?: RateInfo) {
  if (!info) return;
  if (info.limit == null && info.remaining == null && info.reset == null) {
    return;
  }
  const kind = rateKindOf(method);
  rateState = {
    ...rateState,
    [kind]: { ...rateState[kind], ...info, updatedAt: Date.now() },
  };
  for (const listener of rateListeners) listener();
}

export function rateResetAt(info?: RateInfo): number | null {
  if (!info?.reset) return null;
  const now = Date.now();
  return info.reset > 1_000_000_000 ? info.reset * 1000 : now + info.reset * 1000;
}

type QueryValue = string | number | boolean | null | undefined;

interface CallOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  idempotencyKey?: string;
}

interface ApiEnvelope<T> {
  __izi?: number;
  data: T;
  rate?: RateInfo;
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === "object" &&
    value !== null &&
    "message" in value &&
    "code" in value
  );
}

export function normalizeError(raw: unknown): ApiError {
  if (isApiError(raw)) return raw;
  if (typeof raw === "string") {
    return { status: 0, code: "error", message: raw };
  }
  return { status: 0, code: "error", message: "Неизвестная ошибка" };
}

function buildQuery(query?: Record<string, QueryValue>) {
  if (!query) return null;
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    const str = String(value);
    if (str.length === 0) continue;
    result[key] = str;
  }
  return Object.keys(result).length ? result : null;
}

export async function call<T>(
  method: string,
  path: string,
  options: CallOptions = {},
): Promise<T> {
  const kind = rateKindOf(method);
  const waitMs = cooldownUntil[kind] - Date.now();
  if (waitMs > 0) {
    throw {
      status: 429,
      code: "rate_limited_local",
      message: `Лимит запросов API. Повтор через ${Math.ceil(waitMs / 1000)} с.`,
      retry_after: Math.ceil(waitMs / 1000),
    } as ApiError;
  }

  try {
    const result = await invoke<ApiEnvelope<T>>("api_request", {
      method,
      path,
      query: buildQuery(options.query),
      body: options.body ?? null,
      idempotencyKey: options.idempotencyKey ?? null,
    });
    if (result && typeof result === "object" && result.__izi === 1) {
      publishRate(method, result.rate);
      return result.data;
    }
    return result as unknown as T;
  } catch (raw) {
    const error = normalizeError(raw);
    publishRate(method, error.rate);
    if (error.status === 429) {
      const retry =
        error.retry_after && error.retry_after > 0 ? error.retry_after : 30;
      cooldownUntil[kind] = Date.now() + retry * 1000;
      window.dispatchEvent(
        new CustomEvent("app:rate-limited", {
          detail: { retry_after: retry, kind },
        }),
      );
    }
    if (
      error.code === "api_key_missing" ||
      error.code === "public_api_key_invalid" ||
      (error.status === 401 && error.code !== "api_key_format")
    ) {
      unauthorizedHandler?.();
    }
    throw error;
  }
}

export function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface AnalyticsParams {
  from: string;
  to: string;
  metrics?: string;
  sections?: string;
}

export interface MessagePage extends Page<ChatMessage> {}

export const api = {
  hasKey: () => invoke<boolean>("has_key"),
  login: (key: string) => invoke<Me>("login", { key }),
  logout: () => invoke<void>("logout"),

  me: () => call<Me>("GET", "/me"),
  account: () => call<Account>("GET", "/account"),
  publicAvatar: (number: number) =>
    invoke<string | null>("public_avatar", { number }),
  balance: () => call<Balance>("GET", "/balance"),

  tree: () => call<{ items: Category[] }>("GET", "/catalog/tree"),

  products: (params: { cursor?: string; page?: number } = {}) =>
    call<Page<Product>>("GET", "/products", {
      query: { cursor: params.cursor, page: params.page },
    }),
  product: (id: string) => call<Product>("GET", `/products/${id}`),
  updateProduct: (id: string, patch: Record<string, unknown>) =>
    call<Product>("PATCH", `/products/${id}`, { body: patch }),
  setPrice: (id: string, version: number, priceMinor: number) =>
    call<Product>("PUT", `/products/${id}/price`, {
      body: { version, price_minor: priceMinor },
    }),
  setQuantity: (id: string, version: number, quantity: number) =>
    call<Product>("PUT", `/products/${id}/quantity`, {
      body: { version, quantity },
    }),
  publish: (id: string) =>
    call<Product>("POST", `/products/${id}/publish`, { body: {} }),
  unpublish: (id: string) =>
    call<Product>("POST", `/products/${id}/unpublish`, { body: {} }),
  deleteProduct: (id: string) =>
    call<null>("DELETE", `/products/${id}`),

  stock: (id: string, params: { status?: string; q?: string; cursor?: string } = {}) =>
    call<StockPage>("GET", `/products/${id}/stock`, { query: params }),
  addStock: (id: string, items: (string | Record<string, string>)[], onInvalid: "reject" | "skip" = "skip") =>
    call<StockAddResult>("POST", `/products/${id}/stock`, {
      body: { items, on_invalid: onInvalid },
      idempotencyKey: uuid(),
    }),
  deleteStockItem: (id: string, itemId: number) =>
    call<null>("DELETE", `/products/${id}/stock/${itemId}`),
  bulkDeleteStock: (id: string, payload: { ids?: number[]; all?: boolean; q?: string }) =>
    call<{ deleted: number; skipped: number; available: number }>(
      "POST",
      `/products/${id}/stock/bulk-delete`,
      { body: payload },
    ),

  orders: (params: { updated_since?: string; cursor?: string; status?: string } = {}) =>
    call<Page<Order>>("GET", "/orders", { query: params }),
  order: (id: string) => call<Order>("GET", `/orders/${id}`),
  deliver: (id: string, content: string, fields: Record<string, string>) =>
    call<Order>("POST", `/orders/${id}/deliver`, {
      body: {
        content: content.trim() ? content : undefined,
        fields: Object.keys(fields).length ? fields : undefined,
      },
    }),
  cancel: (id: string, reason: string) =>
    call<Order>("POST", `/orders/${id}/cancel`, { body: { reason } }),

  chats: (params: { cursor?: string } = {}) =>
    call<Page<Chat>>("GET", "/chats", { query: params }),
  chat: (id: string) => call<Chat>("GET", `/chats/${id}`),
  messages: (id: string, params: { after_seq?: number; limit?: number; cursor?: string } = {}) =>
    call<MessagePage>("GET", `/chats/${id}/messages`, { query: params }),
  sendMessage: (id: string, text: string, replyToId?: string) =>
    call<ChatMessage>("POST", `/chats/${id}/messages`, {
      body: {
        text,
        reply_to_id: replyToId || undefined,
        client_message_id: uuid(),
      },
      idempotencyKey: uuid(),
    }),
  markRead: (id: string, seq?: number) =>
    call<{ last_read_seq: number; unread_count: number }>(
      "POST",
      `/chats/${id}/read`,
      { body: seq != null ? { seq } : {} },
    ),

  analytics: (params: AnalyticsParams) =>
    call<Analytics>("GET", "/analytics", {
      query: {
        from: params.from,
        to: params.to,
        metrics: params.metrics,
        sections: params.sections,
      },
    }),

  webhook: () => call<Webhook>("GET", "/webhook"),
  setWebhook: (payload: { url: string; events: string[]; enabled: boolean }) =>
    call<Webhook>("PUT", "/webhook", { body: payload }),
  deleteWebhook: () => call<null>("DELETE", "/webhook"),
  pingWebhook: () => call<WebhookPingResult>("POST", "/webhook/ping", { body: {} }),
  deliveries: () => call<Page<Delivery>>("GET", "/webhook/deliveries"),
  delivery: (id: string) => call<DeliveryDetail>("GET", `/webhook/deliveries/${id}`),
  redeliver: (id: string) =>
    call<Delivery>("POST", `/webhook/deliveries/${id}/redeliver`, { body: {} }),
};
