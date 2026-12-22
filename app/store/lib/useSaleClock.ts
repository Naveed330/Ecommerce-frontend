"use client";

import { useEffect, useState } from "react";

export const isSaleLive = (endsAt: string | null | undefined, now: number) =>
  !endsAt || !Number.isFinite(Date.parse(endsAt)) || Date.parse(endsAt) > now;

/** Update at each deadline so displayed prices and badges expire while the page is open. */
export function useSaleNow(deadlines: (string | null | undefined)[]) {
  const key = deadlines.filter(Boolean).join("|");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const times = key.split("|").map(Date.parse).filter(Number.isFinite);
    if (!times.length) return undefined;
    let timer: number | undefined;
    const schedule = () => {
      const current = Date.now();
      setNow(current);
      const next = Math.min(...times.filter((time) => time > current));
      if (Number.isFinite(next)) timer = window.setTimeout(schedule, Math.min(next - current + 10, 2147483647));
    };
    timer = window.setTimeout(schedule, 0);
    return () => window.clearTimeout(timer);
  }, [key]);
  return now;
}
