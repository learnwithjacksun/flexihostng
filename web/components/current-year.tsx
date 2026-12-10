"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** The current year, read in the browser only so prerendered pages never bake in a stale one. */
export default function CurrentYear() {
  const year = useSyncExternalStore(noop, () => new Date().getFullYear(), () => null);
  return <>{year ?? ""}</>;
}
