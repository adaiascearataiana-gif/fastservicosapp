import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import QRCode from "qrcode";
import { criarLinha, qrAtivo, sha } from "@/lib/qr";

export async function POST() {
  if (!qrAtivo) return Response.json({ erro: "indisponivel" }, { status: 503 });
  const segredo = randomBytes(32).toString("hex");
  const id = await criarLinha(sha(segredo));
  if (!id) return Response.json({ erro: "falha" }, { status: 502 });

  (await cookies()).set("qr_seg", segredo, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/qr",
    maxAge: 150,
  });

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const svg = await QRCode.toString(`${proto}://${host}/aprovar?c=${id}`, {
    type: "svg",
    margin: 1,
    width: 240,
  });
  return Response.json({ id, svg });
}
