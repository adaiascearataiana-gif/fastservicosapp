import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchDestinos } from "@/lib/fetchData";
import { supabaseGet, supabaseInsert, supabaseUpdate, supabaseDelete } from "@/lib/supabase";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  const { destinos, demo } = await fetchDestinos(session.token);
  return NextResponse.json({ destinos, demo });
}


function validar(body: Record<string, unknown>) {
  const nome = String(body.nome ?? body.destino ?? "").trim();
  if (!nome || nome.length > 160) throw new Error("Informe um nome de destino com até 160 caracteres.");
  return {
    destino: nome,
    endereco: String(body.endereco ?? "").trim().slice(0, 240),
    bairro: String(body.bairro ?? "").trim().slice(0, 120),
    telefone: String(body.telefone ?? "").trim().slice(0, 40),
    local: String(body.local ?? "").trim().slice(0, 120),
  };
}

export async function POST(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();
  try {
    const linha = validar(await req.json() as Record<string, unknown>);
    const destino = await supabaseInsert("destinos", linha, session.token);
    return NextResponse.json({ destino, ok: true }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ erro: error instanceof Error ? error.message : String(error) }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();
  try {
    const body = await req.json() as Record<string, unknown>;
    const id = Number(body.id);
    if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ erro: "ID de destino inválido." }, { status: 400 });
    const linha = validar(body);
    const destino = await supabaseUpdate("destinos", id, linha, session.token);
    return NextResponse.json({ destino, ok: true });
  } catch (error) {
    return NextResponse.json({ erro: error instanceof Error ? error.message : String(error) }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();
  try {
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ erro: "ID de destino inválido." }, { status: 400 });
    const encontrados = await supabaseGet("destinos", `select=id,destino&id=eq.${id}`, session.token);
    if (!encontrados[0]) return NextResponse.json({ erro: "Destino não encontrado." }, { status: 404 });
    const nome = String(encontrados[0].destino ?? "");
    const termo = nome.replace(/[*,()]/g, " ").trim();
    const vinculadas = await supabaseGet("rotas", `select=id&destino=ilike.*${encodeURIComponent(termo)}*&limit=1`, session.token);
    if (vinculadas.length) {
      return NextResponse.json({ erro: "Este destino está vinculado a uma ou mais rotas. Preserve o histórico; edite o cadastro em vez de excluir." }, { status: 409 });
    }
    await supabaseDelete("destinos", id, session.token);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ erro: error instanceof Error ? error.message : String(error) }, { status: 400 });
  }
}
