"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

// One shared 1-second clock for every countdown on the page. It only runs while something is subscribed.
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let now = 0;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
      now = 0; // read fresh on the next mount instead of showing a stale time
    }
  };
}

function getSnapshot() {
  if (!now) now = Date.now();
  return now;
}

/** 0 during server rendering and hydration, so nothing time-dependent is rendered on the server. */
const getServerSnapshot = () => 0;

/** Current time in ms, updated once a second. */
export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Time left until `target`. `msLeft` is null until the client clock is known (or with no target).
 * `onExpire` runs once when the countdown reaches zero.
 */
export function useCountdown(target: string | Date | null | undefined, onExpire?: () => void) {
  const current = useNow();
  const end = target ? new Date(target).getTime() : NaN;
  const msLeft = current && Number.isFinite(end) ? Math.max(0, end - current) : null;
  const expired = msLeft === 0;

  const callback = useRef(onExpire);
  useEffect(() => {
    callback.current = onExpire;
  });
  useEffect(() => {
    if (expired) callback.current?.();
  }, [expired]);

  return { msLeft, expired };
}

/** 754_000 -> "12:34"; switches to "1:02:03" past an hour. */
export function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
