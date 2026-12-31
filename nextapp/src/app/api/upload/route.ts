import { NextResponse } from "next/server";

// Upload de documentos/fotos para o Storage do Supabase (bucket "documentos").
// Recebe multipart/form-data com o campo "arquivo" e opcional "tipo".
// Retorna a URL pública do arquivo.

const SUPABASE_URL =
  /^https?:\/\//.test(process.env.SUPABASE_URL ?? "")
    ? process.env.SUPABASE_URL!.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "")
    : "https://yhxuplhohhetzloxvgku.supabase.co";

const KEY = "sb_publishable_jlsorkXci3_0Hla7gt8z1g_pe6zOT19";
const LEGACY_ANON =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InloeHVwbGhvaGhldHpsb3h2Z2t1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc3NzE5NjEsImV4cCI6MjEwMzM0Nzk2MX0.hDrwukZjj74gPR_tX1dl3nWMj5I1snXQl0_JvIukdRs";

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const arquivo = form.get("arquivo");
    if (!arquivo || !(arquivo instanceof File)) {
      return NextResponse.json({ erro: "Nenhum arquivo enviado" }, { status: 400 });
    }
    const tipo = String(form.get("tipo") ?? "doc");
    const ext = arquivo.name.split(".").pop() || "bin";
    const nome = `${tipo}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const body = await arquivo.arrayBuffer();
    const url = `${SUPABASE_URL}/storage/v1/object/public/documentos/${nome}`;

    const headers: Record<string, string> = {
      "Content-Type": arquivo.type || "application/octet-stream",
      "x-upsert": "false",
    };

    async function enviar(chave: string) {
      return fetch(url, {
        method: "POST",
        headers: { ...headers, apikey: chave, Authorization: `Bearer ${chave}` },
        body,
      });
    }

    let resp = await enviar(KEY);
    if (resp.status === 401) resp = await enviar(LEGACY_ANON);
    if (!resp.ok) {
      const corpo = await resp.text().catch(() => "");
      throw new Error(`Storage POST: HTTP ${resp.status} — ${corpo.slice(0, 300)}`);
    }

    // URL pública acessível (bucket público).
    return NextResponse.json(
      { url: `${SUPABASE_URL}/storage/v1/object/public/documentos/${nome}`, nome, ok: true },
      { status: 201 },
    );
  } catch (e: unknown) {
    const mensagem = e instanceof Error ? e.message : String(e);
    return NextResponse.json(
      { erro: mensagem },
      { status: 500 },
    );
  }
}
