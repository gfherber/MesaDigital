"use client";

import { useSyncExternalStore } from "react";
import { getOpenStatus, type BusinessHour, type OpenStatus } from "@/lib/hours";

// Recalcula a cada 30 s. No servidor devolve null (o horário é do aparelho do cliente).
function subscribe(cb: () => void) {
  const t = setInterval(cb, 30_000);
  return () => clearInterval(t);
}
const minuteNow = () => Math.floor(Date.now() / 30_000);

export function useOpenStatus(hours: BusinessHour[], timezone: string): OpenStatus | null {
  const tick = useSyncExternalStore(subscribe, minuteNow, () => null);
  if (tick === null) return null;
  return getOpenStatus(hours, new Date(tick * 30_000), timezone);
}

export function OpenStatusBadge({ status }: { status: OpenStatus | null }) {
  if (!status) return <span className="inline-block h-6 w-28 animate-pulse rounded-full bg-stone-200" />;
  if (status.open) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">
        <span className="h-2 w-2 rounded-full bg-green-600" /> Aberto até {status.closesAt}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-800">
      <span className="h-2 w-2 rounded-full bg-red-600" /> Fechado
      {status.next ? ` · abre ${status.next.label}` : ""}
    </span>
  );
}
