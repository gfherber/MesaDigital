import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage } from "pdf-lib";
import QRCode from "qrcode";

export type QrPdfInput = {
  restaurantName: string;
  menuUrl: string; // ex.: https://cardapiozap.app/lanche-do-ze
  tables: number[]; // [] = só o QR geral do balcão
  includeCounter: boolean;
  color: string; // #rrggbb
  logoPng?: Uint8Array | null;
};

const A4 = { w: 595.28, h: 841.89 };

function hexToRgb(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** A fonte padrão do PDF não tem todos os caracteres: troca o que não couber. */
function safeText(font: PDFFont, text: string): string {
  try {
    font.encodeText(text);
    return text;
  } catch {
    const plain = text.normalize("NFD").replace(/\p{Diacritic}/gu, "");
    return [...plain].map((ch) => { try { font.encodeText(ch); return ch; } catch { return ""; } }).join("");
  }
}

function centered(page: ReturnType<PDFDocument["addPage"]>, font: PDFFont, text: string, size: number, cx: number, y: number, color = rgb(0.1, 0.1, 0.1)) {
  let s = size;
  while (font.widthOfTextAtSize(text, s) > 230 && s > 8) s -= 1;
  page.drawText(text, { x: cx - font.widthOfTextAtSize(text, s) / 2, y, size: s, font, color });
}

/** Gera um PDF A4 com 4 cartões por página (2 x 2), um por mesa. */
export async function buildQrPdf(input: QrPdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`QR Codes - ${input.restaurantName}`);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  let logo: PDFImage | null = null;
  if (input.logoPng) {
    try { logo = await pdf.embedPng(input.logoPng); } catch { logo = null; }
  }
  const color = hexToRgb(input.color);
  const name = safeText(bold, input.restaurantName);

  const cards: { label: string; url: string }[] = [
    ...(input.includeCounter ? [{ label: "Cardápio", url: input.menuUrl }] : []),
    ...input.tables.map((n) => ({ label: `Mesa ${n}`, url: `${input.menuUrl}?mesa=${n}` })),
  ];

  const cardW = A4.w / 2;
  const cardH = A4.h / 2;
  let page = pdf.addPage([A4.w, A4.h]);

  for (let i = 0; i < cards.length; i++) {
    if (i > 0 && i % 4 === 0) page = pdf.addPage([A4.w, A4.h]);
    const col = i % 2;
    const row = Math.floor((i % 4) / 2);
    const x0 = col * cardW;
    const y0 = A4.h - (row + 1) * cardH;
    const cx = x0 + cardW / 2;

    // linha de corte tracejada
    page.drawRectangle({ x: x0 + 8, y: y0 + 8, width: cardW - 16, height: cardH - 16, borderColor: rgb(0.8, 0.8, 0.8), borderWidth: 0.5, borderDashArray: [4, 4] });
    page.drawRectangle({ x: x0 + 8, y: y0 + cardH - 58, width: cardW - 16, height: 50, color });

    let top = y0 + cardH - 70;
    if (logo) {
      const s = 54;
      page.drawImage(logo, { x: cx - s / 2, y: top - s, width: s, height: s });
      top -= s + 8;
    }
    const nameY = top - 16;
    centered(page, bold, name, 18, cx, nameY);
    centered(page, bold, safeText(bold, cards[i].label), 26, cx, y0 + cardH - 42, rgb(1, 1, 1));

    // QR o maior possível entre o nome e o rodapé, centralizado
    const png = await QRCode.toDataURL(cards[i].url, { margin: 1, width: 800, errorCorrectionLevel: "M" });
    const qr = await pdf.embedPng(png);
    const bottom = y0 + 60;
    const space = nameY - 12 - bottom;
    const qs = Math.min(230, space);
    page.drawImage(qr, { x: cx - qs / 2, y: bottom + (space - qs) / 2, width: qs, height: qs });
    centered(page, regular, "Aponte a câmera do celular", 12, cx, y0 + 44);
    centered(page, regular, "e faça seu pedido pelo WhatsApp", 12, cx, y0 + 29);
  }
  return pdf.save();
}
