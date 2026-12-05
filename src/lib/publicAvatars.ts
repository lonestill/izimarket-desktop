import { useEffect, useState } from "react";
import { api } from "../api";

const STORAGE_KEY = "izi.publicAvatars.v1";
const PHOTO_TTL = 7 * 24 * 60 * 60 * 1000;
const EMPTY_TTL = 24 * 60 * 60 * 1000;
const CONCURRENCY = 3;

interface CacheEntry {
  url: string | null;
  ts: number;
}

type AvatarCache = Record<string, CacheEntry>;

function readCache(): AvatarCache {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as AvatarCache) : {};
  } catch {
    return {};
  }
}

function writeCache(cache: AvatarCache) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Cache is a nicety; ignore storage failures.
  }
}

const inflight = new Map<number, Promise<string | null>>();

function fetchAvatar(number: number): Promise<string | null> {
  const pending = inflight.get(number);
  if (pending) return pending;
  const request = api.publicAvatar(number).finally(() => {
    inflight.delete(number);
  });
  inflight.set(number, request);
  return request;
}

/**
 * Resolves real profile photos for chat participants through their public
 * izi.market pages. The seller API does not return other users' avatars.
 * Results are cached in localStorage; failures fall back to initials.
 */
export function usePublicAvatars(
  numbers: number[],
): Record<number, string | null> {
  const key = numbers.join(",");
  const [avatars, setAvatars] = useState<Record<number, string | null>>({});

  useEffect(() => {
    if (!key) {
      setAvatars({});
      return;
    }

    const unique = Array.from(
      new Set(
        key
          .split(",")
          .map((value) => Number(value))
          .filter((value) => Number.isFinite(value) && value > 0),
      ),
    );

    const cache = readCache();
    const now = Date.now();
    const initial: Record<number, string | null> = {};
    const missing: number[] = [];

    for (const number of unique) {
      const entry = cache[String(number)];
      const ttl = entry?.url ? PHOTO_TTL : EMPTY_TTL;
      if (entry && now - entry.ts < ttl) {
        initial[number] = entry.url;
      } else {
        missing.push(number);
      }
    }

    setAvatars(initial);
    if (missing.length === 0) return;

    let cancelled = false;
    let cursor = 0;

    const worker = async () => {
      while (!cancelled) {
        const index = cursor++;
        if (index >= missing.length) return;
        const number = missing[index];
        try {
          const url = await fetchAvatar(number);
          const next = readCache();
          next[String(number)] = { url, ts: Date.now() };
          writeCache(next);
          if (cancelled) return;
          setAvatars((prev) => ({ ...prev, [number]: url }));
        } catch {
          // Keep the letter fallback; retry on the next visit.
        }
      }
    };

    const workers = Math.min(CONCURRENCY, missing.length);
    void Promise.all(Array.from({ length: workers }, () => worker()));

    return () => {
      cancelled = true;
    };
  }, [key]);

  return avatars;
}
