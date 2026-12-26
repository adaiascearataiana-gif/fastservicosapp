import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { revogarSessaoSupabase } from "@/lib/supabase";

export async function POST(request: Request) {
  // Formulários de saída devem partir da mesma origem da aplicação.
  // Rejeita chamadas cross-site antes de revogar a sessão ou limpar cookies.
  const origem = request.headers.get("origin");
  const origemEsperada = new URL(request.url).origin;
  if (!origem || origem !== origemEsperada) {
    return new NextResponse("Origem não permitida.", { status: 403 });
  }

  const jar = await cookies();
  const token = jar.get("fast_token")?.value;

  // A revogação remota é best-effort; a limpeza local ocorre mesmo se falhar.
  if (token) await revogarSessaoSupabase(token);
  jar.delete("fast_token");
  jar.delete("fast_refresh");
  jar.delete("fast_expira_em");

  return NextResponse.redirect(new URL("/login", request.url), 303);
}
