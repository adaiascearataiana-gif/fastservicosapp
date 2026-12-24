// Tipos e normalização dos dados do Supabase para o formato de exibição do app.

export type StatusRota = "em rota" | "pendente" | "concluída";

/** Normaliza o status/statusexecucao bruto do Supabase para uma das 3 categorias. */
export function normalizeStatus(status: string, statusExecucao: string): StatusRota {
  const s = `${status || ""} ${statusExecucao || ""}`.toLowerCase();
  if (/conclui|final|done/i.test(s)) return "concluída";
  if (/em rota|em_rota|executando|running|ativo/i.test(s)) return "em rota";
  return "pendente";
}

export interface Rota {
  id: number;
  cliente: string;
  origem: string;
  destino: string;
  data: string;
  status: StatusRota;
  valor: number;
}

export interface Despesa {
  id: number;
  descricao: string;
  categoria: string;
  data: string;
  valor: number;
}

/** Mapeia uma linha bruta da tabela `rotas` para o formato do app. */
export function normalizeRota(row: any): Rota {
  return {
    id: Number(row.id) || 0,
    cliente: row.cliente || "—",
    origem: row.origem || "—",
    destino: row.destino || "—",
    data: row.data || "",
    status: normalizeStatus(row.status || "", row.statusexecucao || ""),
    valor: Number(row.valor) || 0,
  };
}

/** Mapeia uma linha bruta da tabela `despesas` para o formato do app. */
export function normalizeDespesa(row: any): Despesa {
  return {
    id: Number(row.id) || 0,
    descricao: row.descricao || "—",
    categoria: row.categoria || "Geral",
    data: row.data || "",
    valor: Number(row.valor) || 0,
  };
}

/** Formata valor numérico para a moeda brasileira. */
export function formatarBRL(v: number): string {
  return "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export interface Cliente {
  id: number;
  nome: string;
  razaoSocial: string;
  contato: string;
}

/** Mapeia uma linha da tabela `clientes` (coluna JSON `dados`) para o app. */
export function normalizeCliente(row: any): Cliente {
  const dados = row.dados || {};
  return {
    id: Number(row.id) || 0,
    nome: dados.nome || row.nome || "—",
    razaoSocial: dados.razaoSocial || "",
    contato: dados.telefone || dados.whatsapp || row.telefone || "",
  };
}

export interface Motorista {
  id: number;
  nome: string;
  contato: string;
}

/** Mapeia uma linha da tabela `motoristas` (coluna JSON `dados`) para o app. */
export function normalizeMotorista(row: any): Motorista {
  const dados = row.dados || {};
  return {
    id: Number(row.id) || 0,
    nome: dados.nome || row.nome || "—",
    contato: dados.telefone || dados.whatsapp || row.telefone || "",
  };
}
