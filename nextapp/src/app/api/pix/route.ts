import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchPix } from "@/lib/fetchData";
import { KEY, RAIZ } from "@/lib/supabase";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  const { pix, demo } = await fetchPix(session.token);
  return NextResponse.json({ pix, demo });
}


export async function POST(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const acao = String(body.acao ?? "");
    if (!["teste", "criar", "status"].includes(acao)) {
      return NextResponse.json({ erro: "Ação PIX inválida." }, { status: 400 });
    }

    if (acao === "criar") {
      const rotaIds = Array.isArray(body.rota_ids) ? body.rota_ids : [];
      const valor = Number(body.valor);
      if (rotaIds.length > 100 || new Set(rotaIds.map(String)).size !== rotaIds.length || rotaIds.some((id) => !/^[0-9]+$/.test(String(id)))) {
        return NextResponse.json({ erro: "Lista de rotas inválida." }, { status: 400 });
      }
      if (rotaIds.length === 0 && (!Number.isFinite(valor) || valor < 1)) {
        return NextResponse.json({ erro: "Informe serviços ou valor avulso de pelo menos R$ 1,00." }, { status: 400 });
      }
      if (typeof body.cliente !== "string" || !body.cliente.trim() || body.cliente.trim().length > 160) {
        return NextResponse.json({ erro: "Nome do cliente inválido." }, { status: 400 });
      }
    }

    let requestPayload: Record<string, unknown> = { acao };
    if (acao === "criar") {
      const rotaIds = Array.isArray(body.rota_ids) ? body.rota_ids.map(String) : [];
      requestPayload = {
        acao,
        rota_ids: rotaIds,
        valor: Number(body.valor) || 0,
        cliente: (body.cliente as string).trim(),
      };
    }
    if (acao === "status") {
      const id = String(body.id ?? "").trim();
      if (!id || id.length > 128) {
        return NextResponse.json({ erro: "Identificador da cobrança obrigatório." }, { status: 400 });
      }
      requestPayload = { acao, id };
    }

    const response = await fetch(RAIZ + "/functions/v1/mp-pix", {
      method: "POST",
      headers: {
        apikey: KEY,
        Authorization: "Bearer " + session.token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestPayload),
      cache: "no-store",
    });
    const responsePayload = await response.json().catch(() => ({ erro: "Resposta inválida do provedor PIX." }));
    return NextResponse.json(responsePayload, { status: response.status });
  } catch {
    return NextResponse.json({ erro: "Não foi possível comunicar com o serviço PIX." }, { status: 502 });
  }
}
