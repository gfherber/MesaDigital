export type BusinessHour = {
  weekday: number; // 0 = domingo
  opens_at: string; // "HH:MM" ou "HH:MM:SS"
  closes_at: string;
};

export type OpenStatus =
  | { open: true; closesAt: string }
  | { open: false; next: { weekday: number; time: string; label: string } | null };

export const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function hhmm(t: string): string {
  return t.slice(0, 5);
}

/** Dia da semana e minutos desde a meia-noite no fuso do restaurante. */
export function localClock(now: Date, timeZone: string): { weekday: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { weekday, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

export function getOpenStatus(hours: BusinessHour[], now: Date, timeZone: string): OpenStatus {
  const { weekday, minutes } = localClock(now, timeZone);
  const yesterday = (weekday + 6) % 7;

  for (const h of hours) {
    const o = toMinutes(h.opens_at);
    const c = toMinutes(h.closes_at);
    const crosses = c <= o;
    if (!crosses && h.weekday === weekday && minutes >= o && minutes < c) {
      return { open: true, closesAt: hhmm(h.closes_at) };
    }
    if (crosses && h.weekday === weekday && minutes >= o) {
      return { open: true, closesAt: hhmm(h.closes_at) };
    }
    if (crosses && h.weekday === yesterday && minutes < c) {
      return { open: true, closesAt: hhmm(h.closes_at) };
    }
  }

  // Próxima abertura: procura nos próximos 7 dias
  for (let offset = 0; offset <= 7; offset++) {
    const day = (weekday + offset) % 7;
    const candidates = hours
      .filter((h) => h.weekday === day)
      .map((h) => toMinutes(h.opens_at))
      .filter((o) => offset > 0 || o > minutes)
      .sort((a, b) => a - b);
    if (candidates.length) {
      const m = candidates[0];
      const time = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      const dayLabel = offset === 0 ? "hoje" : offset === 1 ? "amanhã" : WEEKDAYS[day];
      return { open: false, next: { weekday: day, time, label: `${dayLabel} às ${time}` } };
    }
  }
  return { open: false, next: null };
}
