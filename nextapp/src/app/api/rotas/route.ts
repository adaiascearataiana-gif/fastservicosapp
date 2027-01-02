import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchRotas } from "@/lib/fetchData";
import { supabaseGet, supabaseInsert, supabaseUpdate } from "@/lib/supabase";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  try {
    const rows = await supabaseGet("rotas", "select=*", session.token);
    const { rotas, demo } = await fetchRotas(session.token);
    return NextResponse.json({
      rotas,
      demo,
      testeSupabase: { ok: true, total: rows.length },
    });
  } catch (e: unknown) {
    return NextResponse.json(
      { erro: e instanceof Error ? e.message : String(e) },
      { status: 502 },
    );
  }
}

export async function POST(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const cliente = String(body.cliente ?? "").trim();
    if (!cliente) {
      return NextResponse.json({ erro: "Cliente é obrigatório" }, { status: 400 });
    }
    const linha = await supabaseInsert("rotas", {
      data: body.data || new Date().toISOString().slice(0, 10),
      cliente,
      origem: body.origem ?? "",
      destino: body.destino ?? "",
      pagamento: body.pagamento ?? "",
      status: body.status ?? "Pendente",
      statusexecucao: body.statusexecucao ?? "EM ROTA",
      valor: Number(body.valor) || 0,
    }, session.token);
    return NextResponse.json({ rota: linha, ok: true }, { status: 201 });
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
    const cliente = String(body.cliente ?? "").trim();
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ erro: "id obrigatório" }, { status: 400 });
    }
    if (!cliente) {
      return NextResponse.json({ erro: "Cliente é obrigatório" }, { status: 400 });
    }
    const statusExecucao = String(body.statusexecucao ?? "EM ROTA");
    if (!["PENDENTE", "EM ROTA", "CONCLUÍDA"].includes(statusExecucao.toUpperCase())) {
      return NextResponse.json({ erro: "Status de execução inválido" }, { status: 400 });
    }
    const linha = await supabaseUpdate("rotas", id, {
      data: body.data || new Date().toISOString().slice(0, 10),
      cliente,
      origem: body.origem ?? "",
      destino: body.destino ?? "",
      pagamento: body.pagamento ?? "",
      status: body.status ?? "Pendente",
      statusexecucao: statusExecucao.toUpperCase(),
      valor: Number(body.valor) || 0,
    }, session.token);
    return NextResponse.json({ rota: linha, ok: true });
  } catch (error: unknown) {
    return NextResponse.json(
      { erro: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}
