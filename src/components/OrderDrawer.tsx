import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  PackageCheck,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { api, normalizeError } from "../api";
import { useSession, useToast } from "../store";
import { useQuery } from "../lib/hooks";
import {
  fmtDate,
  fmtMoney,
  fmtNumber,
  orderStatusMeta,
  shortId,
  statusLabel,
} from "../lib/format";
import type { Order } from "../types";
import {
  Badge,
  Button,
  CopyButton,
  Drawer,
  Field,
  IconButton,
  Modal,
  Skeleton,
  TextArea,
  TextInput,
} from "./ui";

interface FieldRow {
  key: string;
  value: string;
}

export function OrderDrawer({
  orderId,
  fallback,
  productTitle,
  onClose,
  onChanged,
}: {
  orderId: string | null;
  fallback?: Order;
  productTitle?: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const { me } = useSession();
  const open = Boolean(orderId);
  const query = useQuery(
    open && orderId ? `order:${orderId}` : null,
    () => api.order(orderId as string),
    { ttl: 5_000 },
  );
  const order = query.data ?? (fallback?.id === orderId ? fallback : undefined);
  const meta = statusLabel(orderStatusMeta, order?.status);

  const [deliverOpen, setDeliverOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);

  const [content, setContent] = useState("");
  const [rows, setRows] = useState<FieldRow[]>([{ key: "", value: "" }]);
  const [deliverError, setDeliverError] = useState<string | null>(null);

  const [reason, setReason] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    setContent("");
    setRows([{ key: "", value: "" }]);
    setReason("");
    setDeliverError(null);
    setCancelError(null);
    setShowJson(false);
    setDeliverOpen(false);
    setCancelOpen(false);
  }, [orderId]);

  const fields = useMemo(() => {
    const result: Record<string, string> = {};
    for (const row of rows) {
      const key = row.key.trim();
      if (key) result[key] = row.value;
    }
    return result;
  }, [rows]);

  async function deliver() {
    if (!order) return;
    setDeliverError(null);
    if (!content.trim() && Object.keys(fields).length === 0) {
      setDeliverError("Заполните текст выдачи или хотя бы одно поле");
      return;
    }
    setBusy("deliver");
    try {
      await api.deliver(order.id, content, fields);
      toast("Сделка отмечена как выданная", "success");
      setDeliverOpen(false);
      query.refetch();
      onChanged();
    } catch (raw) {
      const error = normalizeError(raw);
      setDeliverError(error.message);
    } finally {
      setBusy(null);
    }
  }

  async function cancel() {
    if (!order) return;
    setCancelError(null);
    if (reason.trim().length < 3) {
      setCancelError("Причина должна быть не короче 3 символов");
      return;
    }
    setBusy("cancel");
    try {
      await api.cancel(order.id, reason.trim());
      toast("Сделка отменена, деньги вернутся покупателю", "success");
      setCancelOpen(false);
      query.refetch();
      onChanged();
    } catch (raw) {
      setCancelError(normalizeError(raw).message);
    } finally {
      setBusy(null);
    }
  }

  const buyerParams = order?.buyer?.parameters;
  const canAct = order?.status === "paid";
  const scopes = me?.key?.scopes ?? [];
  const canDeliver = scopes.includes("orders:write");
  const canCancel = scopes.includes("orders:cancel");

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        width={580}
        title={
          <span className="drawer-title">
            Сделка {order ? shortId(order.id, 10) : ""}
            {order && <Badge tone={meta.tone}>{meta.label}</Badge>}
          </span>
        }
        subtitle={
          order && (
            <span className="drawer-sub">
              <span className="mono">{order.id}</span>
              <CopyButton value={order.id} label="Скопировать ID сделки" />
            </span>
          )
        }
        footer={
          order && (
            <>
              {canAct ? (
                <>
                  <Button
                    variant="ghost"
                    icon={<XCircle size={14} />}
                    onClick={() => setCancelOpen(true)}
                    disabled={!canCancel}
                    title={
                      canCancel
                        ? undefined
                        : "Нужен ключ с правом orders:cancel"
                    }
                  >
                    Отменить
                  </Button>
                  <div className="flex-1" />
                  <Button
                    variant="primary"
                    icon={<PackageCheck size={15} />}
                    onClick={() => setDeliverOpen(true)}
                    disabled={!canDeliver}
                    title={
                      canDeliver
                        ? undefined
                        : "Нужен ключ с правом orders:write"
                    }
                  >
                    Выдать сделку
                  </Button>
                </>
              ) : (
                <span className="muted-sm">
                  {order.status === "delivered"
                    ? "Выдана — ждём подтверждения покупателя."
                    : "Действий по этой сделке нет."}
                </span>
              )}
            </>
          )
        }
      >
        {!open ? null : query.loading && !order ? (
          <div className="stack">
            <Skeleton height={60} />
            <Skeleton height={100} />
          </div>
        ) : query.error && !order ? (
          <div className="notice notice--red">{query.error.message}</div>
        ) : order ? (
          <div className="drawer-content">
            {canAct && (!canDeliver || !canCancel) && (
              <div className="notice notice--yellow">
                <AlertTriangle size={15} />
                <div>
                  {!canDeliver && !canCancel
                    ? "Ключ только для чтения: нет прав orders:write и orders:cancel. Выдать или отменить сделку нельзя."
                    : !canDeliver
                      ? "Нет права orders:write — выдать сделку нельзя."
                      : "Нет права orders:cancel — отменить сделку нельзя."}
                </div>
              </div>
            )}
            <div className="money-grid">
              <div>
                <span className="money-grid__label">Сумма</span>
                <span className="money-grid__value">
                  {fmtMoney(order.amount)}
                </span>
              </div>
              <div>
                <span className="money-grid__label">Комиссия</span>
                <span className="money-grid__value muted">
                  {fmtMoney(order.commission)}
                </span>
              </div>
              <div>
                <span className="money-grid__label">К выплате</span>
                <span className="money-grid__value green">
                  {fmtMoney(order.seller_amount)}
                </span>
              </div>
              {order.refund && (
                <div>
                  <span className="money-grid__label">Возврат</span>
                  <span className="money-grid__value red">
                    {fmtMoney(order.refund)}
                  </span>
                </div>
              )}
            </div>

            <div className="drawer-block">
              <div className="drawer-block__title">Товар</div>
              <div className="row-between">
                <div>
                  <div className="cell-title">
                    {order.title ??
                      order.product?.title ??
                      productTitle ??
                      `Товар ${shortId(order.product_id)}`}
                  </div>
                  <div className="cell-sub mono">{order.product_id}</div>
                </div>
                <div className="muted-sm">{fmtNumber(order.quantity)} шт</div>
              </div>
            </div>

            {order.buyer && (
              <div className="drawer-block">
                <div className="drawer-block__title">Покупатель</div>
                <div className="kv">
                  <dt>Ник</dt>
                  <dd>{order.buyer.username ?? "—"}</dd>
                  <dt>Номер</dt>
                  <dd>{order.buyer.number ?? "—"}</dd>
                </div>
              </div>
            )}

            {buyerParams && (
              <div className="drawer-block">
                <div className="drawer-block__title">
                  Выбор покупателя (parameters)
                </div>
                <pre className="json json--short">
                  {JSON.stringify(buyerParams, null, 2)}
                </pre>
              </div>
            )}

            <div className="drawer-block">
              <div className="drawer-block__title">Сроки</div>
              <dl className="kv">
                <dt>Создана</dt>
                <dd>{fmtDate(order.created_at)}</dd>
                <dt>Выдать до</dt>
                <dd>{fmtDate(order.deliver_due_at)}</dd>
                <dt>Выдана</dt>
                <dd>{fmtDate(order.delivered_at)}</dd>
                <dt>Подтвердить до</dt>
                <dd>{fmtDate(order.confirm_due_at)}</dd>
                <dt>Закрыта</dt>
                <dd>{fmtDate(order.closed_at)}</dd>
              </dl>
            </div>

            <div className="drawer-block">
              <button
                className="collapse-head"
                onClick={() => setShowJson((value) => !value)}
              >
                <span>Все данные сделки</span>
                <span className="muted-sm">
                  {showJson ? "скрыть" : "JSON"}
                </span>
              </button>
              {showJson && (
                <div className="json-wrap">
                  <CopyButton value={JSON.stringify(order, null, 2)} />
                  <pre className="json">{JSON.stringify(order, null, 2)}</pre>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Drawer>

      <Modal
        open={deliverOpen}
        onClose={() => setDeliverOpen(false)}
        title="Выдать сделку"
        subtitle="Покупатель получит текст и поля выдачи. Изменить после отправки нельзя."
        width={560}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeliverOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              onClick={deliver}
              loading={busy === "deliver"}
              icon={<CheckCircle2 size={15} />}
            >
              Отметить выданной
            </Button>
          </>
        }
      >
        <div className="stack">
          {buyerParams != null && (
            <div className="notice notice--blue">
              <AlertTriangle size={15} />
              <div>
                Покупатель выбрал параметры — сверьтесь перед выдачей:
                <pre className="json json--tiny">
                  {JSON.stringify(buyerParams, null, 2)}
                </pre>
              </div>
            </div>
          )}
          <Field label="Текст выдачи" hint="Ключ, логин, ссылка или инструкция">
            <TextArea
              rows={4}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="Логин и пароль ниже; почту сменил на вашу"
            />
          </Field>

          <div className="field">
            <span className="field__label">Поля выдачи</span>
            {rows.map((row, index) => (
              <div className="field-row" key={index}>
                <TextInput
                  placeholder="key"
                  value={row.key}
                  onChange={(event) =>
                    setRows((prev) =>
                      prev.map((item, i) =>
                        i === index
                          ? { ...item, key: event.target.value }
                          : item,
                      ),
                    )
                  }
                />
                <TextInput
                  placeholder="значение"
                  value={row.value}
                  onChange={(event) =>
                    setRows((prev) =>
                      prev.map((item, i) =>
                        i === index
                          ? { ...item, value: event.target.value }
                          : item,
                      ),
                    )
                  }
                />
                <IconButton
                  label="Удалить поле"
                  onClick={() =>
                    setRows((prev) =>
                      prev.length === 1
                        ? [{ key: "", value: "" }]
                        : prev.filter((_, i) => i !== index),
                    )
                  }
                >
                  <Trash2 size={13} />
                </IconButton>
              </div>
            ))}
            <Button
              variant="ghost"
              size="sm"
              icon={<Plus size={13} />}
              onClick={() => setRows((prev) => [...prev, { key: "", value: "" }])}
            >
              Ещё поле
            </Button>
            <span className="field__hint">
              Ключи — из схемы подкатегории (login, password и т.п.)
            </span>
          </div>

          {deliverError && (
            <div className="notice notice--red">{deliverError}</div>
          )}
        </div>
      </Modal>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Отменить сделку"
        subtitle="Деньги вернутся покупателю на баланс. Сначала причина — её увидит покупатель."
        width={480}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelOpen(false)}>
              Назад
            </Button>
            <Button
              variant="danger"
              onClick={cancel}
              loading={busy === "cancel"}
            >
              Отменить сделку
            </Button>
          </>
        }
      >
        <Field
          label="Причина отмены"
          hint={`${reason.trim().length} / 500`}
        >
          <TextArea
            rows={4}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Товар закончился у поставщика, вернул деньги"
          />
        </Field>
        {cancelError && <div className="notice notice--red">{cancelError}</div>}
      </Modal>
    </>
  );
}
