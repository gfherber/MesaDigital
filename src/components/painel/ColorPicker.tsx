"use client";

const PRESETS = ["#ea580c", "#dc2626", "#be123c", "#7c3aed", "#2563eb", "#0891b2", "#16a34a", "#ca8a04", "#78350f", "#1c1917"];

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div>
      <span className="block text-sm font-semibold">Cor principal</span>
      <div className="mt-2 flex flex-wrap gap-2">
        {PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Cor ${c}`}
            aria-pressed={value.toLowerCase() === c}
            onClick={() => onChange(c)}
            className={`h-11 w-11 rounded-full ring-offset-2 ${value.toLowerCase() === c ? "ring-2 ring-stone-900" : ""}`}
            style={{ background: c }}
          />
        ))}
        <label className="flex h-11 items-center gap-2 rounded-full border border-stone-300 bg-white px-3 text-sm">
          Outra
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-7 w-7 cursor-pointer border-0 bg-transparent p-0" />
        </label>
      </div>
    </div>
  );
}
