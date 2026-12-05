import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  api,
  normalizeError,
  setUnauthorizedHandler,
  type ApiError,
} from "./api";
import { clearQueryCache } from "./lib/hooks";
import type { Me } from "./types";

type SessionStatus = "checking" | "locked" | "ready";

interface SessionValue {
  status: SessionStatus;
  me: Me | null;
  bootError: string | null;
  login: (key: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>("checking");
  const [me, setMe] = useState<Me | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);

  const refreshMe = useCallback(async () => {
    const data = await api.me();
    setMe(data);
    setStatus("ready");
    setBootError(null);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const has = await api.hasKey();
        if (!alive) return;
        if (!has) {
          setStatus("locked");
          return;
        }
        await refreshMe();
      } catch (raw) {
        if (!alive) return;
        const error = normalizeError(raw);
        setBootError(error.message);
        setStatus("locked");
      }
    })();
    return () => {
      alive = false;
    };
  }, [refreshMe]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearQueryCache();
      setMe(null);
      setStatus("locked");
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (key: string) => {
    try {
      const data = await api.login(key);
      clearQueryCache();
      setMe(data);
      setBootError(null);
      setStatus("ready");
    } catch (raw) {
      throw normalizeError(raw);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      clearQueryCache();
      setMe(null);
      setStatus("locked");
    }
  }, []);

  return (
    <SessionContext.Provider
      value={{ status, me, bootError, login, logout, refreshMe }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}

export type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastValue {
  toast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const toast = useCallback((message: string, kind: ToastKind = "info") => {
    const id = ++counter.current;
    setItems((prev) => [...prev.slice(-3), { id, kind, message }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 4600);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="toast-viewport">
        {items.map((item) => (
          <div key={item.id} className={`toast toast--${item.kind}`}>
            <span className="toast__dot" />
            <span>{item.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastValue {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}

export function errorText(error: unknown): string {
  return normalizeError(error).message;
}

export type { ApiError };
