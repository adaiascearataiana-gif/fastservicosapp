import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { KEY, RAIZ } from "@/lib/supabase";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const TIPOS_PERMITIDOS = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export async function POST(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();

  try {
    const form = await req.formData();
    const arquivo = form.get("arquivo");
    if (!(arquivo instanceof File)) {
      return NextResponse.json({ erro: "Nenhum arquivo enviado" }, { status: 400 });
    }
    if (arquivo.size <= 0 || arquivo.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ erro: "Arquivo vazio ou acima do limite de 10 MB" }, { status: 413 });
    }
    if (!TIPOS_PERMITIDOS.has(arquivo.type)) {
      return NextResponse.json({ erro: "Tipo de arquivo não permitido" }, { status: 415 });
    }

    const tipo = String(form.get("tipo") ?? "doc").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "doc";
    const extensao = arquivo.type === "application/pdf" ? "pdf"
      : arquivo.type === "image/jpeg" ? "jpg"
      : arquivo.type === "image/png" ? "png" : "webp";
    const nome = `${tipo}-${crypto.randomUUID()}.${extensao}`;
    const url = `${RAIZ}/storage/v1/object/documentos/${nome}`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${session.token}`,
        "Content-Type": arquivo.type,
        "x-upsert": "false",
      },
      body: await arquivo.arrayBuffer(),
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return NextResponse.json(
        { erro: `Storage recusou o upload (HTTP ${response.status}): ${detail.slice(0, 200)}` },
        { status: response.status === 401 || response.status === 403 ? 403 : 502 },
      );
    }

    // O link assinado expira em uma hora; o bucket deve permanecer privado.
    const signedResponse = await fetch(`${RAIZ}/storage/v1/object/sign/documentos/${nome}`, {
      method: "POST",
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${session.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expiresIn: 3600 }),
      cache: "no-store",
    });
    if (!signedResponse.ok) {
      return NextResponse.json(
        { erro: "Arquivo enviado, mas não foi possível gerar o link privado. Verifique as políticas do bucket." },
        { status: 502 },
      );
    }
    const signed = await signedResponse.json() as { signedURL?: string };
    if (!signed.signedURL) {
      return NextResponse.json({ erro: "Storage não retornou um link assinado." }, { status: 502 });
    }
    const signedUrl = signed.signedURL.startsWith("http")
      ? signed.signedURL
      : `${RAIZ}/storage/v1${signed.signedURL.startsWith("/") ? "" : "/"}${signed.signedURL}`;

    return NextResponse.json({ url: signedUrl, nome, ok: true }, { status: 201 });
  } catch (error: unknown) {
    return NextResponse.json(
      { erro: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}
