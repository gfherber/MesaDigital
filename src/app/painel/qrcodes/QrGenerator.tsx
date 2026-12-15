"use client";

import { useState } from "react";
import Link from "next/link";
import { LIMITS } from "@/lib/config";
import { ui } from "@/components/ui";

export function QrGenerator({ restaurantName, menuUrl, displayUrl, color, logoUrl, acceptsTable }: {
  restaurantName: string; menuUrl: string; displayUrl: string; color: string; logoUrl: string | null; acceptsTable: boolean;
}) {
  const [tables, setTables] = useState(10);
  const [counter, setCounter] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const { buildQrPdf } = await import("@/lib/qr/pdf"); // carrega só quando precisa
      let logoPng: Uint8Array | null = null;
      if (logoUrl) {
        const res = await fetch(logoUrl).catch(() => null);
        if (res?.ok) logoPng = new Uint8Array(await res.arrayBuffer());
      }
      const n = acceptsTable ? Math.max(0, Math.min(LIMITS.maxTables, tables)) : 0;
      const bytes = await buildQrPdf({
        restaurantName, menuUrl, color, logoPng, includeCounter: counter || n === 0,
        tables: Array.from({ length: n }, (_, i) => i + 1),
      });
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `qrcodes-${displayUrl.split("/").pop()}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      console.error(e);
      setError("Não foi possível gerar o PDF. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className={ui.h1}>QR Codes e link</h1>

      <div className={`${ui.card} space-y-3`}>
        <p className="font-bold">Link do seu cardápio</p>
        <p className="break-all rounded-xl bg-stone-100 p-3 font-mono text-sm">{displayUrl}</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={ui.secondary}
            onClick={async () => { await navigator.clipboard.writeText(menuUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
          >
            {copied ? "Copiado!" : "Copiar link"}
          </button>
          <a
            className={ui.secondary}
            href={`https://wa.me/?text=${encodeURIComponent(`Veja nosso cardápio e faça seu pedido: ${menuUrl}`)}`}
            target="_blank"
          >
            Enviar no WhatsApp
          </a>
        </div>
        <p className="text-xs text-stone-500">Dica: coloque o link na bio do Instagram e no status do WhatsApp.</p>
      </div>

      <div className={`${ui.card} space-y-4`}>
        <p className="font-bold">QR Codes para imprimir</p>
        {acceptsTable ? (
          <label className={ui.label}>
            Quantas mesas?
            <input type="number" min={0} max={LIMITS.maxTables} value={tables}
              onChange={(e) => setTables(Number(e.target.value) || 0)} className={ui.input} />
            <span className="mt-1 block text-xs font-normal text-stone-500">Cada mesa ganha um QR próprio: o pedido já chega com o número da mesa.</span>
          </label>
        ) : (
          <p className="text-sm text-stone-600">
            Pedido na mesa está desligado. <Link href="/painel/entrega" className="underline">Ligar em Entrega</Link>.
          </p>
        )}
        <label className="flex items-center gap-3">
          <input type="checkbox" className="h-5 w-5 accent-green-700" checked={counter} onChange={(e) => setCounter(e.target.checked)} />
          Incluir um QR geral (balcão, vitrine, panfleto)
        </label>
        {error && <p className={ui.error}>{error}</p>}
        <button type="button" onClick={generate} disabled={busy} className={`${ui.primary} w-full`}>
          {busy ? "Gerando PDF..." : "Baixar PDF para imprimir"}
        </button>
        <p className="text-xs text-stone-500">4 QR Codes por folha A4, com linha de corte.</p>
      </div>
    </div>
  );
}
