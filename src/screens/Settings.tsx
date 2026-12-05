import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ExternalLink,
  KeyRound,
  LogOut,
  RefreshCw,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Webhook as WebhookIcon,
} from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { getVersion } from "@tauri-apps/api/app";
import { api, normalizeError, rateResetAt, type RateSnapshot } from "../api";
import { useSession, useToast } from "../store";
import { useAppRefresh, useQuery, useRateLimits } from "../lib/hooks";
import {
  deliveryStatusMeta,
  fmtDate,
  fmtDuration,
  fmtNumber,
  fmtRelative,
  plural,
  statusLabel,
} from "../lib/format";
import type { WebhookPingResult } from "../types";
import { Avatar } from "../components/Avatar";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  CopyButton,
  EmptyState,
  Field,
  IconButton,
  Modal,
  Skeleton,
  TextInput,
  Toggle,
} from "../components/ui";
import { PageHeader } from "../components/PageHeader";
import { UpdatesCard } from "../components/Updater";

const EVENT_PRESETS: { key: string; label: string }[] = [
  { key: "order.created", label: "Новая сделка" },
  { key: "order.delivered", label: "Выдача сделки" },
  { key: "order.refunded", label: "Возврат / отмена" },
  { key: "product.status_changed", label: "Статус товара" },
  { key: "product.stock.depleted", label: "Склад закончился" },
  { key: "message.created", label: "Новое сообщение" },
];

export function Settings() {
  const { me, logout, login } = useSession();
  const { toast } = useToast();
  const rate = useRateLimits();
  const account = useQuery("account", api.account, { ttl: 120_000 });
  const webhook = useQuery("webhook", api.webhook, { ttl: 60_000 });
  const [appVersion, setAppVersion] = useState("—");

  useEffect(() => {
    let active = true;
    getVersion()
      .then((value) => {
        if (active) setAppVersion(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<string[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [custom, setCustom] = useState("");
  const [savingHook, setSavingHook] = useState(false);
  const [pingResult, setPingResult] = useState<WebhookPingResult | null>(null);
  const [pinging, setPinging] = useState(false);
  const [confirmDeleteHook, setConfirmDeleteHook] = useState(false);
  const [showDeliveries, setShowDeliveries] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [keyModal, setKeyModal] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  useEffect(() => {
    const data = webhook.data;
    if (!data) return;
    setUrl(data.url ?? "");
    setEvents(data.events ?? []);
    setEnabled(data.enabled);
    setCustom("");
  }, [webhook.data]);

  const deliveries = useQuery(
    showDeliveries ? "webhook:deliveries" : null,
    api.deliveries,
    { ttl: 15_000 },
  );

  useAppRefresh(() => {
    account.refetch();
    webhook.refetch();
    if (showDeliveries) deliveries.refetch();
  });

  const extraEvents = useMemo(
    () => events.filter((event) => !EVENT_PRESETS.some((preset) => preset.key === event)),
    [events],
  );

  const dirty =
    Boolean(webhook.data) &&
    (url !== (webhook.data!.url ?? "") ||
      enabled !== webhook.data!.enabled ||
      events.length !== (webhook.data!.events ?? []).length ||
      events.some((event) => !(webhook.data!.events ?? []).includes(event)));

  const expires = me?.key?.expires_at;
  const daysLeft = expires
    ? Math.ceil((new Date(expires).getTime() - Date.now()) / 86_400_000)
    : null;

  function toggleEvent(event: string) {
    setEvents((prev) =>
      prev.includes(event)
        ? prev.filter((item) => item !== event)
        : [...prev, event],
    );
  }

  async function saveWebhook() {
    if (!url.trim().toLowerCase().startsWith("https://")) {
      toast("Адрес вебхука должен начинаться с https://", "error");
      return;
    }
    const customList = custom
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const merged = Array.from(new Set([...events, ...customList]));
    setSavingHook(true);
    try {
      await api.setWebhook({
        url: url.trim(),
        events: merged,
        enabled,
      });
      toast("Вебхук сохранён", "success");
      webhook.refetch();
    } catch (raw) {
      toast(normalizeError(raw).message, "error");
    } finally {
      setSavingHook(false);
    }
  }

  async function ping() {
    setPinging(true);
    setPingResult(null);
    try {
      const result = await api.pingWebhook();
      setPingResult(result);
      toast(
        result.delivered
          ? "Ping доставлен"
          : `Ping не доставлен: ${result.failure ?? result.response_status ?? "ошибка"}`,
        result.delivered ? "success" : "error",
      );
    } catch (raw) {
      toast(normalizeError(raw).message, "error");
    } finally {
      setPinging(false);
    }
  }

  async function deleteWebhook() {
    try {
      await api.deleteWebhook();
      toast("Вебхук удалён", "success");
      setConfirmDeleteHook(false);
      webhook.refetch();
    } catch (raw) {
      toast(normalizeError(raw).message, "error");
    }
  }

  async function changeKey() {
    setKeyError(null);
    setKeyBusy(true);
    try {
      await login(newKey);
      setKeyModal(false);
      setNewKey("");
      toast("Ключ обновлён", "success");
      window.setTimeout(() => window.location.reload(), 400);
    } catch (raw) {
      setKeyError(normalizeError(raw).message);
    } finally {
      setKeyBusy(false);
    }
  }

  return (
    <div className="screen">
      <PageHeader
        title="Настройки"
        subtitle="Аккаунт, ключ API и вебхуки"
        actions={
          <IconButton
            label="Обновить"
            onClick={() => {
              account.refetch();
              webhook.refetch();
            }}
          >
            <RefreshCw size={15} />
          </IconButton>
        }
      />

      <div className="settings-grid">
        <Card title="Аккаунт" subtitle="Публичные данные продавца">
          {account.loading && !account.data ? (
            <Skeleton height={90} />
          ) : account.error ? (
            <div className="notice notice--red">{account.error.message}</div>
          ) : (
            <>
              <div className="profile">
                <Avatar
                  size="lg"
                  name={
                    account.data?.custom_title ??
                    account.data?.username ??
                    me?.username
                  }
                  avatar={account.data?.avatar}
                />
                <div>
                  <div className="profile__name">
                    {account.data?.custom_title ??
                      account.data?.username ??
                      me?.username}
                  </div>
                  <div className="profile__sub">
                    @{account.data?.username ?? me?.username}
                    {account.data?.number != null
                      ? ` · #${account.data.number}`
                      : ""}
                  </div>
                  <div className="profile__meta">
                    {account.data?.rating.average != null ? (
                      <span className="rating">
                        <Star size={12} />{" "}
                        {account.data.rating.average.toFixed(1)} ·{" "}
                        {account.data.rating.reviews_count} отзывов
                      </span>
                    ) : (
                      <span className="muted-sm">Отзывов пока нет</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="shop-stats shop-stats--settings">
                <div>
                  <div className="shop-stats__value">
                    {fmtNumber(account.data?.stats.products)}
                  </div>
                  <div className="shop-stats__label">
                    {plural(
                      account.data?.stats.products ?? 0,
                      "товар",
                      "товара",
                      "товаров",
                    )}
                  </div>
                </div>
                <div>
                  <div className="shop-stats__value">
                    {fmtNumber(account.data?.stats.sales)}
                  </div>
                  <div className="shop-stats__label">
                    {plural(
                      account.data?.stats.sales ?? 0,
                      "продажа",
                      "продажи",
                      "продаж",
                    )}
                  </div>
                </div>
                <div>
                  <div className="shop-stats__value">
                    {account.data?.registered_at
                      ? fmtDate(account.data.registered_at, "date")
                      : "—"}
                  </div>
                  <div className="shop-stats__label">с нами</div>
                </div>
              </div>
              {account.data?.id && (
                <div className="inline-actions">
                  <span className="muted-sm mono">
                    {account.data.id}
                  </span>
                  <CopyButton value={account.data.id} />
                </div>
              )}
            </>
          )}
        </Card>

        <Card
          title="API-ключ"
          subtitle="Хранится в macOS Keychain"
          right={
            me?.key?.expired ? (
              <Badge tone="red">Истёк</Badge>
            ) : (
              <Badge tone="green">Активен</Badge>
            )
          }
        >
          {me && me.key ? (
            <div className="stack">
              <div className="key-box">
                <div className="key-box__icon">
                  <KeyRound size={18} />
                </div>
                <div className="key-box__main">
                  <div className="key-box__name">{me.key.name}</div>
                  <div className="mono muted-sm">{me.key.prefix}…</div>
                </div>
                <div className="key-box__expiry">
                  {me.key.expired
                    ? "Ключ истёк"
                    : daysLeft != null
                      ? `Ещё ${daysLeft} дн.`
                      : "Бессрочный"}
                  {expires && (
                    <span className="muted-sm">
                      до {fmtDate(expires, "date")}
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="field__label">Права ключа</div>
                <div className="chip-row">
                  {me.key.scopes.map((scope) => (
                    <span className="chip chip--scope" key={scope}>
                      {scope}
                    </span>
                  ))}
                </div>
              </div>
              <div className="inline-actions">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setKeyError(null);
                    setNewKey("");
                    setKeyModal(true);
                  }}
                >
                  Сменить ключ
                </Button>
                <div className="flex-1" />
                <Button
                  variant="subtle"
                  size="sm"
                  icon={<LogOut size={14} />}
                  onClick={() => setConfirmLogout(true)}
                >
                  Выйти
                </Button>
              </div>
            </div>
          ) : (
            <Skeleton height={70} />
          )}
        </Card>

        <Card
          className="span-2"
          title="Лимиты запросов"
          subtitle="Остаток по заголовкам API обновляется после каждого запроса"
        >
          <div className="rate-grid">
            <RateLimitRow label="Чтение" hint="GET-запросы" info={rate.read} />
            <RateLimitRow
              label="Изменения"
              hint="POST · PUT · PATCH · DELETE"
              info={rate.write}
            />
          </div>
          <div className="muted-sm" style={{ marginTop: 14 }}>
            Площадка считает чтение и изменения отдельно: 300 и 60 запросов в
            минуту. Приложение кэширует ответы и не опрашивает сервер само.
          </div>
        </Card>

        <Card
          className="span-2"
          title={
            <span className="card-title-row">
              <WebhookIcon size={16} /> Вебхуки
            </span>
          }
          subtitle="Одна ссылка на все события, подпись X-IziMarket-Signature"
          right={
            webhook.data?.url ? (
              <Badge
                tone={
                  webhook.data.enabled && !webhook.data.disabled_reason
                    ? "green"
                    : "yellow"
                }
              >
                {webhook.data.disabled_reason
                  ? "Отключён площадкой"
                  : webhook.data.enabled
                    ? "Включён"
                    : "Выключен"}
              </Badge>
            ) : (
              <Badge tone="gray">Не настроен</Badge>
            )
          }
        >
          {webhook.loading && !webhook.data ? (
            <Skeleton height={120} />
          ) : webhook.error ? (
            <div className="notice notice--red">{webhook.error.message}</div>
          ) : (
            <div className="stack">
              {webhook.data?.disabled_reason && (
                <div className="notice notice--yellow">
                  <AlertTriangle size={15} />
                  Площадка отключила ссылку:{" "}
                  {webhook.data.disabled_reason === "failing"
                    ? "приёмник не принимал вебхуки трое суток. Сохраните форму, чтобы включить снова."
                    : webhook.data.disabled_reason}
                </div>
              )}

              <Field label="URL приёмника" hint="Только https, без логина и #фрагмента">
                <TextInput
                  value={url}
                  placeholder="https://hooks.example.com/izimarket"
                  onChange={(event) => setUrl(event.target.value)}
                />
              </Field>

              <div className="field">
                <span className="field__label">События</span>
                <div className="chip-row">
                  {EVENT_PRESETS.map((preset) => {
                    const active = events.includes(preset.key);
                    return (
                      <button
                        type="button"
                        key={preset.key}
                        className={active ? "check-chip is-on" : "check-chip"}
                        onClick={() => toggleEvent(preset.key)}
                      >
                        {active && <Check size={12} />}
                        <span>{preset.label}</span>
                        <span className="check-chip__key mono">
                          {preset.key}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {extraEvents.length > 0 && (
                  <div className="chip-row">
                    {extraEvents.map((event) => (
                      <button
                        type="button"
                        key={event}
                        className="chip chip--removable"
                        onClick={() => toggleEvent(event)}
                        title="Убрать событие"
                      >
                        {event} ×
                      </button>
                    ))}
                  </div>
                )}
                <TextInput
                  value={custom}
                  placeholder="Свои типы через запятую (необязательно)"
                  onChange={(event) => setCustom(event.target.value)}
                />
              </div>

              <div className="inline-actions">
                <Toggle
                  checked={enabled}
                  onChange={setEnabled}
                  label="Включён"
                />
                <div className="flex-1" />
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Send size={14} />}
                  onClick={ping}
                  loading={pinging}
                  disabled={!webhook.data?.url}
                >
                  Ping
                </Button>
                {webhook.data?.url && (
                  <Button
                    variant="subtle"
                    size="sm"
                    icon={<Trash2 size={14} />}
                    onClick={() => setConfirmDeleteHook(true)}
                  >
                    Удалить
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={saveWebhook}
                  loading={savingHook}
                  disabled={!dirty && !custom.trim()}
                >
                  Сохранить
                </Button>
              </div>

              {pingResult && (
                <div
                  className={
                    pingResult.delivered
                      ? "notice notice--green"
                      : "notice notice--red"
                  }
                >
                  <ShieldCheck size={15} />
                  <div>
                    {pingResult.delivered ? "Доставлено" : "Не доставлено"} ·{" "}
                    {pingResult.response_status ?? "—"} ·{" "}
                    {fmtDuration(pingResult.duration_ms)}
                    {pingResult.failure ? ` · ${pingResult.failure}` : ""}
                    {pingResult.response_body && (
                      <div className="mono muted-sm">
                        {pingResult.response_body.slice(0, 200)}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="collapsible">
                <button
                  className="collapse-head"
                  onClick={() => setShowDeliveries((value) => !value)}
                >
                  <span>Журнал доставок</span>
                  <span className="muted-sm">
                    {showDeliveries ? "скрыть" : "показать"}
                  </span>
                </button>
                {showDeliveries && (
                  <div className="deliveries">
                    {deliveries.loading && !deliveries.data ? (
                      <Skeleton height={40} />
                    ) : deliveries.error ? (
                      <div className="notice notice--red">
                        {deliveries.error.message}
                      </div>
                    ) : (deliveries.data?.items ?? []).length === 0 ? (
                      <EmptyState
                        title="Доставок нет"
                        text="После первого события журнал заполнится."
                      />
                    ) : (
                      (deliveries.data?.items ?? []).map((delivery) => {
                        const meta = statusLabel(
                          deliveryStatusMeta,
                          delivery.status,
                        );
                        return (
                          <div className="delivery-row" key={delivery.id}>
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                            <span className="mono">{delivery.type}</span>
                            <span className="muted-sm">
                              попыток: {delivery.attempts}
                            </span>
                            <span className="muted-sm">
                              {fmtRelative(delivery.created_at)}
                            </span>
                            <div className="flex-1" />
                            <IconButton
                              label="Отправить повторно"
                              onClick={async () => {
                                try {
                                  await api.redeliver(delivery.id);
                                  toast("Повтор поставлен в очередь", "success");
                                  deliveries.refetch();
                                } catch (raw) {
                                  toast(normalizeError(raw).message, "error");
                                }
                              }}
                            >
                              <RefreshCw size={13} />
                            </IconButton>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>

        <UpdatesCard />

        <Card className="span-2" title="О приложении" subtitle="IziMarket Desktop">
          <div className="about-grid">
            <div>
              <span className="muted-sm">API</span>
              <div className="mono">api.izi.market/api/public/v1</div>
            </div>
            <div>
              <span className="muted-sm">Версия</span>
              <div className="mono">{appVersion}</div>
            </div>
            <div>
              <span className="muted-sm">Хранение ключа</span>
              <div>macOS Keychain</div>
            </div>
            <div>
              <button
                className="link-btn"
                onClick={() =>
                  openUrl("https://izi.market").catch(() => undefined)
                }
              >
                <ExternalLink size={13} /> Кабинет продавца
              </button>
            </div>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        title="Выйти из аккаунта?"
        text="Ключ будет удалён из Keychain. Для доступа понадобится ввести его снова."
        confirmLabel="Выйти"
        danger
        onConfirm={() => {
          setConfirmLogout(false);
          void logout();
        }}
      />

      <ConfirmDialog
        open={confirmDeleteHook}
        onClose={() => setConfirmDeleteHook(false)}
        title="Удалить вебхук?"
        text="Вебхуки перестанут уходить, а недоставленные события не будут отправлены."
        confirmLabel="Удалить"
        danger
        onConfirm={deleteWebhook}
      />

      <Modal
        open={keyModal}
        onClose={() => setKeyModal(false)}
        title="Сменить API-ключ"
        subtitle="Новый ключ заменит текущий в Keychain"
        width={480}
        footer={
          <>
            <Button variant="ghost" onClick={() => setKeyModal(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              onClick={changeKey}
              loading={keyBusy}
              disabled={!newKey.trim()}
            >
              Проверить и сохранить
            </Button>
          </>
        }
      >
        <Field label="Новый ключ" error={keyError}>
          <TextInput
            value={newKey}
            placeholder="izp_…"
            autoFocus
            onChange={(event) => setNewKey(event.target.value)}
          />
        </Field>
      </Modal>
    </div>
  );
}

function RateLimitRow({
  label,
  hint,
  info,
}: {
  label: string;
  hint: string;
  info?: RateSnapshot;
}) {
  const ratio =
    info?.limit && info.remaining != null ? info.remaining / info.limit : null;
  const percent = ratio == null ? 0 : Math.max(0, Math.min(100, ratio * 100));
  const tone =
    ratio == null ? "" : ratio <= 0.05 ? " is-critical" : ratio <= 0.2 ? " is-low" : "";
  const reset = rateResetAt(info);

  return (
    <div className="rate-row">
      <div className="rate-row__head">
        <span className="rate-row__label">{label}</span>
        <span className="rate-row__value mono">
          {info?.remaining ?? "—"}{" "}
          <span className="muted">/ {info?.limit ?? "—"}</span>
        </span>
      </div>
      <div className="rate-bar">
        <span
          className={`rate-bar__fill${tone}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="rate-row__hint">
        {hint}
        {reset
          ? ` · сброс в ${new Date(reset).toLocaleTimeString("ru-RU", {
              hour: "2-digit",
              minute: "2-digit",
            })}`
          : ""}
      </div>
    </div>
  );
}
