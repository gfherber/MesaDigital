"use client";

import { WEEKDAYS } from "@/lib/hours";
import { ui } from "@/components/ui";

export type HourRow = { weekday: number; opens_at: string; closes_at: string };

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // segunda primeiro
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Editor de horários: até 2 turnos por dia (ex.: almoço e jantar). */
export function HoursEditor({ value, onChange }: { value: HourRow[]; onChange: (v: HourRow[]) => void }) {
  const byDay = (d: number) => value.filter((h) => h.weekday === d);
  const setDay = (d: number, rows: HourRow[]) => onChange([...value.filter((h) => h.weekday !== d), ...rows]);

  const copyToAll = (d: number) => {
    const rows = byDay(d);
    onChange(ORDER.flatMap((day) => rows.map((r) => ({ ...r, weekday: day }))));
  };

  return (
    <div className="space-y-2">
      {ORDER.map((d) => {
        const rows = byDay(d);
        const open = rows.length > 0;
        return (
          <div key={d} className="rounded-xl border border-stone-200 bg-white p-3">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-3 font-semibold">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-green-700"
                  checked={open}
                  onChange={(e) => setDay(d, e.target.checked ? [{ weekday: d, opens_at: "18:00", closes_at: "23:00" }] : [])}
                />
                {cap(WEEKDAYS[d])}
              </label>
              {!open && <span className="text-sm text-stone-500">Fechado</span>}
              {open && (
                <button type="button" onClick={() => copyToAll(d)} className="text-sm text-green-700 underline">
                  Copiar para todos
                </button>
              )}
            </div>
            {rows.map((r, i) => (
              <div key={i} className="mt-2 flex items-center gap-2">
                <input
                  type="time"
                  aria-label={`Abre ${WEEKDAYS[d]}`}
                  value={r.opens_at}
                  onChange={(e) => setDay(d, rows.map((x, j) => (j === i ? { ...x, opens_at: e.target.value } : x)))}
                  className={`${ui.input} mt-0`}
                />
                <span className="text-stone-500">às</span>
                <input
                  type="time"
                  aria-label={`Fecha ${WEEKDAYS[d]}`}
                  value={r.closes_at}
                  onChange={(e) => setDay(d, rows.map((x, j) => (j === i ? { ...x, closes_at: e.target.value } : x)))}
                  className={`${ui.input} mt-0`}
                />
                {i > 0 && (
                  <button type="button" aria-label="Remover turno" onClick={() => setDay(d, rows.filter((_, j) => j !== i))} className="px-2 text-xl text-stone-500">
                    ×
                  </button>
                )}
              </div>
            ))}
            {open && rows.length < 2 && (
              <button
                type="button"
                onClick={() => setDay(d, [...rows, { weekday: d, opens_at: "11:00", closes_at: "14:00" }])}
                className="mt-2 text-sm text-stone-600 underline"
              >
                + Adicionar outro turno
              </button>
            )}
          </div>
        );
      })}
      <p className="text-xs text-stone-500">Se fechar depois da meia-noite, é só colocar, por exemplo, 18:00 às 02:00.</p>
    </div>
  );
}
