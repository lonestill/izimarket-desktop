import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  getRateState,
  normalizeError,
  subscribeRate,
  type ApiError,
  type RateState,
} from "../api";

interface QueryOptions {
  ttl?: number;
  enabled?: boolean;
}

export interface QueryResult<T> {
  data?: T;
  error?: ApiError;
  loading: boolean;
  refetch: () => void;
}

const cache = new Map<string, { ts: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

export function clearQueryCache(prefix?: string) {
  if (!prefix) {
    cache.clear();
    return;
  }
  for (const key of Array.from(cache.keys())) {
    if (key.startsWith(prefix)) cache.delete(key);
  }
}

function readCache<T>(key: string): T | undefined {
  return cache.get(key)?.data as T | undefined;
}

export function useQuery<T>(
  key: string | null,
  fn: () => Promise<T>,
  options: QueryOptions = {},
): QueryResult<T> {
  const { ttl = 30_000, enabled = true } = options;
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const [state, setState] = useState<{
    data?: T;
    error?: ApiError;
    loading: boolean;
  }>(() => {
    if (!key || !enabled) return { loading: false };
    const cached = readCache<T>(key);
    if (cached !== undefined) return { data: cached, loading: false };
    return { loading: true };
  });

  const seq = useRef(0);

  const run = useCallback(
    async (force = false) => {
      if (!key || !enabled) return;
      const cached = cache.get(key);
      if (!force && cached && Date.now() - cached.ts < ttl) {
        setState({ data: cached.data as T, loading: false });
        return;
      }
      const id = ++seq.current;
      setState((prev) => ({ ...prev, loading: true, error: undefined }));
      try {
        let pending = inflight.get(key);
        if (!pending) {
          const created = fnRef.current().finally(() => {
            if (inflight.get(key) === created) inflight.delete(key);
          });
          inflight.set(key, created);
          pending = created;
        }
        const data = (await pending) as T;
        if (id !== seq.current) return;
        cache.set(key, { ts: Date.now(), data });
        setState({ data, loading: false });
      } catch (raw) {
        if (id !== seq.current) return;
        setState((prev) => ({
          ...prev,
          error: normalizeError(raw),
          loading: false,
        }));
      }
    },
    [key, ttl, enabled],
  );

  useEffect(() => {
    if (enabled && key) {
      void run(false);
    } else {
      setState({ loading: false });
    }
    return () => {
      seq.current++;
    };
  }, [run, key, enabled]);

  const refetch = useCallback(() => {
    void run(true);
  }, [run]);

  return { ...state, refetch };
}

export function useAppRefresh(callback: () => void) {
  const ref = useRef(callback);
  ref.current = callback;
  useEffect(() => {
    const handler = () => ref.current();
    window.addEventListener("app:refresh", handler);
    return () => window.removeEventListener("app:refresh", handler);
  }, []);
}

export function useDebounced<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useInterval(callback: () => void, delay: number | null) {
  const ref = useRef(callback);
  ref.current = callback;
  useEffect(() => {
    if (delay == null) return;
    const id = window.setInterval(() => ref.current(), delay);
    return () => window.clearInterval(id);
  }, [delay]);
}

export function useLocalState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

export function useRateLimits(): RateState {
  return useSyncExternalStore(subscribeRate, getRateState, getRateState);
}
