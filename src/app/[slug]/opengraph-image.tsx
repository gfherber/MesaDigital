import { ImageResponse } from "next/og";
import { APP } from "@/lib/config";
import { mediaUrl } from "@/lib/env";
import { getPublicMenu } from "@/lib/menu";
import { readableTextColor } from "@/lib/color";

export const alt = "Cardápio digital";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// O logo é salvo em PNG justamente para aparecer aqui (o gerador não lê WebP).
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const menu = await getPublicMenu(slug);
  const name = menu?.restaurant.name ?? APP.name;
  const bg = menu?.restaurant.primary_color ?? APP.defaultColor;
  const fg = readableTextColor(bg);
  const logo = mediaUrl(menu?.restaurant.logo_path);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center", background: bg, color: fg, padding: 60,
        }}
      >
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} width={220} height={220} alt="" style={{ borderRadius: 40, background: "#fff", objectFit: "cover" }} />
        ) : (
          <div
            style={{
              width: 220, height: 220, borderRadius: 40, background: "rgba(255,255,255,0.25)",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 120, fontWeight: 700,
            }}
          >
            {name.slice(0, 1)}
          </div>
        )}
        <div style={{ fontSize: 72, fontWeight: 700, marginTop: 40, textAlign: "center" }}>{name}</div>
        <div style={{ fontSize: 36, marginTop: 16, opacity: 0.9 }}>Veja o cardápio e peça pelo WhatsApp</div>
      </div>
    ),
    size,
  );
}
