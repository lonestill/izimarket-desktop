import { useEffect } from "react";
import {
  LayoutDashboard,
  MessagesSquare,
  Package,
  ReceiptText,
  Settings as SettingsIcon,
} from "lucide-react";
import { SessionProvider, useSession, ToastProvider, useToast } from "./store";
import { useLocalState, useQuery, useRateLimits } from "./lib/hooks";
import { api } from "./api";
import { Logo } from "./components/Logo";
import { Avatar } from "./components/Avatar";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Unlock } from "./screens/Unlock";
import { Dashboard } from "./screens/Dashboard";
import { Products } from "./screens/Products";
import { Orders } from "./screens/Orders";
import { Chats } from "./screens/Chats";
import { Settings } from "./screens/Settings";

const NAV = [
  { key: "dashboard", label: "Обзор", icon: LayoutDashboard },
  { key: "products", label: "Товары", icon: Package },
  { key: "orders", label: "Сделки", icon: ReceiptText },
  { key: "chats", label: "Чаты", icon: MessagesSquare },
  { key: "settings", label: "Настройки", icon: SettingsIcon },
] as const;

type Section = (typeof NAV)[number]["key"];

export default function App() {
  return (
    <ToastProvider>
      <SessionProvider>
        <Shell />
      </SessionProvider>
    </ToastProvider>
  );
}

function Shell() {
  const { status } = useSession();

  if (status === "checking") {
    return (
      <div className="boot">
        <Logo size={42} />
        <div className="boot__pulse" />
        <span className="muted-sm">Подключаемся к IziMarket…</span>
      </div>
    );
  }

  if (status === "locked") {
    return <Unlock />;
  }

  return <Workspace />;
}

function Workspace() {
  const { me } = useSession();
  const { toast } = useToast();
  const rate = useRateLimits();
  const account = useQuery(me ? "account" : null, api.account, {
    ttl: 120_000,
  });
  const displayName =
    account.data?.custom_title ?? account.data?.username ?? me?.username;
  const [stored, setSection] = useLocalState<string>("app.section", "dashboard");
  const section: Section = (NAV.some((item) => item.key === stored)
    ? stored
    : "dashboard") as Section;

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ retry_after?: number }>).detail;
      const seconds = detail?.retry_after ?? 30;
      toast(`Лимит запросов API. Повтор через ${seconds} с.`, "error");
    };
    window.addEventListener("app:rate-limited", handler);
    return () => window.removeEventListener("app:rate-limited", handler);
  }, [toast]);

  useEffect(() => {
    const item = NAV.find((nav) => nav.key === section);
    document.title = item ? `${item.label} — IziMarket` : "IziMarket";
  }, [section]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key >= "1" && event.key <= "5") {
        event.preventDefault();
        setSection(NAV[Number(event.key) - 1].key);
      }
      if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        window.dispatchEvent(new Event("app:refresh"));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setSection]);

  const readRatio =
    rate.read?.limit && rate.read.remaining != null
      ? rate.read.remaining / rate.read.limit
      : null;

  return (
    <div className="app">
      <header className="topbar" data-tauri-drag-region>
        <div className="topbar__brand" data-tauri-drag-region>
          <Logo size={40} className="topbar__logo" />
          <span className="topbar__name" data-tauri-drag-region>
            IziMarket
          </span>
        </div>

        <nav className="topbar__nav" aria-label="Основные разделы">
          {NAV.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                className={
                  section === item.key ? "topbar__tab is-active" : "topbar__tab"
                }
                onClick={() => setSection(item.key)}
                title={`${item.label} · ⌘${index + 1}`}
                aria-current={section === item.key ? "page" : undefined}
              >
                <Icon size={16} strokeWidth={1.9} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="topbar__spacer" data-tauri-drag-region />

        {rate.read && (
          <button
            className="topbar__rate"
            onClick={() => setSection("settings")}
            title="Лимит запросов API за минуту"
          >
            <span
              className={
                readRatio != null && readRatio <= 0.1
                  ? "status-dot status-dot--warn"
                  : "status-dot"
              }
            />
            <span className="mono">
              {rate.read.remaining ?? "—"}
              <span className="topbar__rate-sep">/</span>
              {rate.read.limit ?? "—"}
            </span>
          </button>
        )}

        <button
          className="topbar__user"
          onClick={() => setSection("settings")}
          title={`${displayName ?? "Аккаунт"} — настройки`}
        >
          <Avatar
            size="top"
            name={displayName}
            avatar={account.data?.avatar}
          />
        </button>
      </header>

      <main className="main">
        <div className="main__scroll">
          <ErrorBoundary resetKey={section}>
            <div className="screen-wrap" key={section}>
              {section === "dashboard" && <Dashboard onNavigate={setSection} />}
              {section === "products" && <Products />}
              {section === "orders" && <Orders />}
              {section === "chats" && <Chats />}
              {section === "settings" && <Settings />}
            </div>
          </ErrorBoundary>
        </div>
      </main>
    </div>
  );
}
