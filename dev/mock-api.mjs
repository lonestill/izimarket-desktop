import http from "node:http";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT || 8787);

const money = (amount_minor, currency = "RUB") => ({ amount_minor, currency });
const now = Date.now();
const iso = (daysAgo = 0, hours = 0) =>
  new Date(now - daysAgo * 86400000 - hours * 3600000).toISOString();
const ymd = (date) => date.toISOString().slice(0, 10);

const me = {
  user_id: "01a13c13-f52d-732e-96df-618fbc9ad6da",
  username: "kiwi_shop",
  key: {
    id: "d19f12d9-1980-4989-9338-bcc02fee49b6",
    name: "Склад на сервере",
    prefix: "izp_HEvQwuEE",
    scopes: [
      "account:read",
      "balance:read",
      "products:read",
      "products:write",
      "stock:read",
      "stock:write",
      "catalog:read",
      "orders:read",
      "orders:write",
      "orders:cancel",
      "analytics:read",
      "chats:read",
      "chats:write",
      "webhooks",
    ],
    expires_at: "2027-01-12T12:00:00+00:00",
    expired: false,
  },
};

const account = {
  id: me.user_id,
  number: 1,
  username: "kiwi_shop",
  custom_title: "Ключи Steam за минуту",
  registered_at: "2026-10-14T12:00:00+00:00",
  avatar: null,
  stats: { products: 6, sales: 128 },
  rating: { average: 4.9, reviews_count: 47 },
};

const balance = {
  balance: money(170000),
  held: money(12900),
  available: money(157100),
  spend_only: money(20000),
  currency: "RUB",
};

const tree = {
  items: [
    {
      id: 1,
      slug: "roblox",
      name: "Roblox",
      subcategories: [
        { id: 1, slug: "gold", name: "Золото", type: "currency", unit_name: "шт." },
        { id: 2, slug: "items", name: "Предметы", type: "stock", unit_name: null },
        { id: 3, slug: "mail", name: "Почты", type: "stock", unit_name: null },
      ],
    },
    {
      id: 2,
      slug: "steam",
      name: "Steam",
      subcategories: [
        { id: 15, slug: "keys", name: "Ключи", type: "stock", unit_name: null },
      ],
    },
  ],
};

const img = (seed, color) => ({
  id: `img-${seed}`,
  url: `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="${color}"/><text x="150" y="160" font-family="sans-serif" font-size="26" fill="#0b1a13" text-anchor="middle">${seed}</text></svg>`,
  )}`,
});

let products = [
  {
    id: "0e330f41-c01d-47f0-b54f-d71e69c35111",
    title: "Золото Roblox, 1000 шт., моментально",
    status: "active",
    version: 6,
    price: money(82000),
    listed_price: money(79000),
    quantity: 450,
    low_stock_threshold: 50,
    min_order_quantity: null,
    subcategory_id: 1,
    deleted: false,
    sales: 12,
    auto_delivery: false,
    delivery_mode: "manual",
    stock_managed: false,
    effective_min_order_quantity: 1,
    needs_update: false,
    rejection_reason: null,
    published_at: iso(20),
    pricing_mode: "deduct",
    shop: { open: true, opens_at: null, closes_at: null, closed_until: null },
    description: "Передача трейдом в течение часа. Онлайн 10:00–23:00 МСК.",
    images: [img("ROBLOX", "#2ee6a0"), img("GOLD", "#3a7d5d")],
    attrs: {},
    parameters: [
      {
        id: "par-1",
        type: "radio",
        title_ru: "Номинал",
        required: true,
        options: [
          { id: "opt-1", label_ru: "1000 шт.", price_delta_minor: 0, is_default: true },
          { id: "opt-2", label_ru: "5000 шт.", price_delta_minor: 316000 },
        ],
      },
    ],
  },
  {
    id: "7b04c4c3-f1a5-42f8-b55e-c207b6df5715",
    title: "Hades — ключ Steam (RU/CIS)",
    status: "active",
    version: 4,
    price: money(129900),
    listed_price: money(129900),
    quantity: 3,
    low_stock_threshold: 5,
    min_order_quantity: null,
    subcategory_id: 15,
    deleted: false,
    sales: 41,
    auto_delivery: true,
    delivery_mode: "seller_api",
    stock_managed: true,
    effective_min_order_quantity: 1,
    needs_update: false,
    rejection_reason: null,
    published_at: iso(30),
    pricing_mode: "deduct",
    shop: { open: true, opens_at: null, closes_at: null, closed_until: null },
    description: "Ключ активируется в Steam. Регион RU/CIS.",
    images: [img("STEAM", "#6b9bff")],
  },
  {
    id: "1b2e6c9a-77d4-4f0e-a1c2-5d9e8b7a6f30",
    title: "Почта Roblox 2019, без почты",
    status: "pending",
    version: 1,
    price: money(54900),
    listed_price: money(54900),
    quantity: 10,
    low_stock_threshold: null,
    min_order_quantity: null,
    subcategory_id: 3,
    deleted: false,
    sales: 0,
    auto_delivery: true,
    delivery_mode: "stock",
    stock_managed: true,
    effective_min_order_quantity: 1,
    needs_update: false,
    rejection_reason: null,
    published_at: null,
    pricing_mode: "deduct",
    shop: { open: true, opens_at: null, closes_at: null, closed_until: null },
    description: "Смена почты на вашу в течение 15 минут.",
    images: [img("MAIL", "#c48cff")],
  },
  {
    id: "3c9d1e52-7a40-4b8f-9e61-0d2f3a4b5c6d",
    title: "Robux 800 через игровой пропуск",
    status: "draft",
    version: 2,
    price: money(9900),
    listed_price: money(9900),
    quantity: 0,
    low_stock_threshold: null,
    min_order_quantity: null,
    subcategory_id: 2,
    deleted: false,
    sales: 0,
    auto_delivery: false,
    delivery_mode: "manual",
    stock_managed: false,
    needs_update: true,
    rejection_reason: null,
    published_at: null,
    shop: { open: true, opens_at: null, closes_at: null, closed_until: null },
    description: "",
    images: [],
  },
  {
    id: "0e6937ea-77cc-4fff-8e5e-3df1fa173296",
    title: "Чит для Rust, приватный",
    status: "hidden",
    version: 9,
    price: money(24900),
    listed_price: money(24900),
    quantity: 7,
    low_stock_threshold: null,
    min_order_quantity: 2,
    subcategory_id: 2,
    deleted: false,
    sales: 3,
    auto_delivery: false,
    delivery_mode: "manual",
    stock_managed: false,
    needs_update: false,
    rejection_reason: null,
    published_at: iso(40),
    shop: { open: false, opens_at: null, closes_at: iso(1), closed_until: iso(-1) },
    images: [img("RUST", "#ffc857")],
  },
  {
    id: "8f7c1d0e-3a52-4c1b-9b3e-2f6a1c0d9e41",
    title: "Steam Wallet 500 ₽ (RU)",
    status: "rejected",
    version: 1,
    price: money(52000),
    listed_price: money(52000),
    quantity: 5,
    low_stock_threshold: null,
    min_order_quantity: null,
    subcategory_id: 15,
    deleted: false,
    sales: 0,
    auto_delivery: true,
    delivery_mode: "stock",
    stock_managed: true,
    needs_update: false,
    rejection_reason: "Товар нарушает правила подкатегории",
    published_at: null,
    shop: { open: true, opens_at: null, closes_at: null, closed_until: null },
    images: [],
  },
];

const orders = [
  {
    id: "01a13c13-f761-7231-92ec-6f80c06ee40b",
    status: "paid",
    product_id: products[1].id,
    title: products[1].title,
    quantity: 1,
    amount: money(129900),
    commission: money(12990),
    seller_amount: money(116910),
    refund: null,
    created_at: iso(0, 2),
    deliver_due_at: iso(-1),
    delivered_at: null,
    confirm_due_at: null,
    closed_at: null,
    buyer: {
      id: "6f0b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d",
      number: 18342,
      username: "kiwi_buyer",
      parameters: { region: "RU", email: "buyer@example.com" },
    },
  },
  {
    id: "0199d8c1-2c55-7d01-9a3e-7f1b2c3d4e5f",
    status: "paid",
    product_id: products[0].id,
    title: products[0].title,
    quantity: 1,
    amount: money(82000),
    commission: money(8200),
    seller_amount: money(73800),
    refund: null,
    created_at: iso(0, 5),
    deliver_due_at: iso(-1),
    delivered_at: null,
    confirm_due_at: null,
    closed_at: null,
    buyer: { id: "b1", number: 9021, username: "roxanne", parameters: { nickname: "Roxanne_777" } },
  },
  {
    id: "01a13c13-f761-7231-92ec-6f80bf741643",
    status: "delivered",
    product_id: products[1].id,
    title: products[1].title,
    quantity: 1,
    amount: money(129900),
    commission: money(12990),
    seller_amount: money(116910),
    refund: null,
    created_at: iso(2),
    deliver_due_at: iso(1),
    delivered_at: iso(2, 1),
    confirm_due_at: iso(-1),
    closed_at: null,
  },
  {
    id: "02b24d24-a872-8342-a3fd-7f91d17ff51c",
    status: "completed",
    product_id: products[0].id,
    title: products[0].title,
    quantity: 2,
    amount: money(164000),
    commission: money(16400),
    seller_amount: money(147600),
    refund: null,
    created_at: iso(3),
    deliver_due_at: iso(2),
    delivered_at: iso(3, 1),
    confirm_due_at: iso(1),
    closed_at: iso(3, 6),
  },
  {
    id: "03c35e35-b983-9453-b4ae-8fa2e28ag62d",
    status: "completed",
    product_id: products[4].id,
    title: products[4].title,
    quantity: 1,
    amount: money(24900),
    commission: money(2490),
    seller_amount: money(22410),
    refund: null,
    created_at: iso(5),
    deliver_due_at: iso(4),
    delivered_at: iso(5, 2),
    confirm_due_at: iso(3),
    closed_at: iso(5, 8),
  },
  {
    id: "04d46f46-c094-a564-c5bf-9ab3f39bh73e",
    status: "cancelled",
    product_id: products[0].id,
    title: products[0].title,
    quantity: 1,
    amount: money(82000),
    commission: money(0),
    seller_amount: money(0),
    refund: money(82000),
    created_at: iso(6),
    deliver_due_at: iso(5),
    delivered_at: null,
    confirm_due_at: null,
    closed_at: iso(6, 1),
  },
  {
    id: "05e57a57-d105-b675-d6c0-abc4a4aci84f",
    status: "completed",
    product_id: products[1].id,
    title: products[1].title,
    quantity: 1,
    amount: money(129900),
    commission: money(12990),
    seller_amount: money(116910),
    refund: null,
    created_at: iso(8),
    deliver_due_at: iso(7),
    delivered_at: iso(8, 1),
    confirm_due_at: iso(6),
    closed_at: iso(8, 4),
  },
];

const chats = [
  {
    id: "0199e0a1-7c2b-7f10-8a11-3c4d5e6f7a8b",
    type: "order",
    created_at: iso(0, 2),
    counterpart: { id: "6f0b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d", number: 18342, username: "kiwi_buyer", verified_seller: false },
    order: { id: orders[0].id, title: products[1].title, role: "seller" },
    last_seq: 7,
    last_read_seq: 5,
    counterpart_last_read_seq: 6,
    unread_count: 2,
    last_message: { id: "m7", seq: 7, type: "text", author: "counterpart", text: "Здравствуйте, когда будет выдача?", created_at: iso(0, 1) },
  },
  {
    id: "0199e0a2-8d3c-7f21-9b22-4d5e6f7a8b9c",
    type: "order",
    created_at: iso(2),
    counterpart: { id: "b1", number: 9021, username: "roxanne", verified_seller: false },
    order: { id: orders[1].id, title: products[0].title, role: "seller" },
    last_seq: 3,
    last_read_seq: 3,
    counterpart_last_read_seq: 2,
    unread_count: 0,
    last_message: { id: "n3", seq: 3, type: "text", author: "me", text: "Выдал, проверьте", created_at: iso(2) },
  },
  {
    id: "0199e0a3-9e4d-7a32-ac33-5e6f7a8b9c0d",
    type: "personal",
    created_at: iso(9),
    counterpart: { id: "c2", number: 4410, username: "steam_dealer", verified_seller: true },
    order: null,
    last_seq: 2,
    last_read_seq: 2,
    counterpart_last_read_seq: 2,
    unread_count: 0,
    last_message: { id: "p2", seq: 2, type: "text", author: "counterpart", text: "Есть ещё ключи, пишите", created_at: iso(9) },
  },
];

let messagesByChat = {
  [chats[0].id]: [
    { id: "m1", seq: 1, type: "text", author: "counterpart", text: "Здравствуйте! Хочу купить ключ.", created_at: iso(0, 3) },
    { id: "m2", seq: 2, type: "text", author: "me", text: "Добрый день, товар в наличии.", created_at: iso(0, 2, 55) },
    { id: "m3", seq: 3, type: "text", author: "counterpart", text: "Оплатил.", created_at: iso(0, 2, 40) },
    { id: "m4", seq: 4, type: "system", author: "system", text: "Покупатель оплатил сделку", created_at: iso(0, 2, 39), system: { type: "order_paid" } },
    { id: "m5", seq: 5, type: "text", author: "me", text: "Сейчас выдам ключ.", created_at: iso(0, 2, 30) },
    { id: "m6", seq: 6, type: "text", author: "counterpart", text: "Спасибо!", created_at: iso(0, 2, 10) },
    { id: "m7", seq: 7, type: "text", author: "counterpart", text: "Здравствуйте, когда будет выдача?", created_at: iso(0, 1) },
  ],
  [chats[1].id]: [
    { id: "n1", seq: 1, type: "text", author: "counterpart", text: "Привет, когда золото?", created_at: iso(2, 3) },
    { id: "n2", seq: 2, type: "text", author: "me", text: "Передаю в игре, 5 минут.", created_at: iso(2, 2) },
    { id: "n3", seq: 3, type: "text", author: "me", text: "Выдал, проверьте", created_at: iso(2) },
  ],
  [chats[2].id]: [
    { id: "p1", seq: 1, type: "text", author: "me", text: "Нужны ключи Hades, 10 шт.", created_at: iso(9, 2) },
    { id: "p2", seq: 2, type: "text", author: "counterpart", text: "Есть ещё ключи, пишите", created_at: iso(9) },
  ],
};

const baseMessages = (chatId) =>
  messagesByChat[chatId].map((message) => ({
    staff_role: null,
    images: [],
    attachments: [],
    reply_to: null,
    automatic: false,
    edited_at: null,
    deleted: false,
    redacted: false,
    withheld: false,
    visibility: "all",
    read_by_counterpart: true,
    client_message_id: null,
    ...message,
  }));

const days = Array.from({ length: 30 }, (_, index) => {
  const date = new Date(now - (29 - index) * 86400000);
  const earned = [0, 0, 8200, 0, 24900, 0, 0, 73800, 12990, 0, 0, 0, 41000, 0, 0, 0, 16400, 0, 9900, 0, 0, 24900, 0, 0, 56700, 0, 0, 129900, 82000, 42000][index] || 0;
  return {
    date: ymd(date),
    earned: money(earned),
    sales: earned ? Math.max(1, Math.round(earned / 40000)) : 0,
    turnover: money(earned ? Math.round(earned * 1.1) : 0),
    average_check: money(earned ? Math.round(earned / Math.max(1, Math.round(earned / 40000))) : 0),
  };
});

const analytics = {
  period: {
    from: ymd(new Date(now - 6 * 86400000)),
    to: ymd(new Date(now)),
    days: 7,
    previous_from: ymd(new Date(now - 13 * 86400000)),
    previous_to: ymd(new Date(now - 7 * 86400000)),
    timezone: "Europe/Moscow",
  },
  metrics: ["earned", "sales", "average_check", "turnover", "commission"],
  sections: ["days", "top_products"],
  current: {
    earned: money(312800),
    sales: 9,
    average_check: money(34755),
    turnover: money(344080),
    commission: money(31280),
  },
  previous: {
    earned: money(214900),
    sales: 6,
    average_check: money(35816),
    turnover: money(236390),
    commission: money(21490),
  },
  days: days.slice(-7),
  top_products: [
    { product_id: products[1].id, title: products[1].title, sales: 4, earned: money(129900) },
    { product_id: products[0].id, title: products[0].title, sales: 3, earned: money(82000) },
    { product_id: products[4].id, title: products[4].title, sales: 1, earned: money(24900) },
  ],
};

let stock = {
  [products[1].id]: [
    { id: 3, status: "available", content: "HADES-7Q2M-K4PX-0003", fields: null, order_id: null, created_at: iso(1), sold_at: null },
    { id: 2, status: "available", content: "HADES-7Q2M-K4PX-0002", fields: null, order_id: null, created_at: iso(1), sold_at: null },
    { id: 1, status: "sold", content: "HADES-7Q2M-K4PX-0001", fields: null, order_id: orders[3].id, created_at: iso(5), sold_at: iso(2) },
  ],
  [products[2].id]: [
    { id: 11, status: "available", content: "kiwi:melon-42", fields: null, order_id: null, created_at: iso(1), sold_at: null },
    { id: 12, status: "available", content: "kiwi:apple-11", fields: null, order_id: null, created_at: iso(1), sold_at: null },
  ],
};

let webhookState = {
  url: "https://hooks.kiwi-shop.example/izimarket",
  events: ["order.created", "product.stock.depleted"],
  enabled: true,
  disabled_reason: null,
  failing_since: null,
  created_at: iso(20),
  updated_at: iso(2),
};

const deliveries = [
  {
    id: "01a13c13-f7cc-735e-b02d-8192d8970e70",
    event_id: "01a13c13-f7cc-735e-b02d-8192d9515a15",
    type: "product.stock.depleted",
    status: "delivered",
    attempts: 2,
    url: webhookState.url,
    occurred_at: iso(0, 3),
    created_at: iso(0, 3),
    last_attempt_at: iso(0, 2),
    next_attempt_at: null,
    delivered_at: iso(0, 2),
    last_attempt: { response_status: 200, duration_ms: 35, failure: null, outcome: null, created_at: iso(0, 2) },
  },
  {
    id: "01a13c13-f7cd-846f-c13e-92a3e9a81f81",
    event_id: "01a13c13-f7cd-846f-c13e-92a3e9b62b26",
    type: "order.created",
    status: "failed",
    attempts: 3,
    url: webhookState.url,
    occurred_at: iso(0, 5),
    created_at: iso(0, 5),
    last_attempt_at: iso(0, 4),
    next_attempt_at: iso(-1),
    delivered_at: null,
    last_attempt: { response_status: 502, duration_ms: 1200, failure: "bad_gateway", outcome: null, created_at: iso(0, 4) },
  },
];

const json = (res, status, payload) => {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "*",
  });
  res.end(body);
};
const ok = (res, data) => json(res, 200, { data, status: true });
const fail = (res, status, code, message, extra = {}) =>
  json(res, status, { status: false, data: { code, message, ...extra } });

const readBody = (req) =>
  new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });

const page = (items, extra = {}) => ({ items, has_next_page: false, next_cursor: null, ...extra });

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = url.pathname.replace(/^\/api\/public\/v1/, "");
  const method = req.method || "GET";
  const body = method === "GET" || method === "DELETE" ? {} : await readBody(req);

  if (!path.startsWith("/")) return fail(res, 404, "not_found", "Не найдено");

  if (path === "/me" && method === "GET") return ok(res, me);
  if (path === "/account" && method === "GET") return ok(res, account);
  if (path === "/balance" && method === "GET") return ok(res, balance);
  if (path === "/catalog/tree" && method === "GET") return ok(res, tree);
  if (path === "/analytics/metrics" && method === "GET")
    return ok(res, {
      metrics: [
        { key: "earned", label: "К получению", group: "money", group_label: "Деньги" },
        { key: "sales", label: "Продажи", group: "orders", group_label: "Заказы" },
      ],
    });
  if (path === "/analytics" && method === "GET") return ok(res, analytics);

  if (path === "/products" && method === "GET") return ok(res, page(products));

  const productMatch = path.match(/^\/products\/([^/]+)$/);
  if (productMatch) {
    const product = products.find((item) => item.id === productMatch[1]);
    if (!product) return fail(res, 404, "product_not_found", "Товар не найден");
    if (method === "GET") return ok(res, product);
    if (method === "PATCH") {
      if (body.version !== product.version)
        return fail(res, 409, "stale_version", "Версия устарела", { current_version: product.version });
      Object.assign(product, body);
      product.version += 1;
      if (product.price && body.price_minor != null) {
        product.price = money(body.price_minor);
        product.listed_price = money(body.price_minor);
      }
      return ok(res, product);
    }
    if (method === "DELETE") {
      products = products.filter((item) => item.id !== product.id);
      res.writeHead(204);
      return res.end();
    }
  }

  const priceMatch = path.match(/^\/products\/([^/]+)\/price$/);
  if (priceMatch && method === "PUT") {
    const product = products.find((item) => item.id === priceMatch[1]);
    if (!product) return fail(res, 404, "product_not_found", "Товар не найден");
    if (body.version !== product.version)
      return fail(res, 409, "stale_version", "Версия устарела");
    product.price = money(body.price_minor);
    product.listed_price = money(body.price_minor);
    product.version += 1;
    return ok(res, product);
  }

  const quantityMatch = path.match(/^\/products\/([^/]+)\/quantity$/);
  if (quantityMatch && method === "PUT") {
    const product = products.find((item) => item.id === quantityMatch[1]);
    if (!product) return fail(res, 404, "product_not_found", "Товар не найден");
    if (product.stock_managed)
      return fail(res, 422, "quantity_managed_by_stock", "Количество считает склад");
    if (body.version !== product.version)
      return fail(res, 409, "stale_version", "Версия устарела");
    product.quantity = body.quantity;
    product.version += 1;
    return ok(res, product);
  }

  const publishMatch = path.match(/^\/products\/([^/]+)\/(publish|unpublish)$/);
  if (publishMatch && method === "POST") {
    const product = products.find((item) => item.id === publishMatch[1]);
    if (!product) return fail(res, 404, "product_not_found", "Товар не найден");
    product.status = publishMatch[2] === "publish" ? "pending" : "draft";
    product.version += 1;
    return ok(res, product);
  }

  const stockMatch = path.match(/^\/products\/([^/]+)\/stock$/);
  if (stockMatch) {
    const id = stockMatch[1];
    const product = products.find((item) => item.id === id);
    if (!product) return fail(res, 404, "product_not_found", "Товар не найден");
    stock[id] = stock[id] || [];
    if (method === "GET") {
      const available = stock[id].filter((item) => item.status === "available");
      const sold = stock[id].filter((item) => item.status === "sold");
      return ok(res, page(available, { available: available.length, sold: sold.length }));
    }
    if (method === "POST") {
      const items = Array.isArray(body.items) ? body.items : [];
      let nextId = Math.max(0, ...stock[id].map((item) => item.id)) + 1;
      let added = 0;
      for (const item of items) {
        if (typeof item === "string" && !item.trim()) continue;
        stock[id].push({
          id: nextId++,
          status: "available",
          content: typeof item === "string" ? item : null,
          fields: typeof item === "object" ? item : null,
          order_id: null,
          created_at: new Date().toISOString(),
          sold_at: null,
        });
        added += 1;
      }
      product.quantity = stock[id].filter((item) => item.status === "available").length;
      return ok(res, { added, available: product.quantity, rejected: [] });
    }
  }

  const stockItemMatch = path.match(/^\/products\/([^/]+)\/stock\/([^/]+)$/);
  if (stockItemMatch && method === "DELETE") {
    const [, id, itemId] = stockItemMatch;
    const item = (stock[id] || []).find((entry) => entry.id === Number(itemId));
    if (!item || item.status !== "available")
      return fail(res, 409, "stock_item_not_available", "Единица недоступна");
    stock[id] = stock[id].filter((entry) => entry.id !== Number(itemId));
    const product = products.find((entry) => entry.id === id);
    if (product) product.quantity = stock[id].filter((entry) => entry.status === "available").length;
    res.writeHead(204);
    return res.end();
  }

  const bulkDeleteMatch = path.match(/^\/products\/([^/]+)\/stock\/bulk-delete$/);
  if (bulkDeleteMatch && method === "POST") {
    const id = bulkDeleteMatch[1];
    if (body.all) {
      const deleted = (stock[id] || []).filter((entry) => entry.status === "available").length;
      stock[id] = (stock[id] || []).filter((entry) => entry.status !== "available");
      return ok(res, { deleted, skipped: 0, available: 0 });
    }
    return ok(res, { deleted: 0, skipped: 0, available: 0 });
  }

  if (path === "/orders" && method === "GET") return ok(res, page(orders));

  const orderMatch = path.match(/^\/orders\/([^/]+)$/);
  if (orderMatch && method === "GET") {
    const order = orders.find((item) => item.id === orderMatch[1]);
    if (!order) return fail(res, 404, "order_not_found", "Сделка не найдена");
    return ok(res, order);
  }

  const deliverMatch = path.match(/^\/orders\/([^/]+)\/(deliver|cancel)$/);
  if (deliverMatch && method === "POST") {
    const order = orders.find((item) => item.id === deliverMatch[1]);
    if (!order) return fail(res, 404, "order_not_found", "Сделка не найдена");
    if (order.status !== "paid")
      return fail(res, 409, "order_state_invalid", "Сделка уже обработана", {
        current_status: order.status,
      });
    if (deliverMatch[2] === "deliver") {
      if (!body.content && (!body.fields || !Object.keys(body.fields).length))
        return fail(res, 422, "validation_failed", "Пустая выдача");
      order.status = "delivered";
      order.delivered_at = new Date().toISOString();
      order.confirm_due_at = new Date(now + 3 * 86400000).toISOString();
      order.fields = body.fields || null;
    } else {
      if (!body.reason || body.reason.trim().length < 3)
        return fail(res, 422, "cancel_reason_required", "Причина обязательна");
      order.status = "cancelled";
      order.refund = order.amount;
      order.seller_amount = money(0);
      order.closed_at = new Date().toISOString();
    }
    return ok(res, order);
  }

  if (path === "/chats" && method === "GET") return ok(res, page(chats));

  const chatMessagesMatch = path.match(/^\/chats\/([^/]+)\/messages$/);
  if (chatMessagesMatch) {
    const id = chatMessagesMatch[1];
    if (!messagesByChat[id]) return fail(res, 404, "chat_not_found", "Чат не найден");
    if (method === "GET") {
      const after = Number(url.searchParams.get("after_seq") || 0);
      const items = baseMessages(id).filter((message) => message.seq > after);
      return ok(res, page(items));
    }
    if (method === "POST") {
      const chat = chats.find((item) => item.id === id);
      const seq = Math.max(...messagesByChat[id].map((message) => message.seq)) + 1;
      const message = {
        id: randomUUID(),
        seq,
        type: "text",
        author: "me",
        staff_role: null,
        text: body.text || "",
        images: [],
        attachments: [],
        reply_to: body.reply_to_id ? { id: body.reply_to_id, seq: seq - 1 } : null,
        automatic: false,
        edited_at: null,
        deleted: false,
        redacted: false,
        withheld: false,
        visibility: "all",
        system: null,
        read_by_counterpart: false,
        client_message_id: body.client_message_id || null,
        created_at: new Date().toISOString(),
      };
      messagesByChat[id].push(message);
      if (chat) {
        chat.last_seq = seq;
        chat.last_message = message;
        chat.last_read_seq = seq;
      }
      return ok(res, message);
    }
  }

  const chatReadMatch = path.match(/^\/chats\/([^/]+)\/read$/);
  if (chatReadMatch && method === "POST") {
    const chat = chats.find((item) => item.id === chatReadMatch[1]);
    if (!chat) return fail(res, 404, "chat_not_found", "Чат не найден");
    chat.last_read_seq = body.seq || chat.last_seq;
    chat.unread_count = 0;
    return ok(res, { last_read_seq: chat.last_read_seq, unread_count: 0 });
  }

  const chatMatch = path.match(/^\/chats\/([^/]+)$/);
  if (chatMatch && method === "GET") {
    const chat = chats.find((item) => item.id === chatMatch[1]);
    if (!chat) return fail(res, 404, "chat_not_found", "Чат не найден");
    return ok(res, chat);
  }

  if (path === "/webhook" && method === "GET") return ok(res, webhookState);
  if (path === "/webhook" && method === "PUT") {
    webhookState = {
      ...webhookState,
      url: body.url ?? webhookState.url,
      events: body.events ?? [],
      enabled: body.enabled ?? true,
      disabled_reason: null,
      failing_since: null,
      updated_at: new Date().toISOString(),
    };
    return ok(res, webhookState);
  }
  if (path === "/webhook" && method === "DELETE") {
    webhookState = { ...webhookState, url: null, events: [], enabled: false };
    res.writeHead(204);
    return res.end();
  }
  if (path === "/webhook/ping" && method === "POST")
    return ok(res, {
      event_id: randomUUID(),
      delivered: true,
      response_status: 200,
      duration_ms: 184,
      failure: null,
      response_body: "ok",
    });
  if (path === "/webhook/deliveries" && method === "GET") return ok(res, page(deliveries));
  const deliveryMatch = path.match(/^\/webhook\/deliveries\/([^/]+)$/);
  if (deliveryMatch && method === "GET") {
    const delivery = deliveries.find((item) => item.id === deliveryMatch[1]);
    if (!delivery) return fail(res, 404, "delivery_not_found", "Доставка не найдена");
    return ok(res, { delivery, event: { id: delivery.event_id, type: delivery.type, data: {} } });
  }
  const redeliverMatch = path.match(/^\/webhook\/deliveries\/([^/]+)\/redeliver$/);
  if (redeliverMatch && method === "POST") {
    const delivery = deliveries.find((item) => item.id === redeliverMatch[1]);
    if (!delivery) return fail(res, 404, "delivery_not_found", "Доставка не найдена");
    const copy = { ...delivery, id: randomUUID(), status: "pending", attempts: 0 };
    deliveries.unshift(copy);
    return ok(res, copy);
  }

  return fail(res, 404, "not_found", `Нет маршрута ${method} ${path}`);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`mock izi.market API on http://127.0.0.1:${PORT}/api/public/v1`);
});
