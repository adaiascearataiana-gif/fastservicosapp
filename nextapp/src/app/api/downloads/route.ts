import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { KEY, RAIZ } from "@/lib/supabase";

// Reassina um arquivo privado já registrado, sem confiar em URLs arbitrárias.
export async function GET(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();

  try {
    const requested = new URL(req.url).searchParams.get("url");
    if (!requested) {
      return NextResponse.json({ erro: "URL do arquivo obrigatória." }, { status: 400 });
    }

    const original = new URL(requested);
    if (original.origin !== RAIZ) {
      return NextResponse.json({ erro: "Origem do arquivo não permitida." }, { status: 400 });
    }

    const prefix = "/storage/v1/object/sign/documentos/";
    const publicPrefix = "/storage/v1/object/public/documentos/";
    const objectPath = original.pathname.startsWith(prefix)
      ? original.pathname.slice(prefix.length)
      : original.pathname.startsWith(publicPrefix)
        ? original.pathname.slice(publicPrefix.length)
        : "";
    if (!objectPath) {
      return NextResponse.json({ erro: "Caminho de arquivo não permitido." }, { status: 400 });
    }

    const path = decodeURIComponent(objectPath);
    if (!path || path.includes("..") || path.includes(String.fromCharCode(92)) || path.startsWith("/")) {
      return NextResponse.json({ erro: "Caminho de arquivo inválido." }, { status: 400 });
    }

    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    const signed = await fetch(RAIZ + "/storage/v1/object/sign/documentos/" + encodedPath, {
      method: "POST",
      headers: {
        apikey: KEY,
        Authorization: "Bearer " + session.token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expiresIn: 3600 }),
      cache: "no-store",
    });
    if (!signed.ok) {
      return NextResponse.json(
        { erro: "Não foi possível renovar o acesso ao arquivo." },
        { status: signed.status === 401 || signed.status === 403 ? 403 : 502 },
      );
    }

    const payload = await signed.json() as { signedURL?: string };
    if (!payload.signedURL) {
      return NextResponse.json({ erro: "Storage não retornou um link assinado." }, { status: 502 });
    }
    const destination = payload.signedURL.startsWith("http")
      ? payload.signedURL
      : RAIZ + "/storage/v1" + (payload.signedURL.startsWith("/") ? "" : "/") + payload.signedURL;
    return NextResponse.redirect(destination, 302);
  } catch {
    return NextResponse.json({ erro: "URL de arquivo inválida." }, { status: 400 });
  }
}
