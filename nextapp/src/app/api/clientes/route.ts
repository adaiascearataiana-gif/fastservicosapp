import { NextResponse } from "next/server";
import { fetchClientes } from "@/lib/fetchData";
import { supabaseInsert, supabaseUpdate } from "@/lib/supabase";

export async function GET() {
  const { clientes, demo } = await fetchClientes();
  return NextResponse.json({ clientes, demo });
}

export async function POST(req: Request) {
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
      doc: body.documento ?? body.doc ?? "",
      tipoPessoa: body.tipoPessoa ?? "PF",
      email: body.email ?? "",
      telefone: body.telefone ?? "",
      whatsapp: body.whatsapp ?? "",
      endereco: body.endereco ?? "",
      obs: body.obs ?? "",
      responsavel: body.responsavel ?? "",
      codigoCliente: body.codigoCliente ?? "",
      dataCadastro: new Date().toISOString(),
      pagamento: body.pagamento ?? "",
      documentos: body.documentos ?? [],
      fotos: body.fotos ?? [],
    };
    const linha = await supabaseInsert("clientes", {
      nome,
      telefone: dados.telefone,
      dados,
    });
    return NextResponse.json({ cliente: linha, ok: true }, { status: 201 });
  } catch (e: unknown) {
    return NextResponse.json(
      { erro: (e instanceof Error ? e.message : String(e)) },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ erro: "id obrigatório" }, { status: 400 });
    }
    const dados = {
      nome: body.nome ?? "",
      apelido: body.apelido ?? "",
      doc: body.documento ?? body.doc ?? "",
      tipoPessoa: body.tipoPessoa ?? "PF",
      email: body.email ?? "",
      telefone: body.telefone ?? "",
      whatsapp: body.whatsapp ?? "",
      endereco: body.endereco ?? "",
      obs: body.obs ?? "",
      responsavel: body.responsavel ?? "",
      codigoCliente: body.codigoCliente ?? "",
      dataCadastro: body.dataCadastro ?? new Date().toISOString(),
      pagamento: body.pagamento ?? "",
      documentos: body.documentos ?? [],
      fotos: body.fotos ?? [],
    };
    const linha = await supabaseUpdate("clientes", id, {
      nome: dados.nome,
      telefone: dados.telefone,
      dados,
    });
    return NextResponse.json({ cliente: linha, ok: true });
  } catch (e: unknown) {
    return NextResponse.json(
      { erro: (e instanceof Error ? e.message : String(e)) },
      { status: 500 },
    );
  }
}
