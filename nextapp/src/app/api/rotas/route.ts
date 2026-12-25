import { NextResponse } from "next/server";
import { fetchRotas } from "@/lib/fetchData";
import { supabaseGet } from "@/lib/supabase";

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
  } catch (e: any) {
    const { rotas, demo } = await fetchRotas();
    return NextResponse.json({
      rotas,
      demo,
      erro: String(e?.message ?? e),
    });
  }
}
