import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Clock3,
  ReceiptText,
  RefreshCw,
  Search,
} from "lucide-react";
import { api, normalizeError, type ApiError } from "../api";
import { useToast } from "../store";
import { useAppRefresh, useQuery } from "../lib/hooks";
import {
  fmtDate,
  fmtMoney,
  fmtNumber,
  orderStatusMeta,
  plural,
  shortId,
  statusLabel,
} from "../lib/format";
import type { Order } from "../types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  Skeleton,
  TextInput,
} from "../components/ui";
import { PageHeader } from "../components/PageHeader";
import { OrderDrawer } from "../components/OrderDrawer";

const FILTERS = [
  { key: "all", label: "Все" },
  { key: "paid", label: "Оплачены" },
  { key: "delivered", label: "Выданы" },
  { key: "completed", label: "Завершены" },
  { key: "cancelled", label: "Отменены" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

export function Orders() {
  const { toast } = useToast();
  const [items, setItems] = useState<Order[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const loadFirst = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await api.orders();
      setItems(page.items ?? []);
      setNextCursor(page.next_cursor ?? null);
      setHasMore(Boolean(page.has_next_page && page.next_cursor));
    } catch (raw) {
      setError(normalizeError(raw));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFirst();
  }, [loadFirst]);

  useAppRefresh(loadFirst);

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await api.orders({ cursor: nextCursor });
      setItems((prev) => [...prev, ...(page.items ?? [])]);
      setNextCursor(page.next_cursor ?? null);
      setHasMore(Boolean(page.has_next_page && page.next_cursor));
    } catch (raw) {
      toast(normalizeError(raw).message, "error");
    } finally {
      setLoadingMore(false);
    }
  }

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((order) => {
      if (filter !== "all" && order.status !== filter) return false;
      if (!query) return true;
      return (
        order.id.toLowerCase().includes(query) ||
        order.product_id.toLowerCase().includes(query) ||
        (order.title ?? "").toLowerCase().includes(query)
      );
    });
  }, [items, filter, search]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of items) {
      map.set(order.status, (map.get(order.status) ?? 0) + 1);
    }
    return map;
  }, [items]);

  // В сделке API приходит только product_id — названия берём из каталога.
  const catalog = useQuery("products:all", api.products, { ttl: 120_000 });
  const productTitles = useMemo(() => {
    const map = new Map<string, string>();
    for (const product of catalog.data?.items ?? []) {
      map.set(product.id, product.title);
    }
    return map;
  }, [catalog.data]);

  const paidCount = counts.get("paid") ?? 0;
  const selectedOrder = items.find((order) => order.id === selected);

  return (
    <div className="screen">
      <PageHeader
        title="Сделки"
        subtitle={`${fmtNumber(items.length)} ${plural(
          items.length,
          "сделка",
          "сделки",
          "сделок",
        )}${paidCount ? ` · ${paidCount} ждут выдачи` : ""}`}
        actions={
          <IconButton label="Обновить" onClick={loadFirst}>
            <RefreshCw size={15} className={loading ? "spin" : ""} />
          </IconButton>
        }
      />

      {paidCount > 0 && (
        <div className="notice notice--blue">
          <Clock3 size={15} />
          {paidCount} {plural(paidCount, "сделка", "сделки", "сделок")}{" "}
          {plural(paidCount, "оплачена", "оплачены", "оплачены")} и{" "}
          {plural(paidCount, "ждёт", "ждут", "ждут")} выдачи — откройте сделку,
          чтобы выдать товар или отменить её.
        </div>
      )}

      <Card className="table-card">
        <div className="toolbar">
          <div className="search">
            <Search size={15} />
            <TextInput
              placeholder="ID сделки или товара"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="segmented segmented--sm">
            {FILTERS.map((item) => (
              <button
                key={item.key}
                className={filter === item.key ? "is-active" : ""}
                onClick={() => setFilter(item.key)}
              >
                {item.label}
                {item.key !== "all" && counts.get(item.key) ? (
                  <span className="seg-count">{counts.get(item.key)}</span>
                ) : null}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <EmptyState
            title="Не удалось загрузить сделки"
            text={error.message}
            action={
              <Button variant="primary" onClick={loadFirst}>
                Повторить
              </Button>
            }
          />
        ) : loading && items.length === 0 ? (
          <div className="stack stack--pad">
            {[0, 1, 2, 3].map((row) => (
              <Skeleton key={row} height={46} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<ReceiptText size={22} />}
            title={items.length ? "Ничего не найдено" : "Сделок пока нет"}
            text={
              items.length
                ? "Смените фильтр или поисковый запрос."
                : "Новые продажи появятся здесь автоматически."
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Сделка</th>
                  <th>Товар</th>
                  <th className="num">Сумма</th>
                  <th className="num">К выплате</th>
                  <th>Статус</th>
                  <th>Создана</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => {
                  const meta = statusLabel(orderStatusMeta, order.status);
                  const title =
                    order.title ??
                    order.product?.title ??
                    productTitles.get(order.product_id) ??
                    `Товар ${shortId(order.product_id)}`;
                  return (
                    <tr
                      key={order.id}
                      className="row-click"
                      onClick={() => setSelected(order.id)}
                    >
                      <td>
                        <div className="cell-title mono">
                          {shortId(order.id, 10)}
                        </div>
                        <div className="cell-sub">{order.quantity} шт</div>
                      </td>
                      <td>
                        <div className="cell-title" title={title}>
                          {title}
                        </div>
                        <div className="cell-sub mono">
                          {shortId(order.product_id)}
                        </div>
                      </td>
                      <td className="num">
                        {fmtMoney(order.amount, { compact: true })}
                      </td>
                      <td className="num green">
                        {fmtMoney(order.seller_amount, { compact: true })}
                      </td>
                      <td>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="muted-sm">{fmtDate(order.created_at, "short")}</td>
                      <td className="chevron">
                        <ChevronRight size={15} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {hasMore && (
          <div className="table-foot">
            <Button variant="ghost" onClick={loadMore} loading={loadingMore}>
              Загрузить ещё
            </Button>
          </div>
        )}
      </Card>

      <OrderDrawer
        orderId={selected}
        fallback={selectedOrder}
        productTitle={
          selectedOrder
            ? productTitles.get(selectedOrder.product_id)
            : undefined
        }
        onClose={() => setSelected(null)}
        onChanged={loadFirst}
      />
    </div>
  );
}
