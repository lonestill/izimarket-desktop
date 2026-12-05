import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { api, normalizeError, type ApiError } from "../api";
import { useAppRefresh, useQuery } from "../lib/hooks";
import {
  deliveryModeLabels,
  fmtMoney,
  fmtNumber,
  plural,
  productStatusMeta,
  shortId,
  statusLabel,
} from "../lib/format";
import type { Product } from "../types";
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
import { ProductDrawer } from "../components/ProductDrawer";
import { useToast } from "../store";

const FILTERS = [
  { key: "all", label: "Все" },
  { key: "active", label: "В продаже" },
  { key: "pending", label: "Модерация" },
  { key: "draft", label: "Черновики" },
  { key: "hidden", label: "Снятые" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

export function Products() {
  const { toast } = useToast();
  const [items, setItems] = useState<Product[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [selected, setSelected] = useState<string | null>(null);

  const tree = useQuery("tree", api.tree, { ttl: 600_000 });

  const subcategories = useMemo(() => {
    const map = new Map<
      number,
      { name: string; type: string; category: string }
    >();
    for (const category of tree.data?.items ?? []) {
      for (const sub of category.subcategories ?? []) {
        map.set(sub.id, {
          name: sub.name,
          type: sub.type,
          category: category.name,
        });
      }
    }
    return map;
  }, [tree.data]);

  const loadFirst = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await api.products();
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
      const page = await api.products({ cursor: nextCursor });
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
    return items.filter((product) => {
      if (filter !== "all" && product.status !== filter) return false;
      if (!query) return true;
      return (
        product.title.toLowerCase().includes(query) ||
        product.id.toLowerCase().includes(query)
      );
    });
  }, [items, search, filter]);

  const pendingCount = items.filter(
    (product) => product.status === "pending",
  ).length;
  const rejectedCount = items.filter(
    (product) => product.status === "rejected",
  ).length;

  const selectedProduct = items.find((product) => product.id === selected);

  return (
    <div className="screen">
      <PageHeader
        title="Товары"
        subtitle={`${fmtNumber(items.length)} ${plural(
          items.length,
          "товар",
          "товара",
          "товаров",
        )}${pendingCount ? ` · ${pendingCount} на модерации` : ""}`}
        actions={
          <IconButton label="Обновить" onClick={loadFirst}>
            <RefreshCw size={15} className={loading ? "spin" : ""} />
          </IconButton>
        }
      />

      {rejectedCount > 0 && (
        <div className="notice notice--yellow">
          <ShieldAlert size={15} />
          {rejectedCount}{" "}
          {plural(
            rejectedCount,
            "товар отклонён",
            "товара отклонены",
            "товаров отклонены",
          )}{" "}
          модерацией — откройте карточку, чтобы увидеть причину.
        </div>
      )}

      <Card className="table-card">
        <div className="toolbar">
          <div className="search">
            <Search size={15} />
            <TextInput
              placeholder="Название или ID товара"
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
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <EmptyState
            title="Не удалось загрузить товары"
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
            icon={<Package size={22} />}
            title={items.length ? "Ничего не найдено" : "Товаров пока нет"}
            text={
              items.length
                ? "Попробуйте другой запрос или фильтр."
                : "Выставите первый товар через кабинет или API."
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Товар</th>
                  <th>Статус</th>
                  <th className="num">Цена</th>
                  <th className="num">Кол-во</th>
                  <th className="num">Продажи</th>
                  <th>Выдача</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => {
                  const meta = statusLabel(productStatusMeta, product.status);
                  const sub = subcategories.get(product.subcategory_id);
                  return (
                    <tr
                      key={product.id}
                      onClick={() => setSelected(product.id)}
                      className="row-click"
                    >
                      <td>
                        <div className="cell-title" title={product.title}>
                          {product.title}
                        </div>
                        <div className="cell-sub mono">
                          {sub?.name ?? `#${product.subcategory_id}`} ·{" "}
                          {shortId(product.id)}
                        </div>
                      </td>
                      <td>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="num">
                        {fmtMoney(product.price, { compact: true })}
                      </td>
                      <td className="num">
                        <span
                          className={
                            product.quantity <= 0 ? "text-red" : undefined
                          }
                        >
                          {fmtNumber(product.quantity)}
                        </span>
                      </td>
                      <td className="num muted">{fmtNumber(product.sales)}</td>
                      <td className="muted-sm">
                        {deliveryModeLabels[product.delivery_mode] ??
                          product.delivery_mode}
                      </td>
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

      <ProductDrawer
        productId={selected}
        subcategoryName={
          selectedProduct
            ? subcategories.get(selectedProduct.subcategory_id)?.name
            : undefined
        }
        onClose={() => setSelected(null)}
        onChanged={loadFirst}
      />
    </div>
  );
}
