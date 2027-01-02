import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { KEY, RAIZ } from "@/lib/supabase";
import { validateDocumentUpload } from "@/lib/upload-validation";

async function removerObjeto(nome: string, token: string): Promise<boolean> {
  try {
    const response = await fetch(`${RAIZ}/storage/v1/object/documentos/${nome}`, {
      method: "DELETE",
      headers: { apikey: KEY, Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();

  try {
    const form = await req.formData();
    const arquivo = form.get("arquivo");
    if (!(arquivo instanceof File)) {
      return NextResponse.json({ erro: "Nenhum arquivo enviado." }, { status: 400 });
    }

    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    const erroValidacao = validateDocumentUpload(arquivo.type, arquivo.size, bytes);
    if (erroValidacao) {
      const status = arquivo.size > 10 * 1024 * 1024 ? 413 : 415;
      return NextResponse.json({ erro: erroValidacao }, { status });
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
      body: bytes,
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return NextResponse.json(
        { erro: `Storage recusou o upload (HTTP ${response.status}): ${detail.slice(0, 200)}` },
        { status: response.status === 401 || response.status === 403 ? 403 : 502 },
      );
    }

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
      const removido = await removerObjeto(nome, session.token);
      return NextResponse.json(
        { erro: removido
          ? "Arquivo enviado, mas o link privado não foi criado; o arquivo temporário foi removido."
          : "Arquivo enviado, mas o link privado falhou e a limpeza automática não foi confirmada. O objeto precisa de revisão." },
        { status: 502 },
      );
    }

    const signed = await signedResponse.json() as { signedURL?: string };
    if (!signed.signedURL) {
      const removido = await removerObjeto(nome, session.token);
      return NextResponse.json(
        { erro: removido
          ? "Storage não retornou link assinado; o arquivo temporário foi removido."
          : "Storage não retornou link assinado e a limpeza automática não foi confirmada." },
        { status: 502 },
      );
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

function storageObjectName(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.origin !== RAIZ) return null;
    const prefix = "/storage/v1/object/sign/documentos/";
    const publicPrefix = "/storage/v1/object/public/documentos/";
    const raw = url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length)
      : url.pathname.startsWith(publicPrefix) ? url.pathname.slice(publicPrefix.length) : "";
    if (!raw || raw.includes("/")) return null;
    const name = decodeURIComponent(raw);
    return /^[a-zA-Z0-9_-]{1,24}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(pdf|jpg|png|webp)$/i.test(name) ? name : null;
  } catch { return null; }
}

// Invoked by the client only after the parent record save succeeds.
export async function DELETE(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();
  let body: { url?: unknown };
  try { body = await req.json() as { url?: unknown }; }
  catch { return NextResponse.json({ erro: "Corpo JSON inválido." }, { status: 400 }); }
  const nome = storageObjectName(body.url);
  if (!nome) return NextResponse.json({ erro: "Anexo inválido ou fora do bucket permitido." }, { status: 400 });
  try {
    const response = await fetch(`${RAIZ}/storage/v1/object/documentos/${encodeURIComponent(nome)}`, {
      method: "DELETE",
      headers: { apikey: KEY, Authorization: `Bearer ${session.token}` },
      cache: "no-store",
    });
    if (response.status === 404) return NextResponse.json({ ok: true, jaAusente: true });
    if (!response.ok) return NextResponse.json({ erro: "Storage não confirmou a exclusão do anexo." }, { status: response.status === 401 || response.status === 403 ? 403 : 502 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ erro: "Falha de comunicação com Storage; exclusão não confirmada." }, { status: 502 });
  }
}
