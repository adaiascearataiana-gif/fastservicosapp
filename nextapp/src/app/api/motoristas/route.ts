import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchMotoristas } from "@/lib/fetchData";
import { supabaseInsert, supabaseUpdate } from "@/lib/supabase";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  const { motoristas, demo } = await fetchMotoristas(session.token);
  return NextResponse.json({ motoristas, demo });
}

export async function POST(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const nome = String(body.nome ?? "").trim();
    if (!nome) {
      return NextResponse.json({ erro: "Nome é obrigatório" }, { status: 400 });
    }
    const dados = {
      id: body.id || undefined,
      nome,
      apelido: body.apelido ?? "",
      telefone: body.telefone ?? "",
      whatsapp: body.whatsapp ?? "",
      email: body.email ?? "",
      doc: body.documento ?? body.doc ?? "",
      endereco: body.endereco ?? "",
      obs: body.obs ?? "",
      placa: body.placa ?? "",
      modelo: body.modelo ?? "",
      ativo: body.ativo !== false,
      dataCadastro: new Date().toISOString(),
      documentos: body.documentos ?? [],
      fotos: body.fotos ?? [],
    };
    const linha = await supabaseInsert("motoristas", { dados }, session.token);
    return NextResponse.json({ motorista: linha, ok: true }, { status: 201 });
  } catch (e: unknown) {
    return NextResponse.json(
      { erro: (e instanceof Error ? e.message : String(e)) },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ erro: "id obrigatório" }, { status: 400 });
    }
    const dados = {
      nome: body.nome ?? "",
      apelido: body.apelido ?? "",
      telefone: body.telefone ?? "",
      whatsapp: body.whatsapp ?? "",
      email: body.email ?? "",
      doc: body.documento ?? body.doc ?? "",
      endereco: body.endereco ?? "",
      obs: body.obs ?? "",
      placa: body.placa ?? "",
      modelo: body.modelo ?? "",
      ativo: body.ativo !== false,
      dataCadastro: body.dataCadastro ?? new Date().toISOString(),
      documentos: body.documentos ?? [],
      fotos: body.fotos ?? [],
    };
    const linha = await supabaseUpdate("motoristas", id, { dados }, session.token);
    return NextResponse.json({ motorista: linha, ok: true });
  } catch (e: unknown) {
    return NextResponse.json(
      { erro: (e instanceof Error ? e.message : String(e)) },
      { status: 500 },
    );
  }
}
