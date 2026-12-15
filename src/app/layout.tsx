import type { Metadata, Viewport } from "next";
import { APP } from "@/lib/config";
import { SITE_URL } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${APP.name} - ${APP.tagline}`, template: `%s | ${APP.name}` },
  description: "Cardápio digital com pedido direto no WhatsApp, sem comissão por pedido.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
