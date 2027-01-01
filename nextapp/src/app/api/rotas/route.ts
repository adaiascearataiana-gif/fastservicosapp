import { NextResponse } from "next/server";
import { fetchRotas } from "@/lib/fetchData";
import { supabaseGet, supabaseInsert } from "@/lib/supabase";

export async function GET() {
  try {
    // Teste direto para expor o erro de conexão com o Supabase.
    const rows = await supabaseGet("rotas");
    const { rotas, demo } = await fetchRotas();
    return NextResponse.json({
      rotas,
      demo,
      testeSupabase: { ok: true, total: rows.length },
    });
  } catch (e: unknown) {
    const { rotas, demo } = await fetchRotas();
    return NextResponse.json({
      rotas,
      demo,
      erro: (e instanceof Error ? e.message : String(e)),
    });
  }
}

export async function POST(req: Request) {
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
    });
    return NextResponse.json({ rota: linha, ok: true }, { status: 201 });
  } catch (e: unknown) {
    return NextResponse.json(
      { erro: (e instanceof Error ? e.message : String(e)) },
      { status: 500 },
    );
  }
}
