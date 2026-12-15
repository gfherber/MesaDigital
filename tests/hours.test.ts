import { describe, expect, it } from "vitest";
import { getOpenStatus, type BusinessHour } from "@/lib/hours";

const TZ = "America/Sao_Paulo"; // UTC-3, sem horário de verão
// 2026-12-16 é uma quarta-feira (weekday 3)
const at = (iso: string) => new Date(`${iso}-03:00`);

const lunchAndDinner: BusinessHour[] = [
  { weekday: 3, opens_at: "11:00", closes_at: "14:00" },
  { weekday: 3, opens_at: "18:00:00", closes_at: "23:00:00" },
  { weekday: 5, opens_at: "18:00", closes_at: "02:00" }, // sexta, vira a meia-noite
];

describe("getOpenStatus", () => {
  it("aberto no almoço", () => {
    expect(getOpenStatus(lunchAndDinner, at("2026-12-16T12:30:00"), TZ)).toEqual({ open: true, closesAt: "14:00" });
  });

  it("fechado entre almoço e jantar mostra a próxima abertura de hoje", () => {
    const s = getOpenStatus(lunchAndDinner, at("2026-12-16T15:00:00"), TZ);
    expect(s).toEqual({ open: false, next: { weekday: 3, time: "18:00", label: "hoje às 18:00" } });
  });

  it("fecha exatamente no horário de fechamento", () => {
    expect(getOpenStatus(lunchAndDinner, at("2026-12-16T14:00:00"), TZ).open).toBe(false);
  });

  it("depois do jantar de quarta, próxima abertura é sexta", () => {
    const s = getOpenStatus(lunchAndDinner, at("2026-12-16T23:30:00"), TZ);
    expect(s).toEqual({ open: false, next: { weekday: 5, time: "18:00", label: "sexta às 18:00" } });
  });

  it("intervalo que vira a meia-noite fica aberto na madrugada de sábado", () => {
    expect(getOpenStatus(lunchAndDinner, at("2026-12-19T01:30:00"), TZ)).toEqual({ open: true, closesAt: "02:00" });
    expect(getOpenStatus(lunchAndDinner, at("2026-12-19T02:30:00"), TZ).open).toBe(false);
  });

  it("amanhã", () => {
    const h: BusinessHour[] = [{ weekday: 4, opens_at: "08:00", closes_at: "12:00" }];
    const s = getOpenStatus(h, at("2026-12-16T20:00:00"), TZ);
    expect(s.open === false && s.next?.label).toBe("amanhã às 08:00");
  });

  it("sem horários cadastrados", () => {
    expect(getOpenStatus([], at("2026-12-16T12:00:00"), TZ)).toEqual({ open: false, next: null });
  });

  it("usa o fuso do restaurante e não o do servidor", () => {
    // 01:00 UTC de quinta = 22:00 de quarta em São Paulo
    expect(getOpenStatus(lunchAndDinner, new Date("2026-12-17T01:00:00Z"), TZ).open).toBe(true);
  });
});
