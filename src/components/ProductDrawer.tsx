import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  ExternalLink,
  PackagePlus,
  RefreshCw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { api, normalizeError } from "../api";
import { useSession, useToast } from "../store";
import { useQuery } from "../lib/hooks";
import {
  deliveryModeLabels,
  fmtDate,
  fmtMinorToInput,
  fmtMoney,
  fmtNumber,
  fmtRelative,
  parseMoneyToMinor,
  productStatusMeta,
  shortId,
  statusLabel,
} from "../lib/format";
import { absoluteIziUrl, safeExternalUrl } from "../lib/urls";
import {
  Badge,
  Button,
  ConfirmDialog,
  CopyButton,
  Drawer,
  Field,
  IconButton,
  Skeleton,
  TextArea,
  TextInput,
} from "./ui";

const absoluteUrl = absoluteIziUrl;

export function ProductDrawer({
  productId,
  subcategoryName,
  onClose,
  onChanged,
}: {
  productId: string | null;
  subcategoryName?: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const { me } = useSession();
  const open = Boolean(productId);
  const scopes = me?.key?.scopes ?? [];
  const canWrite = scopes.includes("products:write");
  const canStock = scopes.includes("stock:write");
  const detail = useQuery(
    open && productId ? `product:${productId}` : null,
    () => api.product(productId as string),
    { ttl: 8_000 },
  );
  const product = detail.data;

  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("");
  const [minOrder, setMinOrder] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [stockOpen, setStockOpen] = useState(false);

  useEffect(() => {
    if (!product) return;
    setTitle(product.title);
    setPrice(
      fmtMinorToInput(
        product.listed_price?.amount_minor ?? product.price.amount_minor,
      ),
    );
    setQuantity(String(product.quantity));
    setMinOrder(
      product.min_order_quantity == null
        ? ""
        : String(product.min_order_quantity),
    );
    setError(null);
    setStockOpen(false);
  }, [product?.id, product?.version]); // eslint-disable-line react-hooks/exhaustive-deps

  const meta = statusLabel(productStatusMeta, product?.status);
  const listedMinor =
    product?.listed_price?.amount_minor ?? product?.price.amount_minor ?? null;
  const priceMinor = parseMoneyToMinor(price);
  const quantityNumber = Number(quantity);
  const minOrderNumber = minOrder.trim() ? Number(minOrder) : null;

  const dirty =
    Boolean(product) &&
    (title.trim() !== product!.title ||
      (priceMinor != null && priceMinor !== listedMinor) ||
      (!product!.stock_managed &&
        Number.isFinite(quantityNumber) &&
        quantityNumber !== product!.quantity) ||
      (minOrderNumber ?? null) !== (product!.min_order_quantity ?? null));

  async function save() {
    if (!product) return;
    setError(null);
    if (!title.trim()) {
      setError("Название не может быть пустым");
      return;
    }
    if (priceMinor == null) {
      setError("Проверьте цену");
      return;
    }
    if (!product.stock_managed && (!Number.isInteger(quantityNumber) || quantityNumber < 0)) {
      setError("Количество должно быть целым неотрицательным числом");
      return;
    }
    const patch: Record<string, unknown> = { version: product.version };
    if (title.trim() !== product.title) patch.title = title.trim();
    if (priceMinor !== listedMinor) patch.price_minor = priceMinor;
    if (!product.stock_managed && quantityNumber !== product.quantity) {
      patch.quantity = quantityNumber;
    }
    if ((minOrderNumber ?? null) !== (product.min_order_quantity ?? null)) {
      patch.min_order_quantity = minOrderNumber;
    }
    if (Object.keys(patch).length === 1) return;

    setBusy("save");
    try {
      await api.updateProduct(product.id, patch);
      toast("Товар сохранён", "success");
      detail.refetch();
      onChanged();
    } catch (raw) {
      const err = normalizeError(raw);
      setError(
        err.code === "stale_version"
          ? "Товар изменился в другом месте — данные перечитаны, повторите правку."
          : err.message,
      );
      if (err.code === "stale_version") detail.refetch();
      toast(err.message, "error");
    } finally {
      setBusy(null);
    }
  }

  async function togglePublish() {
    if (!product) return;
    const publish = product.status !== "active" && product.status !== "pending";
    setBusy("publish");
    try {
      if (publish) await api.publish(product.id);
      else await api.unpublish(product.id);
      toast(publish ? "Товар отправлен в продажу" : "Товар снят с продажи", "success");
      detail.refetch();
      onChanged();
    } catch (raw) {
      toast(normalizeError(raw).message, "error");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!product) return;
    setBusy("delete");
    try {
      await api.deleteProduct(product.id);
      toast("Товар удалён", "success");
      setConfirmDelete(false);
      onChanged();
      onClose();
    } catch (raw) {
      toast(normalizeError(raw).message, "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        width={600}
        title={
          <span className="drawer-title">
            {product?.title ?? "Товар"}
            {product && <Badge tone={meta.tone}>{meta.label}</Badge>}
          </span>
        }
        subtitle={
          product && (
            <span className="drawer-sub">
              <span className="mono">{shortId(product.id, 12)}</span>
              <CopyButton value={product.id} label="Скопировать ID товара" />
              {product.url && (
                <button
                  className="link-btn"
                  onClick={() => {
                    const target = safeExternalUrl(product.url);
                    if (!target) {
                      toast("Ссылка ведёт за пределы izi.market", "error");
                      return;
                    }
                    openUrl(target).catch(() => undefined);
                  }}
                >
                  <ExternalLink size={13} /> На сайте
                </button>
              )}
            </span>
          )
        }
        footer={
          product && (
            <>
              <Button
                variant="subtle"
                size="sm"
                icon={<Trash2 size={14} />}
                onClick={() => setConfirmDelete(true)}
                className="footer-danger"
                disabled={!canWrite}
                title={
                  canWrite ? undefined : "Нужен ключ с правом products:write"
                }
              >
                Удалить
              </Button>
              <div className="flex-1" />
              <Button
                variant="ghost"
                onClick={togglePublish}
                loading={busy === "publish"}
                disabled={!canWrite}
                title={
                  canWrite ? undefined : "Нужен ключ с правом products:write"
                }
                icon={
                  product.status === "active" || product.status === "pending" ? (
                    <X size={14} />
                  ) : (
                    <Send size={14} />
                  )
                }
              >
                {product.status === "active" || product.status === "pending"
                  ? "Снять"
                  : "Опубликовать"}
              </Button>
              <Button
                variant="primary"
                onClick={save}
                loading={busy === "save"}
                disabled={!dirty || !canWrite}
                title={
                  canWrite ? undefined : "Нужен ключ с правом products:write"
                }
              >
                Сохранить
              </Button>
            </>
          )
        }
      >
        {!open ? null : detail.loading && !product ? (
          <div className="stack">
            <Skeleton height={22} />
            <Skeleton height={70} />
            <Skeleton height={70} />
          </div>
        ) : detail.error ? (
          <div className="notice notice--red">{detail.error.message}</div>
        ) : product ? (
          <div className="drawer-content">
            {(product.rejection_reason ||
              product.needs_update ||
              product.hidden_by_verification ||
              product.hidden_by_sales_restriction) && (
              <div className="notice notice--yellow">
                <AlertTriangle size={15} />
                <div>
                  {product.rejection_reason && (
                    <div>Причина отклонения: {product.rejection_reason}</div>
                  )}
                  {product.needs_update && <div>Товар требует обновления.</div>}
                  {product.hidden_by_verification && (
                    <div>Скрыт до верификации продавца.</div>
                  )}
                  {product.hidden_by_sales_restriction && (
                    <div>Скрыт из-за ограничения продаж.</div>
                  )}
                </div>
              </div>
            )}

            {!canWrite && (
              <div className="notice notice--yellow">
                <AlertTriangle size={15} />
                Ключ без права products:write — карточка только для чтения.
                Выпустите ключ с этим правом, чтобы менять товары.
              </div>
            )}

            <div className="form-grid">
              <Field label="Название" className="span-2">
                <TextInput
                  value={title}
                  disabled={!canWrite}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </Field>
              <Field
                label="Цена, ₽"
                hint={
                  product.listed_price &&
                  product.listed_price.amount_minor !== product.price.amount_minor
                    ? `Покупатель платит ${fmtMoney(product.price)}`
                    : undefined
                }
              >
                <TextInput
                  value={price}
                  inputMode="decimal"
                  disabled={!canWrite}
                  onChange={(event) => setPrice(event.target.value)}
                />
              </Field>
              <Field
                label="Количество"
                hint={
                  product.stock_managed
                    ? "Считается складом"
                    : `Продано: ${fmtNumber(product.sales)}`
                }
              >
                <TextInput
                  value={quantity}
                  inputMode="numeric"
                  disabled={product.stock_managed || !canWrite}
                  onChange={(event) => setQuantity(event.target.value)}
                />
              </Field>
              <Field label="Минимум к покупке" hint="Пусто — минимум подкатегории">
                <TextInput
                  value={minOrder}
                  inputMode="numeric"
                  disabled={!canWrite}
                  onChange={(event) => setMinOrder(event.target.value)}
                />
              </Field>
              <Field
                label="Подкатегория"
                hint={`Выдача: ${
                  deliveryModeLabels[product.delivery_mode] ??
                  product.delivery_mode
                }`}
              >
                <div className="readonly-input">
                  {subcategoryName ?? `#${product.subcategory_id}`}
                </div>
              </Field>
            </div>

            {error && <div className="notice notice--red">{error}</div>}

            {product.description && (
              <div className="drawer-block">
                <div className="drawer-block__title">Описание</div>
                <p className="drawer-text">{product.description}</p>
              </div>
            )}

            {product.images && product.images.length > 0 && (
              <div className="drawer-block">
                <div className="drawer-block__title">Картинки</div>
                <div className="image-row">
                  {product.images.map((image) => (
                    <img
                      key={image.id}
                      src={absoluteUrl(image.thumb_url ?? image.url)}
                      alt=""
                      loading="lazy"
                    />
                  ))}
                </div>
              </div>
            )}

            {product.parameters && product.parameters.length > 0 && (
              <div className="drawer-block">
                <div className="drawer-block__title">Параметры лота</div>
                <div className="chip-row">
                  {product.parameters.map((parameter, index) => (
                    <span className="chip" key={parameter.id ?? index}>
                      {parameter.title_ru ??
                        parameter.title_en ??
                        parameter.type}
                      {parameter.required ? " *" : ""}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="drawer-block">
              <div className="drawer-block__title">Служебное</div>
              <dl className="kv">
                <dt>Версия</dt>
                <dd className="mono">{product.version}</dd>
                <dt>Статус</dt>
                <dd>{meta.label}</dd>
                <dt>Опубликован</dt>
                <dd>{fmtDate(product.published_at)}</dd>
                <dt>Магазин</dt>
                <dd>{product.shop?.open ? "Открыт" : "Закрыт"}</dd>
                <dt>Продажи</dt>
                <dd>{fmtNumber(product.sales)}</dd>
              </dl>
            </div>

            <div className="drawer-block">
              <button
                className="collapse-head"
                onClick={() => setStockOpen((value) => !value)}
              >
                <span>
                  <Boxes size={15} /> Склад автовыдачи
                </span>
                <span className="muted-sm">
                  {product.stock_managed
                    ? `${fmtNumber(product.quantity)} свободно`
                    : "открыть"}
                </span>
              </button>
              {stockOpen && (
                <StockPanel
                  productId={product.id}
                  onChanged={onChanged}
                  readOnly={!canStock}
                />
              )}
            </div>

            {product.group_id && (
              <div className="muted-sm">
                Входит в группу {shortId(product.group_id)}
              </div>
            )}
          </div>
        ) : null}
      </Drawer>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Удалить товар?"
        text="Товар пропадёт из списка и с витрины. Существующие сделки продолжат свой путь."
        confirmLabel="Удалить"
        danger
        busy={busy === "delete"}
        onConfirm={remove}
      />
    </>
  );
}

function StockPanel({
  productId,
  onChanged,
  readOnly,
}: {
  productId: string;
  onChanged: () => void;
  readOnly: boolean;
}) {
  const { toast } = useToast();
  const stock = useQuery(
    `stock:${productId}`,
    () => api.stock(productId, { status: "available" }),
    { ttl: 5_000 },
  );
  const [raw, setRaw] = useState("");
  const [mode, setMode] = useState<"skip" | "reject">("skip");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const items = stock.data?.items ?? [];

  async function add() {
    const lines = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (!lines.length) return;
    setBusy("add");
    try {
      const result = await api.addStock(productId, lines, mode);
      toast(
        `Добавлено ${result.added}${
          result.rejected?.length
            ? `, отклонено ${result.rejected.length}`
            : ""
        }`,
        "success",
      );
      setRaw("");
      stock.refetch();
      onChanged();
    } catch (raw) {
      toast(normalizeError(raw).message, "error");
    } finally {
      setBusy(null);
    }
  }

  async function removeItem(id: number) {
    setBusy(`del:${id}`);
    try {
      await api.deleteStockItem(productId, id);
      toast("Единица удалена", "success");
      stock.refetch();
      onChanged();
    } catch (raw) {
      toast(normalizeError(raw).message, "error");
    } finally {
      setBusy(null);
    }
  }

  async function removeAll() {
    setBusy("all");
    try {
      const result = await api.bulkDeleteStock(productId, { all: true });
      toast(`Удалено ${result.deleted}`, "success");
      setConfirmAll(false);
      stock.refetch();
      onChanged();
    } catch (raw) {
      toast(normalizeError(raw).message, "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="stock-panel">
      <div className="stock-summary">
        <span>
          Свободно: <strong>{fmtNumber(stock.data?.available ?? items.length)}</strong>
        </span>
        {stock.data?.sold != null && (
          <span className="muted-sm">Выдано: {fmtNumber(stock.data.sold)}</span>
        )}
        <div className="flex-1" />
        <IconButton label="Обновить склад" onClick={stock.refetch}>
          <RefreshCw size={14} className={stock.loading ? "spin" : ""} />
        </IconButton>
      </div>

      {readOnly && (
        <div className="notice notice--yellow">
          Ключ без права stock:write — склад только для чтения.
        </div>
      )}

      <TextArea
        rows={4}
        placeholder={"Одна единица на строку\nlogin:password или код"}
        value={raw}
        onChange={(event) => setRaw(event.target.value)}
        disabled={readOnly}
      />
      <div className="inline-actions">
        <select
          className="input select select--sm"
          value={mode}
          disabled={readOnly}
          onChange={(event) => setMode(event.target.value as "skip" | "reject")}
        >
          <option value="skip">Пропускать ошибочные</option>
          <option value="reject">Отклонять всю пачку</option>
        </select>
        <div className="flex-1" />
        <Button
          size="sm"
          variant="primary"
          icon={<PackagePlus size={14} />}
          loading={busy === "add"}
          disabled={!raw.trim() || readOnly}
          onClick={add}
        >
          Добавить
        </Button>
      </div>

      {stock.error && (
        <div className="notice notice--red">{stock.error.message}</div>
      )}

      {items.length > 0 && (
        <>
          <div className="stock-list">
            {items.map((item) => (
              <div className="stock-item" key={item.id}>
                <span className="stock-item__id">#{item.id}</span>
                <span className="stock-item__content mono" title={item.content ?? ""}>
                  {item.content ?? JSON.stringify(item.fields)}
                </span>
                <span className="muted-sm">{fmtRelative(item.created_at)}</span>
                <IconButton
                  label="Удалить единицу"
                  onClick={() => removeItem(item.id)}
                  disabled={busy === `del:${item.id}` || readOnly}
                >
                  <Trash2 size={13} />
                </IconButton>
              </div>
            ))}
          </div>
          <div className="inline-actions">
            <span className="muted-sm">
              Показано {Math.min(items.length, 100)} из {items.length}
            </span>
            <div className="flex-1" />
            <Button
              variant="subtle"
              size="sm"
              onClick={() => setConfirmAll(true)}
              disabled={readOnly}
            >
              Удалить всё
            </Button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmAll}
        onClose={() => setConfirmAll(false)}
        title="Удалить все свободные единицы?"
        text="Будут удалены все единицы, ещё не выданные покупателям."
        confirmLabel="Удалить всё"
        danger
        busy={busy === "all"}
        onConfirm={removeAll}
      />
    </div>
  );
}
