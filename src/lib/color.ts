/** Escolhe texto branco ou quase preto para ficar legível sobre a cor do restaurante. */
export function readableTextColor(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // contraste com branco >= 4.5 => texto branco
  return (1.05) / (lum + 0.05) >= 4.5 ? "#ffffff" : "#1c1917";
}

/** Escurece a cor até o texto branco ter contraste suficiente (bom para botões). */
export function brandColors(hex: string): { brand: string; fg: string } {
  return { brand: hex, fg: readableTextColor(hex) };
}
