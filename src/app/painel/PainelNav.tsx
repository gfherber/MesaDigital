"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/painel", label: "Pedidos", icon: "🧾" },
  { href: "/painel/cardapio", label: "Cardápio", icon: "📋" },
  { href: "/painel/entrega", label: "Entrega", icon: "🛵" },
  { href: "/painel/qrcodes", label: "QR Code", icon: "🔳" },
  { href: "/painel/ajustes", label: "Ajustes", icon: "⚙️" },
];

export function PainelNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]" aria-label="Menu do painel">
      <ul className="mx-auto grid max-w-3xl grid-cols-5">
        {LINKS.map((l) => {
          const active = l.href === "/painel" ? path === "/painel" : path.startsWith(l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-xs font-semibold ${active ? "text-green-700" : "text-stone-500"}`}
              >
                <span className="text-xl" aria-hidden>{l.icon}</span>
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
