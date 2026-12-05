import { useMemo } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Package,
  RefreshCw,
  ShoppingBag,
  Star,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { api } from "../api";
import { useSession, useToast } from "../store";
import { useAppRefresh, useLocalState, useQuery } from "../lib/hooks";
import {
  fmtMoney,
  fmtNumber,
  fmtRelative,
  orderStatusMeta,
  periodRange,
  plural,
  statusLabel,
} from "../lib/format";
import type { MetricValue, Money } from "../types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  Skeleton,
} from "../components/ui";
import { PageHeader } from "../components/PageHeader";
import { Avatar } from "../components/Avatar";
import { RevenueChart } from "../components/Chart";

const PERIODS = [
  { key: "1d", label: "Сегодня", days: 0 },
  { key: "7d", label: "7 дней", days: 6 },
  { key: "30d", label: "30 дней", days: 29 },
] as const;

type PeriodKey = (typeof PERIODS)[number]["key"];

const moneyOf = (value: MetricValue | undefined): Money | null =>
  value && typeof value === "object" ? (value as Money) : null;

const numberOf = (value: MetricValue | undefined): number | null =>
  typeof value === "number" ? value : null;

export function Dashboard({
  onNavigate,
}: {
  onNavigate: (section: string) => void;
}) {
  const { me } = useSession();
  const { toast } = useToast();
  const [period, setPeriod] = useLocalState<PeriodKey>("dash.period", "7d");
  const days = PERIODS.find((item) => item.key === period)?.days ?? 6;
  const range = useMemo(() => periodRange(days), [days]);

  const balance = useQuery("balance", api.balance, { ttl: 15_000 });
  const account = useQuery("account", api.account, { ttl: 120_000 });
  const analytics = useQuery(
    `analytics:${period}`,
    () =>
      api.analytics({
        from: range.from,
        to: range.to,
        metrics: "earned,sales,average_check,turnover,commission",
      }),
    { ttl: 30_000 },
  );
  const orders = useQuery("orders:recent", () => api.orders(), {
    ttl: 20_000,
  });

  const refreshAll = () => {
    balance.refetch();
    account.refetch();
    analytics.refetch();
    orders.refetch();
  };

  useAppRefresh(() => {
    refreshAll();
    toast("Данные обновлены", "success");
  });

  const current = analytics.data?.current ?? {};
  const previous = analytics.data?.previous ?? {};
  const earned = moneyOf(current.earned);
  const prevEarned = moneyOf(previous.earned);
  const turnover = moneyOf(current.turnover);
  const averageCheck = moneyOf(current.average_check);
  const sales = numberOf(current.sales);
  const trend =
    earned && prevEarned && prevEarned.amount_minor > 0
      ? ((earned.amount_minor - prevEarned.amount_minor) /
          prevEarned.amount_minor) *
        100
      : null;

  const topProducts =
    analytics.data?.top_products ?? analytics.data?.top ?? [];
  const chartDays = analytics.data?.days ?? [];
  const recentOrders = (orders.data?.items ?? []).slice(0, 6);
  const available = balance.data?.available;
  const held = balance.data?.held;
  const spendOnly = balance.data?.spend_only;

  return (
    <div className="screen">
      <PageHeader
        title="Обзор"
        subtitle={`Сводка по магазину${me ? ` · ${me.username}` : ""}`}
        actions={
          <>
            <div className="segmented">
              {PERIODS.map((item) => (
                <button
                  key={item.key}
                  className={item.key === period ? "is-active" : ""}
                  onClick={() => setPeriod(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <IconButton
              label="Обновить"
              onClick={() => {
                refreshAll();
                toast("Обновляю…", "info");
              }}
            >
              <RefreshCw size={15} className={balance.loading ? "spin" : ""} />
            </IconButton>
          </>
        }
      />

      <div className="stat-grid">
        <article className="stat stat--accent">
          <div className="stat__top">
            <span className="stat__label">Доступно</span>
            <span className="stat__icon">
              <Wallet size={16} />
            </span>
          </div>
          <div className="stat__value">
            {balance.loading && !available ? (
              <Skeleton height={30} width={150} />
            ) : (
              fmtMoney(available, { compact: true })
            )}
          </div>
          <div className="stat__foot">
            <span>
              Всего {fmtMoney(balance.data?.balance, { compact: true })}
            </span>
            {spendOnly && spendOnly.amount_minor > 0 && (
              <span className="stat__note">
                на покупки {fmtMoney(spendOnly, { compact: true })}
              </span>
            )}
          </div>
        </article>

        <article className="stat">
          <div className="stat__top">
            <span className="stat__label">В удержании</span>
            <span className="stat__icon">
              <TrendingUp size={16} />
            </span>
          </div>
          <div className="stat__value stat__value--yellow">
            {fmtMoney(held, { compact: true })}
          </div>
          <div className="stat__foot">
            <span>Забронировано операциями</span>
          </div>
        </article>

        <article className="stat">
          <div className="stat__top">
            <span className="stat__label">Доход за период</span>
            {trend != null && (
              <span
                className={trend >= 0 ? "trend trend--up" : "trend trend--down"}
              >
                {trend >= 0 ? (
                  <ArrowUpRight size={13} />
                ) : (
                  <ArrowDownRight size={13} />
                )}
                {Math.abs(Math.round(trend))}%
              </span>
            )}
          </div>
          <div className="stat__value stat__value--green">
            {fmtMoney(earned, { compact: true })}
          </div>
          <div className="stat__foot">
            <span>Оборот {fmtMoney(turnover, { compact: true })}</span>
          </div>
        </article>

        <article className="stat">
          <div className="stat__top">
            <span className="stat__label">Продажи</span>
            <span className="stat__icon">
              <ShoppingBag size={16} />
            </span>
          </div>
          <div className="stat__value">
            {sales != null ? fmtNumber(sales) : "—"}
          </div>
          <div className="stat__foot">
            <span>Средний чек {fmtMoney(averageCheck, { compact: true })}</span>
          </div>
        </article>
      </div>

      <div className="dash-grid">
        <Card
          className="dash-chart"
          title="Динамика дохода"
          subtitle={
            analytics.data?.period
              ? `${analytics.data.period.from} — ${analytics.data.period.to}`
              : "За выбранный период"
          }
          right={
            <span className="muted-sm">
              {chartDays.length ? `${chartDays.length} дн.` : ""}
            </span>
          }
        >
          {analytics.loading && !analytics.data ? (
            <Skeleton height={190} />
          ) : analytics.error ? (
            <EmptyState
              title="Не удалось получить аналитику"
              text={analytics.error.message}
            />
          ) : (
            <RevenueChart days={chartDays} />
          )}
        </Card>

        <Card
          title="Магазин"
          subtitle={
            account.data?.username
              ? `@${account.data.username}`
              : "Публичная страница"
          }
          right={
            <IconButton
              label="Открыть профиль"
              onClick={() => onNavigate("settings")}
            >
              <Package size={15} />
            </IconButton>
          }
        >
          <div className="shop-card">
            <Avatar
              name={account.data?.custom_title ?? account.data?.username}
              avatar={account.data?.avatar}
            />
            <div className="shop-card__meta">
              <div className="shop-card__name">
                {account.data?.custom_title ??
                  account.data?.username ??
                  me?.username ??
                  "—"}
              </div>
              <div className="muted-sm">
                @{account.data?.username ?? me?.username}
                {account.data?.rating.average != null ? (
                  <>
                    {" · "}
                    <span className="rating">
                      <Star size={12} />{" "}
                      {account.data.rating.average.toFixed(1)}
                      <span className="muted">
                        {" "}
                        · {account.data.rating.reviews_count} отз.
                      </span>
                    </span>
                  </>
                ) : (
                  " · нет отзывов"
                )}
              </div>
            </div>
          </div>
          <div className="shop-stats">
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
                {me?.key?.scopes?.length ?? "—"}
              </div>
              <div className="shop-stats__label">
                {plural(
                  me?.key?.scopes?.length ?? 0,
                  "право ключа",
                  "права ключа",
                  "прав ключа",
                )}
              </div>
            </div>
          </div>
        </Card>

        <Card
          title="Топ товаров"
          subtitle="По доходу за период"
          right={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate("products")}
            >
              Все товары
            </Button>
          }
        >
          {analytics.loading && !analytics.data ? (
            <div className="stack">
              <Skeleton height={18} />
              <Skeleton height={18} />
              <Skeleton height={18} />
            </div>
          ) : topProducts.length === 0 ? (
            <EmptyState
              icon={<Package size={20} />}
              title="Продаж пока нет"
              text="За выбранный период товары не продавались."
            />
          ) : (
            <ul className="rank-list">
              {topProducts.slice(0, 5).map((item, index) => (
                <li key={item.product_id ?? item.id ?? index}>
                  <span className="rank-list__index">{index + 1}</span>
                  <span className="rank-list__title">
                    {item.title ?? "Товар"}
                  </span>
                  <span className="rank-list__meta">
                    {item.sales ?? 0} шт
                  </span>
                  <span className="rank-list__value">
                    {fmtMoney(item.earned ?? item.turnover, {
                      compact: true,
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Последние сделки"
          subtitle="Свежие продажи"
          right={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate("orders")}
            >
              Все сделки
            </Button>
          }
        >
          {orders.loading && !orders.data ? (
            <div className="stack">
              <Skeleton height={18} />
              <Skeleton height={18} />
              <Skeleton height={18} />
            </div>
          ) : recentOrders.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag size={20} />}
              title="Сделок нет"
              text="Как только появится покупка, она окажется здесь."
            />
          ) : (
            <ul className="mini-list">
              {recentOrders.map((order) => {
                const meta = statusLabel(orderStatusMeta, order.status);
                return (
                  <li key={order.id}>
                    <div className="mini-list__main">
                      <div className="mini-list__title">
                        {order.title ??
                          order.product?.title ??
                          `Сделка ${order.id.slice(0, 8)}`}
                      </div>
                      <div className="mini-list__sub">
                        {fmtRelative(order.created_at)} ·{" "}
                        {order.quantity} шт
                      </div>
                    </div>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <div className="mini-list__amount">
                      {fmtMoney(order.amount ?? order.seller_amount, {
                        compact: true,
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
