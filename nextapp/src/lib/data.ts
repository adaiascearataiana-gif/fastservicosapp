// Tipos e normalização dos dados do Supabase para o formato de exibição do app.

export type StatusRota = "em rota" | "pendente" | "concluída";

type RawRow = Record<string, unknown>;

function text(row: RawRow, key: string, fallback = ""): string {
  const value = row[key];
  return typeof value === "string" ? value : value == null ? fallback : String(value);
}

function firstText(row: RawRow, keys: string[], fallback = ""): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.length > 0) return value;
  }
  return fallback;
}

function records(value: unknown): RawRow[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is RawRow =>
      item !== null && typeof item === "object" && !Array.isArray(item),
  );
}

function record(value: unknown): RawRow {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as RawRow
    : {};
}

function attachmentItems(value: unknown) {
  return records(value).map((item) => ({
    nome: firstText(item, ["nome"], "documento"),
    url: firstText(item, ["url", "link"]),
    data: firstText(item, ["data", "dataCriacao"]),
  }));
}

/** Normaliza o status/statusexecucao bruto do Supabase para uma das 3 categorias. */
export function normalizeStatus(status: string, statusExecucao: string): StatusRota {
  const s = `${status || ""} ${statusExecucao || ""}`.toLowerCase();
  if (/conclui|final|done/i.test(s)) return "concluída";
  if (/em rota|em_rota|executando|running|ativo/i.test(s)) return "em rota";
  return "pendente";
}

// ============================================================
// Rotas
// ============================================================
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
export function normalizeRota(row: RawRow): Rota {
  const status = text(row, "status");
  const statusExecucao = text(row, "statusexecucao");
  return {
    id: Number(row.id) || 0,
    cliente: text(row, "cliente", "—"),
    origem: text(row, "origem", "—"),
    destino: text(row, "destino", "—"),
    data: text(row, "data"),
    status: normalizeStatus(status, statusExecucao),
    statusBruto: status,
    statusExecucaoBruto: statusExecucao,
    pagamento: text(row, "pagamento", "—"),
    valor: Number(row.valor) || 0,
  };
}

// ============================================================
// Clientes (com documentos/fotos do jsonb `dados`)
// ============================================================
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
export function normalizeCliente(row: RawRow): Cliente {
  const dados = record(row.dados);
  return {
    id: Number(row.id) || 0,
    nome: firstText(dados, ["nome"], text(row, "nome", "—")),
    apelido: text(dados, "apelido"),
    documento: firstText(dados, ["doc", "cpf", "cnpj"]),
    tipoPessoa: text(dados, "tipoPessoa", "PF"),
    email: text(dados, "email"),
    telefone: firstText(dados, ["telefone"], text(row, "telefone")),
    whatsapp: text(dados, "whatsapp"),
    endereco: text(dados, "endereco"),
    obs: text(dados, "obs"),
    responsavel: text(dados, "responsavel"),
    codigoCliente: text(dados, "codigoCliente"),
    dadosCadastro: firstText(dados, ["dataCadastro"], text(row, "updated_at")),
    pagamento: text(dados, "pagamento"),
    documentos: attachmentItems(dados.documentos),
    fotos: attachmentItems(dados.fotos),
  };
}

// ============================================================
// Motoristas (dados dentro do jsonb `dados`)
// ============================================================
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

/** Mapeia uma linha da tabela `motoristas` (coluna JSON `dados`) para o app. */
export function normalizeMotorista(row: RawRow): Motorista {
  const dados = record(row.dados);
  return {
    id: Number(row.id) || 0,
    nome: firstText(dados, ["nome"], text(row, "nome", "—")),
    apelido: text(dados, "apelido"),
    telefone: firstText(dados, ["telefone"], text(row, "telefone")),
    whatsapp: text(dados, "whatsapp"),
    email: text(dados, "email"),
    documento: firstText(dados, ["doc", "cpf", "cnpj"]),
    endereco: text(dados, "endereco"),
    obs: text(dados, "obs"),
    placa: text(dados, "placa"),
    modelo: firstText(dados, ["modelo", "veiculo"]),
    ativo: dados.ativo !== false,
    dadosCadastro: firstText(dados, ["dataCadastro"], text(row, "updated_at")),
    documentos: attachmentItems(dados.documentos),
    fotos: attachmentItems(dados.fotos),
  };
}

// ============================================================
// Despesas (com documentos, forma de pagamento, etc.)
// ============================================================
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
export function normalizeDespesa(row: RawRow): Despesa {
  return {
    id: Number(row.id) || 0,
    descricao: text(row, "descricao", "—"),
    local: text(row, "local"),
    categoria: text(row, "categoria", "Geral"),
    data: text(row, "data"),
    valor: Number(row.valor) || 0,
    formaPgto: firstText(row, ["forma_pgto", "formaPgto"], "—"),
    nomeCartao: firstText(row, ["nome_cartao", "nomeCartao"]),
    documentos: attachmentItems(row.documentos),
  };
}

// ============================================================
// Recibos / PIX (pagamentos_clientes + pix_cobrancas)
// ============================================================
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
export function normalizeRecibo(row: RawRow): Recibo {
  const recibo = record(row.recibo);
  return {
    id: Number(row.id) || 0,
    clienteNome: text(row, "cliente_nome", "—"),
    clienteEmail: text(row, "cliente_email"),
    valor: Number(row.valor) || 0,
    status: text(row, "status", "—"),
    txid: text(row, "txid"),
    comprovante: text(row, "comprovante"),
    numero: firstText(row, ["recibo_numero"], text(recibo, "numero", "—")),
    criadoEm: text(row, "criado_em"),
    confirmadoEm: text(row, "confirmado_em"),
    rotas: records(row.rotas).map((item) => ({
      id: Number(item.id) || 0,
      cliente: text(item, "cliente", "—"),
      valor: Number(item.valor) || 0,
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
export function normalizePix(row: RawRow): PixCobranca {
  return {
    id: Number(row.id) || 0,
    cliente: text(row, "cliente", "—"),
    email: text(row, "email"),
    valor: Number(row.valor) || 0,
    status: text(row, "status", "—"),
    mpStatus: text(row, "mp_status"),
    qrCode: text(row, "qr_code"),
    criadoEm: text(row, "criado_em"),
    pagoEm: text(row, "pago_em"),
    rotaIds: Array.isArray(row.rota_ids) ? row.rota_ids.map(Number) : [],
  };
}

// ============================================================
// Rastreamento
// ============================================================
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
export function normalizeRastreamento(row: RawRow): Rastreamento {
  return {
    motoristaId: Number(row.motorista_id) || 0,
    motoristaNome: text(row, "motorista_nome", "—"),
    lat: Number(row.lat) || 0,
    lng: Number(row.lng) || 0,
    precisao: Number(row.precisao) || 0,
    velocidade: Number(row.velocidade) || 0,
    atualizadoEm: text(row, "updated_at"),
  };
}

// ============================================================
// Dados da empresa (configurações)
// ============================================================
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
export function normalizeDadosEmpresa(row: RawRow): DadosEmpresa {
  return {
    razaoSocial: text(row, "emp_razaosocial"),
    nomeFantasia: text(row, "emp_nomefantasia"),
    cnpj: text(row, "emp_cnpj"),
    inscricaoEstadual: text(row, "emp_inscricaoest"),
    inscricaoMunicipal: text(row, "emp_inscricaomun"),
    endereco: text(row, "emp_endereco"),
    numero: text(row, "emp_numero"),
    complemento: text(row, "emp_complemento"),
    bairro: text(row, "emp_bairro"),
    cep: text(row, "emp_cep"),
    cidade: text(row, "emp_cidade"),
    uf: text(row, "emp_uf"),
    telefone: text(row, "emp_telefone"),
    whatsapp: text(row, "emp_whatsapp"),
    email: text(row, "emp_email"),
    responsavel: text(row, "emp_responsavel"),
    capitalSocial: text(row, "emp_capitalsocial"),
    logoUrl: text(row, "emp_logourl"),
  };
}

// ============================================================
// Destinos (pontos de entrega)
// ============================================================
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
export function normalizeDestino(row: RawRow): Destino {
  return {
    id: Number(row.id) || 0,
    nome: text(row, "nome", "—"),
    destino: text(row, "destino"),
    endereco: text(row, "endereco"),
    bairro: text(row, "bairro"),
    telefone: text(row, "telefone"),
    local: text(row, "local"),
    ultimaUso: text(row, "ultima_uso"),
  };
}

// ============================================================
// Relatórios
// ============================================================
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

// ============================================================
// Util
// ============================================================

/** Formata valor numérico para a moeda brasileira. */
export function formatarBRL(v: number): string {
  return "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Data atual em yyyy-mm-dd (para filtros). */
export function hojeISO(): string {
  return new Date().toISOString().slice(0, 10);
}
