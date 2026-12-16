"use client";

import imageCompression from "browser-image-compression";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { mediaUrl } from "@/lib/env";
import { LIMITS } from "@/lib/config";

/**
 * Comprime a foto no próprio celular e envia para o Storage do Supabase.
 * kind "logo" vira PNG 512px (para aparecer na prévia do WhatsApp); "item" e "cover" viram WebP 1200px.
 */
export function ImageUpload({
  restaurantId, kind, value, onChange, label,
}: {
  restaurantId: string;
  kind: "logo" | "item" | "cover";
  value: string | null;
  onChange: (path: string | null) => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = mediaUrl(value);

  async function handle(file: File) {
    setError(null);
    if (!file.type.startsWith("image/")) return setError("Escolha uma imagem.");
    if (file.size > 25 * 1024 * 1024) return setError("Imagem muito grande (máximo 25 MB).");
    setBusy(true);
    try {
      const logo = kind === "logo";
      const compressed = await imageCompression(file, {
        maxWidthOrHeight: logo ? 512 : LIMITS.imageMaxWidth,
        maxSizeMB: logo ? 0.3 : LIMITS.imageMaxSizeMB,
        fileType: logo ? "image/png" : "image/webp",
        useWebWorker: true,
      });
      const ext = logo ? "png" : "webp";
      const folder = logo ? "logo" : kind === "cover" ? "cover" : "items";
      const path = `${restaurantId}/${folder}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await createClient().storage.from("media").upload(path, compressed, {
        contentType: compressed.type,
        cacheControl: "31536000",
        upsert: false,
      });
      if (upErr) throw upErr;
      onChange(path);
    } catch (e) {
      console.error(e);
      setError("Não deu para enviar a foto. Verifique a internet e tente de novo.");
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  }

  return (
    <div>
      <span className="block text-sm font-semibold">{label}</span>
      <div className="mt-1 flex items-center gap-3">
        <div className={`flex h-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-stone-100 text-2xl text-stone-400 ${kind === "cover" ? "w-36" : "w-20"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- prévia local */}
          {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : "📷"}
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" disabled={busy} onClick={() => ref.current?.click()} className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 font-semibold disabled:opacity-50">
            {busy ? "Enviando..." : url ? "Trocar foto" : "Escolher foto"}
          </button>
          {url && !busy && (
            <button type="button" onClick={() => onChange(null)} className="text-left text-sm text-red-700 underline">
              Remover
            </button>
          )}
        </div>
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handle(e.target.files[0])} />
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}
