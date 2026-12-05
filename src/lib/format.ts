import type { Money } from "../types";

export type Tone = "green" | "yellow" | "red" | "gray" | "blue" | "purple";

export function fmtMoney(
  money: Money | null | undefined,
  options: { compact?: boolean; signed?: boolean } = {},
): string {
  if (!money || typeof money.amount_minor !== "number") return "—";
  const value = money.amount_minor / 100;
  const hasFraction = Math.abs(value % 1) > 0.0001;
  const formatter = new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: money.currency || "RUB",
    minimumFractionDigits: options.compact && !hasFraction ? 0 : 2,
    maximumFractionDigits: options.compact && !hasFraction ? 0 : 2,
  });
  const text = formatter.format(value);
  return options.signed && value > 0 ? `+${text}` : text;
}

export function fmtNumber(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("ru-RU").format(value);
}

export function fmtDate(
  iso: string | null | undefined,
  style: "date" | "time" | "datetime" | "short" = "datetime",
): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  if (style === "date") {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date);
  }
  if (style === "time") {
    return new Intl.DateTimeFormat("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }
  if (style === "short") {
    return new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function fmtRelative(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return "только что";
  if (minutes < 60) return `${minutes} мин назад`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ч назад`;
  const days = Math.round(hours / 24);
  if (days === 1) return "вчера";
  if (days < 7) return `${days} дн назад`;
  return fmtDate(iso, "short");
}

export function fmtMinorToInput(minor: number | null | undefined): string {
  if (minor == null) return "";
  return (minor / 100).toFixed(2);
}

export function parseMoneyToMinor(input: string): number | null {
  const cleaned = input.replace(/\s|₽/g, "").replace(",", ".");
  if (!cleaned) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

export function fmtDuration(ms: number | null | undefined): string {
  if (ms == null) return "—";
  if (ms < 1000) return `${ms} мс`;
  return `${(ms / 1000).toFixed(1)} с`;
}

export const productStatusMeta: Record<
  string,
  { label: string; tone: Tone }
> = {
  active: { label: "В продаже", tone: "green" },
  pending: { label: "На модерации", tone: "yellow" },
  draft: { label: "Черновик", tone: "gray" },
  hidden: { label: "Снят", tone: "gray" },
  rejected: { label: "Отклонён", tone: "red" },
  blocked: { label: "Заблокирован", tone: "red" },
  deleted: { label: "Удалён", tone: "red" },
};

export const orderStatusMeta: Record<string, { label: string; tone: Tone }> = {
  paid: { label: "Оплачена", tone: "blue" },
  delivered: { label: "Выдана", tone: "yellow" },
  completed: { label: "Завершена", tone: "green" },
  cancelled: { label: "Отменена", tone: "gray" },
  refunded: { label: "Возврат", tone: "purple" },
  dispute: { label: "Спор", tone: "red" },
  pending: { label: "Ожидает", tone: "yellow" },
  closed: { label: "Закрыта", tone: "gray" },
};

export const deliveryStatusMeta: Record<string, { label: string; tone: Tone }> =
  {
    pending: { label: "В очереди", tone: "yellow" },
    sent: { label: "Отправляется", tone: "blue" },
    delivered: { label: "Доставлено", tone: "green" },
    failed: { label: "Повтор", tone: "yellow" },
    dead: { label: "Не доставлено", tone: "red" },
  };

export const deliveryModeLabels: Record<string, string> = {
  manual: "Вручную",
  auto: "Автовыдача",
  stock: "Со склада",
  seller_api: "API продавца",
  api: "API продавца",
};

export function statusLabel(
  map: Record<string, { label: string; tone: Tone }>,
  status: string | null | undefined,
): { label: string; tone: Tone } {
  if (!status) return { label: "—", tone: "gray" };
  return map[status] ?? { label: status, tone: "gray" };
}

export function shortId(id: string | null | undefined, length = 8): string {
  if (!id) return "—";
  return id.length > length ? `${id.slice(0, length)}…` : id;
}

export function plural(count: number, one: string, few: string, many: string) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function ymd(date: Date): string {
  const z = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${z(date.getMonth() + 1)}-${z(date.getDate())}`;
}

export function periodRange(days: number): { from: string; to: string } {
  const now = new Date();
  const from = new Date(now.getTime() - days * 86_400_000);
  return { from: ymd(from), to: ymd(now) };
}
