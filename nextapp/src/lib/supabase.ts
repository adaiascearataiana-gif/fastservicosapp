// Leitura (somente GET) das rotas do FAST no Supabase.
// A chave "publishable" já é pública no app atual; pode ser trocada por variáveis de ambiente na Vercel.
// URL base do projeto Supabase "fastservicos" (pública, não secreta).
// A variável SUPABASE_URL só é usada se for uma URL válida (http/https);
// senão, usa o valor correto do projeto diretamente.
const SUPABASE_URL_RAW = /^https?:\/\//.test(process.env.SUPABASE_URL ?? "")
  ? process.env.SUPABASE_URL!
  : "https://yhxuplhohhetzloxvgku.supabase.co";
// Normaliza: aceita SUPABASE_URL com ou sem "/rest/v1" no final
// (ex.: https://x.supabase.co OU https://x.supabase.co/rest/v1).
const RAIZ = SUPABASE_URL_RAW.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
const BASE = RAIZ + "/rest/v1";
// Chaves do projeto Supabase "fastservicos" (ambas públicas/anon).
// Tenta a publishable primeiro; se der 401, usa a legacy anon (JWT).
const KEY = "sb_publishable_jlsorkXci3_0Hla7gt8z1g_pe6zOT19";
const LEGACY_ANON =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InloeHVwbGhvaGhldHpsb3h2Z2t1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc3NzE5NjEsImV4cCI6MjEwMzM0Nzk2MX0.hDrwukZjj74gPR_tX1dl3nWMj5I1snXQl0_JvIukdRs";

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

export class NaoAutorizado extends Error {}

function headers(token: string, extra?: Record<string, string>) {
  return { apikey: KEY, Authorization: `Bearer ${token}`, ...extra };
}

// Login com e-mail e senha (mesmo usuário do app FAST). Só roda no servidor.
export async function entrarSupabase(email: string, senha: string) {
  const r = await fetch(`${RAIZ}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: senha }),
    cache: "no-store",
  });
  if (!r.ok) return null;
  const j = (await r.json()) as { access_token: string; expires_in: number };
  return { token: j.access_token, expiraEm: j.expires_in };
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

export async function listarRotas(token: string, f: Filtros, pagina: number) {
  const q = [
    "select=id,data,cliente,origem,destino,pagamento,status,statusexecucao,valor",
    ...filtroQuery(f),
    "order=data.desc,id.desc",
    `limit=${POR_PAGINA}`,
    `offset=${(pagina - 1) * POR_PAGINA}`,
  ];
  const r = await fetch(`${BASE}/rotas?${q.join("&")}`, {
    headers: headers(token, { Prefer: "count=exact" }),
    cache: "no-store",
  });
  if (r.status === 401 || r.status === 403) throw new NaoAutorizado();
  if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
  const total = Number((r.headers.get("content-range") ?? "").split("/")[1]) || 0;
  const linhas = (await r.json()) as Rota[];
  return { linhas, total };
}

export async function totais(token: string, f: Filtros) {
  const q = ["select=valor,status", ...filtroQuery(f), "limit=20000"];
  const r = await fetch(`${BASE}/rotas?${q.join("&")}`, {
    headers: headers(token),
    cache: "no-store",
  });
  if (r.status === 401 || r.status === 403) throw new NaoAutorizado();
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

// Rotas ainda não concluídas (statusexecucao vazio ou diferente de CONCLUÍDA).
export async function listarPendentes(token: string) {
  const q = [
    "select=id,data,cliente,origem,destino,pagamento,status,statusexecucao,valor",
    `or=(statusexecucao.is.null,statusexecucao.neq.${encodeURIComponent("CONCLUÍDA")})`,
    "order=data.asc,id.asc",
    "limit=1000",
  ];
  const r = await fetch(`${BASE}/rotas?${q.join("&")}`, {
    headers: headers(token),
    cache: "no-store",
  });
  if (r.status === 401 || r.status === 403) throw new NaoAutorizado();
  if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
  return (await r.json()) as Rota[];
}

// ============================================================
// Integração com o app completo (reformulação) — leitura via PostgREST
// Função usada pelos API Routes e Server Components do novo app.
// ============================================================
export async function supabaseGet(table: string, params = "select=*"): Promise<any[]> {
  const url = `${BASE}/${table}?${params}`;

  async function tentar(chave: string) {
    return fetch(url, {
      method: "GET",
      headers: {
        apikey: chave,
        Authorization: `Bearer ${chave}`,
        "Content-Type": "application/json",
        "Prefer": "count=exact",
      },
      cache: "no-store",
    });
  }

  // Tenta a chave publishable; se 401, tenta a legacy anon (JWT).
  let resp = await tentar(KEY);
  if (resp.status === 401) {
    resp = await tentar(LEGACY_ANON);
  }

  if (!resp.ok) {
    const corpo = await resp.text().catch(() => "");
    throw new Error(
      `Supabase GET ${table}: HTTP ${resp.status} — ${corpo.slice(0, 300)}`,
    );
  }
  return (await resp.json()) as any[];
}

// ============================================================
// Escrita (INSERT/UPDATE/DELETE) — só funciona se a política RLS
// do projeto permitir writes para a chave anon. Em caso de falha,
// a API devolve o erro para o cliente exibir.
// ============================================================
export async function supabaseInsert(
  table: string,
  linha: Record<string, any>,
): Promise<any> {
  const url = `${BASE}/${table}`;
  const corpo = JSON.stringify(linha);
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      apikey: LEGACY_ANON,
      Authorization: `Bearer ${LEGACY_ANON}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: corpo,
    cache: "no-store",
  });
  if (!resp.ok) {
    const corpoErro = await resp.text().catch(() => "");
    throw new Error(`Supabase POST ${table}: HTTP ${resp.status} — ${corpoErro.slice(0, 300)}`);
  }
  const linhas = (await resp.json()) as any[];
  return linhas[0] ?? linha;
}

export async function supabaseUpdate(
  table: string,
  id: number,
  linha: Record<string, any>,
): Promise<any> {
  const url = `${BASE}/${table}?id=eq.${id}`;
  const corpo = JSON.stringify(linha);
  const resp = await fetch(url, {
    method: "PATCH",
    headers: {
      apikey: LEGACY_ANON,
      Authorization: `Bearer ${LEGACY_ANON}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: corpo,
    cache: "no-store",
  });
  if (!resp.ok) {
    const corpoErro = await resp.text().catch(() => "");
    throw new Error(`Supabase PATCH ${table}: HTTP ${resp.status} — ${corpoErro.slice(0, 300)}`);
  }
  const linhas = (await resp.json()) as any[];
  return linhas[0] ?? linha;
}

export async function supabaseDelete(table: string, id: number): Promise<void> {
  const url = `${BASE}/${table}?id=eq.${id}`;
  const resp = await fetch(url, {
    method: "DELETE",
    headers: {
      apikey: LEGACY_ANON,
      Authorization: `Bearer ${LEGACY_ANON}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });
  if (!resp.ok) {
    const corpoErro = await resp.text().catch(() => "");
    throw new Error(`Supabase DELETE ${table}: HTTP ${resp.status} — ${corpoErro.slice(0, 300)}`);
  }
}
