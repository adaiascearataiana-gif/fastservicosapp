import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { KEY, RAIZ } from "@/lib/supabase";

// UploadAnexos stores only generated UUID filenames at the bucket root.
// Never accept arbitrary bucket paths or URLs from the caller.
function storageObjectName(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.origin !== RAIZ) return null;
    const prefix = "/storage/v1/object/sign/documentos/";
    const publicPrefix = "/storage/v1/object/public/documentos/";
    const raw = url.pathname.startsWith(prefix)
      ? url.pathname.slice(prefix.length)
      : url.pathname.startsWith(publicPrefix)
        ? url.pathname.slice(publicPrefix.length)
        : "";
    if (!raw || raw.includes("/")) return null;
    const name = decodeURIComponent(raw);
    return /^[a-zA-Z0-9_-]{1,24}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png|webp)$/i.test(name)
      ? name : null;
  } catch {
    return null;
  }
}

export async function DELETE(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();

  let body: { url?: unknown };
  try {
    body = await req.json() as { url?: unknown };
  } catch {
    return NextResponse.json({ erro: "Corpo JSON inválido." }, { status: 400 });
  }
  const nome = storageObjectName(body.url);
  if (!nome) {
    return NextResponse.json({ erro: "Anexo inválido ou fora do bucket permitido." }, { status: 400 });
  }

  try {
    const response = await fetch(`${RAIZ}/storage/v1/object/documentos/${encodeURIComponent(nome)}`, {
      method: "DELETE",
      headers: { apikey: KEY, Authorization: `Bearer ${session.token}` },
      cache: "no-store",
    });
    if (response.status === 404) return NextResponse.json({ ok: true, jaAusente: true });
    if (!response.ok) {
      return NextResponse.json({ erro: "Storage não confirmou a exclusão do anexo." }, {
        status: response.status === 401 || response.status === 403 ? 403 : 502,
      });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ erro: "Falha de comunicação com Storage; exclusão não confirmada." }, { status: 502 });
  }
}
