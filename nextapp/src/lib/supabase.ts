// A configuração é resolvida em tempo de requisição: o build pode ocorrer
// sem secrets, mas nenhuma chamada pode usar um projeto implícito ou legado.
export class SupabaseConfigurationError extends Error {
  constructor(message = "Configure SUPABASE_URL e SUPABASE_KEY no ambiente do servidor.") {
    super(message);
    this.name = "SupabaseConfigurationError";
  }
}

function getSupabaseConfig() {
  const rawUrl = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_KEY?.trim();
  if (!rawUrl || !key) throw new SupabaseConfigurationError();

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SupabaseConfigurationError("SUPABASE_URL precisa ser uma URL válida.");
  }
  const localHttp = parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  if (
    (parsed.protocol !== "https:" && !localHttp) ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password ||
    (parsed.pathname !== "/" && parsed.pathname !== "")
  ) {
    throw new SupabaseConfigurationError("SUPABASE_URL precisa apontar para a raiz de um projeto HTTPS.");
  }

  const url = parsed.origin.replace(/\\/$/, "");
  return { url, base: url + "/rest/v1", key };
}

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

// Normaliza parâmetros de paginação vindos da URL, evitando Infinity,
// valores fracionários e offsets excessivamente grandes.
export function paginaSegura(valor: string): number {
  const texto = valor.trim();
  if (!/^\d+(?:\.\d+)?$/.test(texto)) return 1;
  const numero = Number(texto);
  if (!Number.isFinite(numero)) return 1;
  return Math.min(100_000, Math.max(1, Math.trunc(numero)));
}

export class NaoAutorizado extends Error {}

// Confirma a sessão no Auth e revalida a autorização FAST em cada requisição
// protegida. Falhas de rede/serviço não são confundidas com sessão revogada.
export class FalhaValidacaoAcesso extends Error {}
export class AcessoNegado extends Error {}

export type ModuloFast =
  | "inicio"
  | "logistica"
  | "financeiro"
  | "cadastros"
  | "equipe"
  | "rh"
  | "analises";

export type AcaoFast = "view";

// Preparado para ser ativado nas páginas após a função SQL correspondente
// ser aplicada e homologada. Não substitui validarAcessoSupabase.
export async function validarPermissaoSupabase(
  token: string,
  modulo: ModuloFast,
  acao: AcaoFast,
): Promise<void> {
  getSupabaseConfig();
  let resposta: Response;
  try {
    resposta = await fetch(`${getSupabaseConfig().base}/rpc/fast_has_permission`, {
      method: "POST",
      headers: headers(token, { "Content-Type": "application/json" }),
      body: JSON.stringify({ p_module: modulo, p_action: acao }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new FalhaValidacaoAcesso("Não foi possível consultar a permissão FAST.");
  }

  if (resposta.status === 401) throw new NaoAutorizado();
  if (!resposta.ok) {
    throw new FalhaValidacaoAcesso("Falha ao consultar a permissão FAST.");
  }

  let permitido: unknown;
  try {
    permitido = await resposta.json();
  } catch {
    throw new FalhaValidacaoAcesso("Resposta inválida ao consultar a permissão FAST.");
  }
  if (permitido !== true) throw new AcessoNegado();
}


// Renova a sessão no servidor usando rotação de refresh token do Supabase Auth.
// Respostas 400/401 significam refresh inválido; falhas de rede/5xx são temporárias.
export async function renovarSessaoSupabase(
  refreshToken: string,
): Promise<SessaoSupabase | { erro: "invalido" | "temporario"; status?: number }> {
  getSupabaseConfig();
  try {
    const r = await fetch(`${getSupabaseConfig().url}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { apikey: getSupabaseConfig().key, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (r.status === 400 || r.status === 401) {
      return { erro: "invalido", status: r.status };
    }
    if (!r.ok) return { erro: "temporario", status: r.status };

    const j = (await r.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (
      !j.access_token ||
      !j.refresh_token ||
      !Number.isFinite(j.expires_in) ||
      Number(j.expires_in) <= 0
    ) {
      return { erro: "temporario", status: 502 };
    }
    return {
      token: j.access_token,
      refreshToken: j.refresh_token,
      expiraEm: Number(j.expires_in),
    };
  } catch {
    return { erro: "temporario" };
  }
}

export async function validarAcessoSupabase(token: string): Promise<void> {
  getSupabaseConfig();
  let usuario: Response;
  try {
    usuario = await fetch(`${getSupabaseConfig().url}/auth/v1/user`, {
      method: "GET",
      headers: headers(token),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new FalhaValidacaoAcesso("Não foi possível validar a sessão.");
  }
  if (usuario.status === 401) throw new NaoAutorizado();
  if (!usuario.ok) throw new FalhaValidacaoAcesso("Falha ao validar a sessão.");

  let autorizacao: Response;
  try {
    autorizacao = await fetch(`${getSupabaseConfig().base}/rpc/fast_autorizado`, {
      method: "POST",
      headers: headers(token, { "Content-Type": "application/json" }),
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new FalhaValidacaoAcesso("Não foi possível validar a autorização FAST.");
  }
  if (!autorizacao.ok) {
    if (autorizacao.status === 401) throw new NaoAutorizado();
    throw new FalhaValidacaoAcesso("Falha ao consultar a autorização FAST.");
  }

  let permitido: unknown;
  try {
    permitido = await autorizacao.json();
  } catch {
    throw new FalhaValidacaoAcesso("Resposta inválida ao consultar a autorização FAST.");
  }
  if (permitido !== true) throw new NaoAutorizado();
}

function headers(token: string, extra?: Record<string, string>) {
  return { apikey: getSupabaseConfig().key, Authorization: `Bearer ${token}`, ...extra };
}

// Login com e-mail e senha (mesmo usuário do app FAST). Só roda no servidor.
// Devolve o token ou um código de erro: "cred" (e-mail/senha), "limite" (muitas
// tentativas), "servidor" (Supabase fora do ar / cota) ou "rede".
export type SessaoSupabase = {
  token: string;
  refreshToken: string;
  expiraEm: number;
};

export async function entrarSupabase(
  email: string,
  senha: string,
): Promise<SessaoSupabase | { erro: string; status?: number }> {
  getSupabaseConfig();
  try {
    const r = await fetch(`${getSupabaseConfig().url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: getSupabaseConfig().key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: senha }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (r.ok) {
      const j = (await r.json()) as {
        access_token: string;
        refresh_token?: string;
        expires_in: number;
      };
      if (!j.access_token || !j.refresh_token || !Number.isFinite(j.expires_in)) {
        return { erro: "servidor", status: 502 };
      }

      // A autenticação do Supabase não basta para liberar o painel interno.
      // Exige também que o e-mail esteja na lista FAST de usuários autorizados.
      const autorizacao = await fetch(`${getSupabaseConfig().base}/rpc/fast_autorizado`, {
        method: "POST",
        headers: headers(j.access_token, { "Content-Type": "application/json" }),
        body: "{}",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!autorizacao.ok) return { erro: "servidor", status: autorizacao.status };
      const permitido = (await autorizacao.json()) as boolean;
      if (permitido !== true) return { erro: "nao_autorizado" };

      return {
        token: j.access_token,
        refreshToken: j.refresh_token,
        expiraEm: j.expires_in,
      };
    }
    if (r.status === 400 || r.status === 401 || r.status === 422)
      return { erro: "cred", status: r.status };
    if (r.status === 429) return { erro: "limite", status: r.status };
    return { erro: "servidor", status: r.status };
  } catch {
    return { erro: "rede" };
  }
}

export function filtroQuery(f: Filtros) {
  const q: string[] = [];
  const limpo = f.cliente.trim().replace(/[*,()]/g, " ");
  if (limpo) q.push(`cliente=ilike.*${encodeURIComponent(limpo)}*`);
  if (f.status) q.push(`status=eq.${encodeURIComponent(f.status)}`);
  if (f.exec) q.push(`statusexecucao=eq.${encodeURIComponent(f.exec)}`);
  if (dataOk(f.ini)) q.push(`data=gte.${f.ini}`);
  if (dataOk(f.fim)) q.push(`data=lte.${f.fim}`);
  return q;
}

export async function listarRotas(token: string, f: Filtros, pagina: number) {
  pagina = paginaSegura(String(pagina));
  const q = [
    "select=id,data,cliente,origem,destino,pagamento,status,statusexecucao,valor",
    ...filtroQuery(f),
    "order=data.desc,id.desc",
    `limit=${POR_PAGINA}`,
    `offset=${(pagina - 1) * POR_PAGINA}`,
  ];
  const r = await fetch(`${getSupabaseConfig().base}/rotas?${q.join("&")}`, {
    headers: headers(token, { Prefer: "count=exact" }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (r.status === 401) throw new NaoAutorizado();
  if (r.status === 403) throw new FalhaValidacaoAcesso("O Supabase recusou a consulta por privilégio ou configuração.");
  if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
  const total = Number((r.headers.get("content-range") ?? "").split("/")[1]) || 0;
  const linhas = (await r.json()) as Rota[];
  return { linhas, total };
}

export async function totais(token: string, f: Filtros) {
  const base = ["select=valor,status", ...filtroQuery(f), "order=id.asc"];
  const limite = 1000;
  let offset = 0;
  let recebido = 0;
  let pendente = 0;

  // Soma todos os registros filtrados, sem truncar em 20 mil linhas.
  while (true) {
    const q = [...base, `limit=${limite}`, `offset=${offset}`];
    const r = await fetch(`${getSupabaseConfig().base}/rotas?${q.join("&")}`, {
      headers: headers(token),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (r.status === 401) throw new NaoAutorizado();
  if (r.status === 403) throw new FalhaValidacaoAcesso("O Supabase recusou a consulta por privilégio ou configuração.");
    if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
    const rows = (await r.json()) as { valor: number; status: string }[];
    for (const x of rows) {
      const v = Number(x.valor) || 0;
      if (x.status === "Recebido") recebido += v;
      else pendente += v;
    }
    if (rows.length < limite) break;
    offset += rows.length;
  }
  return { recebido, pendente };
}

// Rotas ainda não concluídas (statusexecucao vazio ou diferente de CONCLUÍDA).
export async function listarPendentes(token: string) {
  const base = [
    "select=id,data,cliente,origem,destino,pagamento,status,statusexecucao,valor",
    `or=(statusexecucao.is.null,statusexecucao.neq.${encodeURIComponent("CONCLUÍDA")})`,
    "order=data.asc,id.asc",
  ];
  const todas: Rota[] = [];
  const limite = 1000;
  let offset = 0;

  // Percorre todas as páginas; não presume que 1.000 registros representam o total.
  while (true) {
    const q = [...base, `limit=${limite}`, `offset=${offset}`];
    const r = await fetch(`${getSupabaseConfig().base}/rotas?${q.join("&")}`, {
      headers: headers(token),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (r.status === 401) throw new NaoAutorizado();
  if (r.status === 403) throw new FalhaValidacaoAcesso("O Supabase recusou a consulta por privilégio ou configuração.");
    if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
    const pagina = (await r.json()) as Rota[];
    todas.push(...pagina);
    if (pagina.length < limite) break;
    offset += pagina.length;
  }
  return todas;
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
  const r = await fetch(`${getSupabaseConfig().base}/${caminho}`, {
    headers: headers(token, extra),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (r.status === 401) throw new NaoAutorizado();
  if (r.status === 403) throw new FalhaValidacaoAcesso("O Supabase recusou a consulta por privilégio ou configuração.");
  if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
  return r;
}

export const dataOk = (d: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const [ano, mes, dia] = d.split("-").map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia;
};

export async function listarDespesas(
  token: string,
  f: { ini: string; fim: string; busca: string },
  pagina: number,
) {
  pagina = paginaSegura(String(pagina));
  const q = ["select=id,descricao,local,categoria,data,valor"];
  const b = f.busca.trim().replace(/[*,()]/g, " ");
  if (b)
    q.push(
      `or=(descricao.ilike.*${encodeURIComponent(b)}*,categoria.ilike.*${encodeURIComponent(b)}*,local.ilike.*${encodeURIComponent(b)}*)`,
    );
  if (dataOk(f.ini)) q.push(`data=gte.${f.ini}`);
  if (dataOk(f.fim)) q.push(`data=lte.${f.fim}`);
  const filtro = q.join("&");
  const lista = await get(token, `despesas?${filtro}&order=data.desc,id.desc&limit=${POR_PAGINA}&offset=${(pagina - 1) * POR_PAGINA}`, { Prefer: "count=exact" });
  const total = Number((lista.headers.get("content-range") ?? "").split("/")[1]) || 0;
  const linhas = (await lista.json()) as Despesa[];

  // Agrega o valor de todas as páginas; o limite máximo da API não pode
  // transformar silenciosamente o total financeiro em um subtotal.
  const somaFiltro = filtro.replace("select=id,descricao,local,categoria,data,valor", "select=valor") + "&order=id.asc";
  const limite = 1000;
  let offset = 0;
  let soma = 0;
  while (true) {
    const paginaValores = await get(token, `despesas?${somaFiltro}&limit=${limite}&offset=${offset}`);
    const valores = (await paginaValores.json()) as { valor: number }[];
    soma += valores.reduce((s, x) => s + (Number(x.valor) || 0), 0);
    if (valores.length < limite) break;
    offset += valores.length;
  }
  return { linhas, total, soma };
}

export async function listarClientes(token: string, busca: string, pagina: number) {
  pagina = paginaSegura(String(pagina));
  const q = ["select=id,nome,telefone"];
  const b = busca.trim().replace(/[*,()]/g, " ");
  if (b) q.push(`nome=ilike.*${encodeURIComponent(b)}*`);
  q.push("order=nome.asc", `limit=${POR_PAGINA}`, `offset=${(pagina - 1) * POR_PAGINA}`);
  const r = await get(token, `clientes?${q.join("&")}`, { Prefer: "count=exact" });
  const total = Number((r.headers.get("content-range") ?? "").split("/")[1]) || 0;
  return { linhas: (await r.json()) as Cliente[], total };
}


// Revoga a sessão Supabase antes de remover o cookie local. A limpeza local
// sempre acontece no handler de saída, mesmo se a API de Auth estiver indisponível.
export async function revogarSessaoSupabase(token: string): Promise<boolean> {
  getSupabaseConfig();
  try {
    const r = await fetch(`${getSupabaseConfig().url}/auth/v1/logout`, {
      method: "POST",
      headers: headers(token),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    return r.ok || r.status === 204;
  } catch {
    return false;
  }
}
