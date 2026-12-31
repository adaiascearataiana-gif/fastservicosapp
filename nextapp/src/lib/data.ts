// Tipos e normalização dos dados do Supabase para o formato de exibição do app.

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asRow(value: unknown): Row {
  return isRow(value) ? value : {};
}

function asRows(value: unknown): Row[] {
  return Array.isArray(value) ? value.filter(isRow) : [];
}

function texto(value: unknown, fallback = ""): string {
  return value ? String(value) : fallback;
}

function numero(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value !== "string" || value.trim() === "") return 0;
  const parsed = Number(value.trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

export type StatusRota = "em rota" | "pendente" | "concluída";

/** Normaliza o status/statusexecucao bruto do Supabase para uma das 3 categorias. */
export function normalizeStatus(status: string, statusExecucao: string): StatusRota {
  const s = `${status || ""} ${statusExecucao || ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/conclui|final|done/.test(s)) return "concluída";
  if (/em rota|em_rota|executando|running|ativo/.test(s)) return "em rota";
  return "pendente";
}

export interface Rota {
  id: number;
  cliente: string;
  origem: string;
  destino: string;
  data: string;
  status: StatusRota;
  statusBruto: string;
  statusExecucaoBruto: string;
  pagamento: string;
  valor: number;
}

/** Mapeia uma linha bruta da tabela `rotas` para o formato do app. */
export function normalizeRota(row: Row): Rota {
  const status = texto(row.status);
  const statusExecucao = texto(row.statusexecucao);
  return {
    id: numero(row.id),
    cliente: texto(row.cliente, "—"),
    origem: texto(row.origem, "—"),
    destino: texto(row.destino, "—"),
    data: texto(row.data),
    status: normalizeStatus(status, statusExecucao),
    statusBruto: status,
    statusExecucaoBruto: statusExecucao,
    pagamento: texto(row.pagamento, "—"),
    valor: numero(row.valor),
  };
}

export interface Cliente {
  id: number;
  nome: string;
  apelido: string;
  documento: string;
  tipoPessoa: string;
  email: string;
  telefone: string;
  whatsapp: string;
  endereco: string;
  obs: string;
  responsavel: string;
  codigoCliente: string;
  dadosCadastro: string;
  pagamento: string;
  documentos: { nome: string; url: string; data: string }[];
  fotos: { nome: string; url: string; data: string }[];
}

/** Mapeia uma linha da tabela `clientes` (coluna JSON `dados`) para o app. */
export function normalizeCliente(row: Row): Cliente {
  const dados = asRow(row.dados);
  const documentos = asRows(dados.documentos);
  const fotos = asRows(dados.fotos);
  return {
    id: numero(row.id),
    nome: texto(dados.nome || row.nome, "—"),
    apelido: texto(dados.apelido),
    documento: texto(dados.doc || dados.cpf || dados.cnpj),
    tipoPessoa: texto(dados.tipoPessoa, "PF"),
    email: texto(dados.email),
    telefone: texto(dados.telefone || row.telefone),
    whatsapp: texto(dados.whatsapp),
    endereco: texto(dados.endereco),
    obs: texto(dados.obs),
    responsavel: texto(dados.responsavel),
    codigoCliente: texto(dados.codigoCliente),
    dadosCadastro: texto(dados.dataCadastro || row.updated_at),
    pagamento: texto(dados.pagamento),
    documentos: documentos.map((d) => ({
      nome: texto(d.nome, "documento"),
      url: texto(d.url || d.link),
      data: texto(d.data || d.dataCriacao),
    })),
    fotos: fotos.map((f) => ({
      nome: texto(f.nome, "foto"),
      url: texto(f.url || f.link),
      data: texto(f.data || f.dataCriacao),
    })),
  };
}

export interface Motorista {
  id: number;
  nome: string;
  apelido: string;
  telefone: string;
  whatsapp: string;
  email: string;
  documento: string;
  endereco: string;
  obs: string;
  placa: string;
  modelo: string;
  ativo: boolean;
  dadosCadastro: string;
  documentos: { nome: string; url: string; data: string }[];
  fotos: { nome: string; url: string; data: string }[];
}

/** Mapeia uma linha da tabela `motoristas` (dados dentro do JSON `dados`) para o app. */
export function normalizeMotorista(row: Row): Motorista {
  const dados = asRow(row.dados);
  const documentos = asRows(dados.documentos);
  const fotos = asRows(dados.fotos);
  return {
    id: numero(row.id),
    nome: texto(dados.nome || row.nome, "—"),
    apelido: texto(dados.apelido),
    telefone: texto(dados.telefone || row.telefone),
    whatsapp: texto(dados.whatsapp),
    email: texto(dados.email),
    documento: texto(dados.doc || dados.cpf || dados.cnpj),
    endereco: texto(dados.endereco),
    obs: texto(dados.obs),
    placa: texto(dados.placa),
    modelo: texto(dados.modelo || dados.veiculo),
    ativo: dados.ativo !== false,
    dadosCadastro: texto(dados.dataCadastro || row.updated_at),
    documentos: documentos.map((d) => ({
      nome: texto(d.nome, "documento"),
      url: texto(d.url || d.link),
      data: texto(d.data || d.dataCriacao),
    })),
    fotos: fotos.map((f) => ({
      nome: texto(f.nome, "foto"),
      url: texto(f.url || f.link),
      data: texto(f.data || f.dataCriacao),
    })),
  };
}

export interface Despesa {
  id: number;
  descricao: string;
  local: string;
  categoria: string;
  data: string;
  valor: number;
  formaPgto: string;
  nomeCartao: string;
  documentos: { nome: string; url: string; data: string }[];
}

/** Mapeia uma linha bruta da tabela `despesas` para o formato do app. */
export function normalizeDespesa(row: Row): Despesa {
  const documentos = asRows(row.documentos);
  return {
    id: numero(row.id),
    descricao: texto(row.descricao, "—"),
    local: texto(row.local),
    categoria: texto(row.categoria, "Geral"),
    data: texto(row.data),
    valor: numero(row.valor),
    formaPgto: texto(row.forma_pgto || row.formaPgto, "—"),
    nomeCartao: texto(row.nome_cartao || row.nomeCartao),
    documentos: documentos.map((d) => ({
      nome: texto(d.nome, "documento"),
      url: texto(d.url || d.link),
      data: texto(d.data || d.dataCriacao),
    })),
  };
}

export interface Recibo {
  id: number;
  clienteNome: string;
  clienteEmail: string;
  valor: number;
  status: string;
  txid: string;
  comprovante: string;
  numero: string;
  criadoEm: string;
  confirmadoEm: string;
  rotas: { id: number; cliente: string; valor: number }[];
}

/** Mapeia uma linha da tabela `pagamentos_clientes` para o formato do app. */
export function normalizeRecibo(row: Row): Recibo {
  const rotas = asRows(row.rotas);
  const recibo = asRow(row.recibo);
  return {
    id: numero(row.id),
    clienteNome: texto(row.cliente_nome, "—"),
    clienteEmail: texto(row.cliente_email),
    valor: numero(row.valor),
    status: texto(row.status, "—"),
    txid: texto(row.txid),
    comprovante: texto(row.comprovante),
    numero: texto(row.recibo_numero || recibo.numero, "—"),
    criadoEm: texto(row.criado_em),
    confirmadoEm: texto(row.confirmado_em),
    rotas: rotas.map((r) => ({
      id: numero(r.id),
      cliente: texto(r.cliente, "—"),
      valor: numero(r.valor),
    })),
  };
}

export interface PixCobranca {
  id: number;
  cliente: string;
  email: string;
  valor: number;
  status: string;
  mpStatus: string;
  qrCode: string;
  criadoEm: string;
  pagoEm: string;
  rotaIds: number[];
}

/** Mapeia uma linha da tabela `pix_cobrancas` para o formato do app. */
function positiveIntegerId(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return null;
  const parsed = Number(value.trim());
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

/** Normaliza a cobrança PIX e mantém somente IDs de rota inteiros e seguros. */
export function normalizePix(row: Row): PixCobranca {
  return {
    id: numero(row.id),
    cliente: texto(row.cliente, "—"),
    email: texto(row.email),
    valor: numero(row.valor),
    status: texto(row.status, "—"),
    mpStatus: texto(row.mp_status),
    qrCode: texto(row.qr_code),
    criadoEm: texto(row.criado_em),
    pagoEm: texto(row.pago_em),
    rotaIds: Array.isArray(row.rota_ids)
      ? row.rota_ids
          .map(positiveIntegerId)
          .filter((id): id is number => id !== null)
      : [],
  };
}

export interface Rastreamento {
  motoristaId: number;
  motoristaNome: string;
  lat: number;
  lng: number;
  precisao: number;
  velocidade: number;
  atualizadoEm: string;
}

/** Mapeia uma linha da tabela `rastreamento` para o formato do app. */
export function normalizeRastreamento(row: Row): Rastreamento {
  return {
    motoristaId: numero(row.motorista_id),
    motoristaNome: texto(row.motorista_nome, "—"),
    lat: numero(row.lat),
    lng: numero(row.lng),
    precisao: numero(row.precisao),
    velocidade: numero(row.velocidade),
    atualizadoEm: texto(row.updated_at),
  };
}

export interface DadosEmpresa {
  razaoSocial: string;
  nomeFantasia: string;
  cnpj: string;
  inscricaoEstadual: string;
  inscricaoMunicipal: string;
  endereco: string;
  numero: string;
  complemento: string;
  bairro: string;
  cep: string;
  cidade: string;
  uf: string;
  telefone: string;
  whatsapp: string;
  email: string;
  responsavel: string;
  capitalSocial: string;
  logoUrl: string;
}

/** Mapeia a linha da tabela `dados_empresa` para o formato do app. */
export function normalizeDadosEmpresa(row: Row): DadosEmpresa {
  return {
    razaoSocial: texto(row.emp_razaosocial),
    nomeFantasia: texto(row.emp_nomefantasia),
    cnpj: texto(row.emp_cnpj),
    inscricaoEstadual: texto(row.emp_inscricaoest),
    inscricaoMunicipal: texto(row.emp_inscricaomun),
    endereco: texto(row.emp_endereco),
    numero: texto(row.emp_numero),
    complemento: texto(row.emp_complemento),
    bairro: texto(row.emp_bairro),
    cep: texto(row.emp_cep),
    cidade: texto(row.emp_cidade),
    uf: texto(row.emp_uf),
    telefone: texto(row.emp_telefone),
    whatsapp: texto(row.emp_whatsapp),
    email: texto(row.emp_email),
    responsavel: texto(row.emp_responsavel),
    capitalSocial: texto(row.emp_capitalsocial),
    logoUrl: texto(row.emp_logourl),
  };
}

export interface Destino {
  id: number;
  nome: string;
  destino: string;
  endereco: string;
  bairro: string;
  telefone: string;
  local: string;
  ultimaUso: string;
}

/** Mapeia uma linha da tabela `destinos` para o formato do app. */
export function normalizeDestino(row: Row): Destino {
  return {
    id: numero(row.id),
    nome: texto(row.nome, "—"),
    destino: texto(row.destino),
    endereco: texto(row.endereco),
    bairro: texto(row.bairro),
    telefone: texto(row.telefone),
    local: texto(row.local),
    ultimaUso: texto(row.ultima_uso),
  };
}

export interface ResumoRelatorios {
  total: number;
  concluidas: number;
  pendentes: number;
  valorTotal: number;
  valorRecebido: number;
  valorPendente: number;
  despesasTotal: number;
  lucro: number;
}

/** Calcula resumo do relatório a partir de rotas e despesas. */
export function resumoRelatorios(rotas: Rota[], despesas: Despesa[]): ResumoRelatorios {
  const valorTotal = rotas.reduce((s, r) => s + r.valor, 0);
  const valorRecebido = rotas
    .filter((r) => /receb|pago|conclui/i.test(r.statusBruto + r.statusExecucaoBruto))
    .reduce((s, r) => s + r.valor, 0);
  const valorPendente = valorTotal - valorRecebido;
  const despesasTotal = despesas.reduce((s, d) => s + d.valor, 0);
  return {
    total: rotas.length,
    concluidas: rotas.filter((r) => r.status === "concluída").length,
    pendentes: rotas.filter((r) => r.status !== "concluída").length,
    valorTotal,
    valorRecebido,
    valorPendente,
    despesasTotal,
    lucro: valorRecebido - despesasTotal,
  };
}

/** Formata valor numérico para a moeda brasileira. */
export function formatarBRL(v: number): string {
  return "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Data atual em yyyy-mm-dd (para filtros). */
export function hojeISO(): string {
  return new Date().toISOString().slice(0, 10);
}
