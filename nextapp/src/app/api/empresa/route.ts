import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchDadosEmpresa } from "@/lib/fetchData";
import { supabaseGet, supabaseInsert, supabaseUpdate } from "@/lib/supabase";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  const { dados, demo } = await fetchDadosEmpresa(session.token);
  return NextResponse.json({ dados, demo });
}


const CAMPOS_EMPRESA: Record<string, string> = {
  razaoSocial: "emp_razaosocial",
  nomeFantasia: "emp_nomefantasia",
  cnpj: "emp_cnpj",
  inscricaoEstadual: "emp_inscricaoest",
  inscricaoMunicipal: "emp_inscricaomun",
  endereco: "emp_endereco",
  numero: "emp_numero",
  complemento: "emp_complemento",
  bairro: "emp_bairro",
  cep: "emp_cep",
  cidade: "emp_cidade",
  uf: "emp_uf",
  telefone: "emp_telefone",
  whatsapp: "emp_whatsapp",
  email: "emp_email",
  responsavel: "emp_responsavel",
  capitalSocial: "emp_capitalsocial",
  logoUrl: "emp_logourl",
};

export async function PATCH(req: Request) {
  const session = await getFastSession();
  if (!session) return unauthorized();
  try {
    const body = await req.json() as Record<string, unknown>;
    const linha: Record<string, string> = {};
    for (const [campo, coluna] of Object.entries(CAMPOS_EMPRESA)) {
      const valor = body[campo];
      if (valor !== undefined) {
        if (typeof valor !== "string" || valor.length > 500) {
          return NextResponse.json({ erro: `Campo inválido: ${campo}` }, { status: 400 });
        }
        linha[coluna] = valor.trim();
      }
    }
    if (!Object.keys(linha).length) return NextResponse.json({ erro: "Nenhum campo para salvar." }, { status: 400 });

    const existentes = await supabaseGet("dados_empresa", "select=id&limit=1", session.token);
    const resultado = existentes[0]
      ? await supabaseUpdate("dados_empresa", Number(existentes[0].id), linha, session.token)
      : await supabaseInsert("dados_empresa", linha, session.token);
    return NextResponse.json({ ok: true, dados: resultado });
  } catch (error) {
    return NextResponse.json({ erro: error instanceof Error ? error.message : String(error) }, { status: 400 });
  }
}
