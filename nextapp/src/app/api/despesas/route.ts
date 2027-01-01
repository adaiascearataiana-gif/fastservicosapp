import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchDespesas } from "@/lib/fetchData";
import { supabaseInsert, supabaseUpdate } from "@/lib/supabase";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  const { despesas, demo } = await fetchDespesas(session.token);
  return NextResponse.json({ despesas, demo });
}

export async function POST(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const descricao = String(body.descricao ?? "").trim();
    if (!descricao) {
      return NextResponse.json({ erro: "Descrição é obrigatória" }, { status: 400 });
    }
    const linha = await supabaseInsert("despesas", {
      descricao,
      local: body.local ?? "",
      categoria: body.categoria ?? "Geral",
      data: body.data || new Date().toISOString().slice(0, 10),
      valor: Number(body.valor) || 0,
      forma_pgto: body.formaPgto ?? body.forma_pgto ?? "",
      nome_cartao: body.nomeCartao ?? body.nome_cartao ?? "",
      documentos: body.documentos ?? [],
    }, session.token);
    return NextResponse.json({ despesa: linha, ok: true }, { status: 201 });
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
    const linha = await supabaseUpdate("despesas", id, {
      descricao: body.descricao ?? "",
      local: body.local ?? "",
      categoria: body.categoria ?? "Geral",
      data: body.data || undefined,
      valor: Number(body.valor) || 0,
      forma_pgto: body.formaPgto ?? body.forma_pgto ?? "",
      nome_cartao: body.nomeCartao ?? body.nome_cartao ?? "",
      documentos: body.documentos ?? [],
    }, session.token);
    return NextResponse.json({ despesa: linha, ok: true });
  } catch (e: unknown) {
    return NextResponse.json(
      { erro: (e instanceof Error ? e.message : String(e)) },
      { status: 500 },
    );
  }
}
