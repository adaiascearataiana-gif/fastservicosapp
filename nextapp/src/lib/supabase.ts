// Leitura (somente GET) das rotas do FAST no Supabase.
// A chave "publishable" já é pública no app atual; pode ser trocada por variáveis de ambiente na Vercel.
const BASE =
  (process.env.SUPABASE_URL ?? "https://yhxuplhohhetzloxvgku.supabase.co") +
  "/rest/v1";
const KEY =
  process.env.SUPABASE_KEY ?? "sb_publishable_jlsorkXci3_0Hla7gt8z1g_pe6zOT19";

export type Rota = {
  id: number;
  data: string;
  cliente: string;
  origem: string;
  destino: string;
  pagamento: string;
  status: string;
  statusexecucao: string;
  valor: number;
};

export type Filtros = {
  cliente: string;
  status: string; // Pendente | Recebido | ""
  exec: string; // EM ROTA | CONCLUÍDA | ""
  ini: string;
  fim: string;
};

export const POR_PAGINA = 30;

function headers(extra?: Record<string, string>) {
  return { apikey: KEY, Authorization: `Bearer ${KEY}`, ...extra };
}

function filtroQuery(f: Filtros) {
  const q: string[] = [];
  const limpo = f.cliente.trim().replace(/[*,()]/g, " ");
  if (limpo) q.push(`cliente=ilike.*${encodeURIComponent(limpo)}*`);
  if (f.status) q.push(`status=eq.${encodeURIComponent(f.status)}`);
  if (f.exec) q.push(`statusexecucao=eq.${encodeURIComponent(f.exec)}`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(f.ini)) q.push(`data=gte.${f.ini}`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(f.fim)) q.push(`data=lte.${f.fim}`);
  return q;
}

export async function listarRotas(f: Filtros, pagina: number) {
  const q = [
    "select=id,data,cliente,origem,destino,pagamento,status,statusexecucao,valor",
    ...filtroQuery(f),
    "order=data.desc,id.desc",
    `limit=${POR_PAGINA}`,
    `offset=${(pagina - 1) * POR_PAGINA}`,
  ];
  const r = await fetch(`${BASE}/rotas?${q.join("&")}`, {
    headers: headers({ Prefer: "count=exact" }),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
  const total = Number((r.headers.get("content-range") ?? "").split("/")[1]) || 0;
  const linhas = (await r.json()) as Rota[];
  return { linhas, total };
}

export async function totais(f: Filtros) {
  const q = ["select=valor,status", ...filtroQuery(f), "limit=20000"];
  const r = await fetch(`${BASE}/rotas?${q.join("&")}`, {
    headers: headers(),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
  const rows = (await r.json()) as { valor: number; status: string }[];
  let recebido = 0;
  let pendente = 0;
  for (const x of rows) {
    const v = Number(x.valor) || 0;
    if (x.status === "Recebido") recebido += v;
    else pendente += v;
  }
  return { recebido, pendente };
}
