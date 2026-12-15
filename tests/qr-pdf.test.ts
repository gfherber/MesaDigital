import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { buildQrPdf } from "@/lib/qr/pdf";

describe("buildQrPdf", () => {
  it("gera 4 cartões por página", async () => {
    const bytes = await buildQrPdf({
      restaurantName: "Lanche do Zé 🍔", menuUrl: "https://cardapiozap.app/lanche-do-ze",
      tables: [1, 2, 3, 4, 5], includeCounter: true, color: "#ea580c",
    });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(2); // 6 cartões
    expect(doc.getTitle()).toContain("Lanche do Zé");
  });
});
