// Cliente Supabase (PostgREST + auth) do FAST.
// Chaves públicas; prefere variáveis de ambiente (SUPABASE_URL / SUPABASE_KEY) quando definidas.

// URL base do projeto Supabase "fastservicos".
// Aceita SUPABASE_URL com ou sem "/rest/v1" no final; só usa env se for uma URL válida.
const SUPABASE_URL_RAW = /^https?:\/\//.test(process.env.SUPABASE_URL ?? "")
  ? process.env.SUPABASE_URL!
  : "https://yhxuplhohhetzloxvgku.supabase.co";
// Normaliza: remove "/rest/v1" e barras finais.
export const RAIZ = SUPABASE_URL_RAW.replace(/\/rest\/v1\/?$/, "").replace(/\/+$/, "");
const BASE = RAIZ + "/rest/v1";

// Chaves do projeto (ambas públicas/anon). Prefere env, senão a publishable.
export const KEY =
  process.env.SUPABASE_KEY ??
  process.env.SUPABASE_ANON_KEY ??
  "sb_publishable_jlsorkXci3_0Hla7gt8z1g_pe6zOT19";
// JWT legacy anon usado para escrita quando a publishable não permite writes.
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
// Devolve o token ou um código de erro: "cred" (e-mail/senha), "limite" (muitas
// tentativas), "servidor" (Supabase fora do ar / cota) ou "rede".
export async function entrarSupabase(
  email: string,
  senha: string,
): Promise<{ token: string; expiraEm: number } | { erro: string; status?: number }> {
  try {
    const r = await fetch(`${RAIZ}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: senha }),
      cache: "no-store",
    });
    if (r.ok) {
      const j = (await r.json()) as { access_token: string; expires_in: number };
      return { token: j.access_token, expiraEm: j.expires_in };
    }
    if (r.status === 400 || r.status === 401 || r.status === 422)
      return { erro: "cred", status: r.status };
    if (r.status === 429) return { erro: "limite", status: r.status };
    return { erro: "servidor", status: r.status };
  } catch {
    return { erro: "rede" };
  }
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
// Leitura via PostgREST — função usada pelos API Routes e Server Components.
// ============================================================
type SupabaseRow = Record<string, unknown>;

export async function supabaseGet(table: string, params = "select=*", token?: string): Promise<SupabaseRow[]> {
  const url = `${BASE}/${table}?${params}`;

  async function tentar(chave: string) {
    return fetch(url, {
      method: "GET",
      headers: {
        apikey: KEY,
        Authorization: `Bearer ${token ?? chave}`,
        "Content-Type": "application/json",
        "Prefer": "count=exact",
      },
      cache: "no-store",
    });
  }

  // Tenta a chave publishable; se 401, tenta a legacy anon (JWT).
  let resp = await tentar(KEY);
  if (resp.status === 401 && !token) {
    resp = await tentar(LEGACY_ANON);
  }

  if (!resp.ok) {
    const corpo = await resp.text().catch(() => "");
    throw new Error(
      `Supabase GET ${table}: HTTP ${resp.status} — ${corpo.slice(0, 300)}`,
    );
  }
  return (await resp.json()) as SupabaseRow[];
}

// ============================================================
// Escrita (INSERT/UPDATE/DELETE) — só funciona se a política RLS
// do projeto permitir writes para a chave anon. Em caso de falha,
// a API devolve o erro para o cliente exibir.
// ============================================================
export async function supabaseInsert(
  table: string,
  linha: Record<string, unknown>,
  token: string,
): Promise<SupabaseRow> {
  const url = `${BASE}/${table}`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(linha),
    cache: "no-store",
  });
  if (!resp.ok) {
    const corpoErro = await resp.text().catch(() => "");
    throw new Error(`Supabase POST ${table}: HTTP ${resp.status} — ${corpoErro.slice(0, 300)}`);
  }
  const linhas = (await resp.json()) as SupabaseRow[];
  return linhas[0] ?? linha;
}

export async function supabaseUpdate(
  table: string,
  id: number,
  linha: Record<string, unknown>,
  token: string,
): Promise<SupabaseRow> {
  const url = `${BASE}/${table}?id=eq.${id}`;
  const resp = await fetch(url, {
    method: "PATCH",
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(linha),
    cache: "no-store",
  });
  if (!resp.ok) {
    const corpoErro = await resp.text().catch(() => "");
    throw new Error(`Supabase PATCH ${table}: HTTP ${resp.status} — ${corpoErro.slice(0, 300)}`);
  }
  const linhas = (await resp.json()) as SupabaseRow[];
  return linhas[0] ?? linha;
}

// ---------- Despesas e clientes (somente leitura) ----------
export type Despesa = {
  id: number;
  descricao: string;
  local: string;
  categoria: string;
  data: string;
  valor: number;
};

export type Cliente = { id: number | string; nome: string; telefone: string };

async function get(token: string, caminho: string, extra?: Record<string, string>) {
  const r = await fetch(`${BASE}/${caminho}`, {
    headers: headers(token, extra),
    cache: "no-store",
  });
  if (r.status === 401 || r.status === 403) throw new NaoAutorizado();
  if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
  return r;
}

const dataOk = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

export async function listarDespesas(
  token: string,
  f: { ini: string; fim: string; busca: string },
  pagina: number,
) {
  const q = ["select=id,descricao,local,categoria,data,valor"];
  const b = f.busca.trim().replace(/[*,()]/g, " ");
  if (b)
    q.push(
      `or=(descricao.ilike.*${encodeURIComponent(b)}*,categoria.ilike.*${encodeURIComponent(b)}*,local.ilike.*${encodeURIComponent(b)}*)`,
    );
  if (dataOk(f.ini)) q.push(`data=gte.${f.ini}`);
  if (dataOk(f.fim)) q.push(`data=lte.${f.fim}`);
  const filtro = q.join("&");
  const [lista, soma] = await Promise.all([
    get(token, `despesas?${filtro}&order=data.desc,id.desc&limit=${POR_PAGINA}&offset=${(pagina - 1) * POR_PAGINA}`, { Prefer: "count=exact" }),
    get(token, `despesas?${filtro.replace("select=id,descricao,local,categoria,data,valor", "select=valor")}&limit=20000`),
  ]);
  const total = Number((lista.headers.get("content-range") ?? "").split("/")[1]) || 0;
  const linhas = (await lista.json()) as Despesa[];
  const valores = (await soma.json()) as { valor: number }[];
  return { linhas, total, soma: valores.reduce((s, x) => s + (Number(x.valor) || 0), 0) };
}

export async function listarClientes(token: string, busca: string, pagina: number) {
  const q = ["select=id,nome,telefone"];
  const b = busca.trim().replace(/[*,()]/g, " ");
  if (b) q.push(`nome=ilike.*${encodeURIComponent(b)}*`);
  q.push("order=nome.asc", `limit=${POR_PAGINA}`, `offset=${(pagina - 1) * POR_PAGINA}`);
  const r = await get(token, `clientes?${q.join("&")}`, { Prefer: "count=exact" });
  const total = Number((r.headers.get("content-range") ?? "").split("/")[1]) || 0;
  return { linhas: (await r.json()) as Cliente[], total };
}export async function supabaseDelete(table: string, id: number, token: string): Promise<void> {
  const url = `${BASE}/${table}?id=eq.${id}`;
  const resp = await fetch(url, {
    method: "DELETE",
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });
  if (!resp.ok) {
    const corpoErro = await resp.text().catch(() => "");
    throw new Error(`Supabase DELETE ${table}: HTTP ${resp.status} — ${corpoErro.slice(0, 300)}`);
  }
}

// ---------- Despesas e clientes (somente leitura) ----------
export type Despesa = {
  id: number;
  descricao: string;
  local: string;
  categoria: string;
  data: string;
  valor: number;
};

export type Cliente = { id: number | string; nome: string; telefone: string };

async function get(token: string, caminho: string, extra?: Record<string, string>) {
  const r = await fetch(`${BASE}/${caminho}`, {
    headers: headers(token, extra),
    cache: "no-store",
  });
  if (r.status === 401 || r.status === 403) throw new NaoAutorizado();
  if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
  return r;
}

const dataOk = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

export async function listarDespesas(
  token: string,
  f: { ini: string; fim: string; busca: string },
  pagina: number,
) {
  const q = ["select=id,descricao,local,categoria,data,valor"];
  const b = f.busca.trim().replace(/[*,()]/g, " ");
  if (b)
    q.push(
      `or=(descricao.ilike.*${encodeURIComponent(b)}*,categoria.ilike.*${encodeURIComponent(b)}*,local.ilike.*${encodeURIComponent(b)}*)`,
    );
  if (dataOk(f.ini)) q.push(`data=gte.${f.ini}`);
  if (dataOk(f.fim)) q.push(`data=lte.${f.fim}`);
  const filtro = q.join("&");
  const [lista, soma] = await Promise.all([
    get(token, `despesas?${filtro}&order=data.desc,id.desc&limit=${POR_PAGINA}&offset=${(pagina - 1) * POR_PAGINA}`, { Prefer: "count=exact" }),
    get(token, `despesas?${filtro.replace("select=id,descricao,local,categoria,data,valor", "select=valor")}&limit=20000`),
  ]);
  const total = Number((lista.headers.get("content-range") ?? "").split("/")[1]) || 0;
  const linhas = (await lista.json()) as Despesa[];
  const valores = (await soma.json()) as { valor: number }[];
  return { linhas, total, soma: valores.reduce((s, x) => s + (Number(x.valor) || 0), 0) };
}

export async function listarClientes(token: string, busca: string, pagina: number) {
  const q = ["select=id,nome,telefone"];
  const b = busca.trim().replace(/[*,()]/g, " ");
  if (b) q.push(`nome=ilike.*${encodeURIComponent(b)}*`);
  q.push("order=nome.asc", `limit=${POR_PAGINA}`, `offset=${(pagina - 1) * POR_PAGINA}`);
  const r = await get(token, `clientes?${q.join("&")}`, { Prefer: "count=exact" });
  const total = Number((r.headers.get("content-range") ?? "").split("/")[1]) || 0;
  return { linhas: (await r.json()) as Cliente[], total };
}
