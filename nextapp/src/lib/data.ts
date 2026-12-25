// Tipos e normalização dos dados do Supabase para o formato de exibição do app.

export type StatusRota = "em rota" | "pendente" | "concluída";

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
export function normalizeRota(row: any): Rota {
  return {
    id: Number(row.id) || 0,
    cliente: row.cliente || "—",
    origem: row.origem || "—",
    destino: row.destino || "—",
    data: row.data || "",
    status: normalizeStatus(row.status || "", row.statusexecucao || ""),
    statusBruto: row.status || "",
    statusExecucaoBruto: row.statusexecucao || "",
    pagamento: row.pagamento || "—",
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
export function normalizeCliente(row: any): Cliente {
  const dados = row.dados || {};
  const documentos = Array.isArray(dados.documentos) ? dados.documentos : [];
  const fotos = Array.isArray(dados.fotos) ? dados.fotos : [];
  return {
    id: Number(row.id) || 0,
    nome: dados.nome || row.nome || "—",
    apelido: dados.apelido || "",
    documento: dados.doc || dados.cpf || dados.cnpj || "",
    tipoPessoa: dados.tipoPessoa || "PF",
    email: dados.email || "",
    telefone: dados.telefone || row.telefone || "",
    whatsapp: dados.whatsapp || "",
    endereco: dados.endereco || "",
    obs: dados.obs || "",
    responsavel: dados.responsavel || "",
    codigoCliente: dados.codigoCliente || "",
    dadosCadastro: dados.dataCadastro || row.updated_at || "",
    pagamento: dados.pagamento || "",
    documentos: documentos.map((d: any) => ({
      nome: d.nome || "documento",
      url: d.url || d.link || "",
      data: d.data || d.dataCriacao || "",
    })),
    fotos: fotos.map((f: any) => ({
      nome: f.nome || "foto",
      url: f.url || f.link || "",
      data: f.data || f.dataCriacao || "",
    })),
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
export function normalizeMotorista(row: any): Motorista {
  const dados = row.dados || {};
  const documentos = Array.isArray(dados.documentos) ? dados.documentos : [];
  const fotos = Array.isArray(dados.fotos) ? dados.fotos : [];
  return {
    id: Number(row.id) || 0,
    nome: dados.nome || row.nome || "—",
    apelido: dados.apelido || "",
    telefone: dados.telefone || row.telefone || "",
    whatsapp: dados.whatsapp || "",
    email: dados.email || "",
    documento: dados.doc || dados.cpf || dados.cnpj || "",
    endereco: dados.endereco || "",
    obs: dados.obs || "",
    placa: dados.placa || "",
    modelo: dados.modelo || dados.veiculo || "",
    ativo: dados.ativo !== false,
    dadosCadastro: dados.dataCadastro || row.updated_at || "",
    documentos: documentos.map((d: any) => ({
      nome: d.nome || "documento",
      url: d.url || d.link || "",
      data: d.data || d.dataCriacao || "",
    })),
    fotos: fotos.map((f: any) => ({
      nome: f.nome || "foto",
      url: f.url || f.link || "",
      data: f.data || f.dataCriacao || "",
    })),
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
export function normalizeDespesa(row: any): Despesa {
  const documentos = Array.isArray(row.documentos) ? row.documentos : [];
  return {
    id: Number(row.id) || 0,
    descricao: row.descricao || "—",
    local: row.local || "",
    categoria: row.categoria || "Geral",
    data: row.data || "",
    valor: Number(row.valor) || 0,
    formaPgto: row.forma_pgto || row.formaPgto || "—",
    nomeCartao: row.nome_cartao || row.nomeCartao || "",
    documentos: documentos.map((d: any) => ({
      nome: d.nome || "documento",
      url: d.url || d.link || "",
      data: d.data || d.dataCriacao || "",
    })),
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
export function normalizeRecibo(row: any): Recibo {
  const rotas = Array.isArray(row.rotas) ? row.rotas : [];
  const recibo = row.recibo || {};
  return {
    id: Number(row.id) || 0,
    clienteNome: row.cliente_nome || "—",
    clienteEmail: row.cliente_email || "",
    valor: Number(row.valor) || 0,
    status: row.status || "—",
    txid: row.txid || "",
    comprovante: row.comprovante || "",
    numero: row.recibo_numero || recibo.numero || "—",
    criadoEm: row.criado_em || "",
    confirmadoEm: row.confirmado_em || "",
    rotas: rotas.map((r: any) => ({
      id: Number(r.id) || 0,
      cliente: r.cliente || "—",
      valor: Number(r.valor) || 0,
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
export function normalizePix(row: any): PixCobranca {
  return {
    id: Number(row.id) || 0,
    cliente: row.cliente || "—",
    email: row.email || "",
    valor: Number(row.valor) || 0,
    status: row.status || "—",
    mpStatus: row.mp_status || "",
    qrCode: row.qr_code || "",
    criadoEm: row.criado_em || "",
    pagoEm: row.pago_em || "",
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
export function normalizeRastreamento(row: any): Rastreamento {
  return {
    motoristaId: Number(row.motorista_id) || 0,
    motoristaNome: row.motorista_nome || "—",
    lat: Number(row.lat) || 0,
    lng: Number(row.lng) || 0,
    precisao: Number(row.precisao) || 0,
    velocidade: Number(row.velocidade) || 0,
    atualizadoEm: row.updated_at || "",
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
export function normalizeDadosEmpresa(row: any): DadosEmpresa {
  return {
    razaoSocial: row.emp_razaosocial || "",
    nomeFantasia: row.emp_nomefantasia || "",
    cnpj: row.emp_cnpj || "",
    inscricaoEstadual: row.emp_inscricaoest || "",
    inscricaoMunicipal: row.emp_inscricaomun || "",
    endereco: row.emp_endereco || "",
    numero: row.emp_numero || "",
    complemento: row.emp_complemento || "",
    bairro: row.emp_bairro || "",
    cep: row.emp_cep || "",
    cidade: row.emp_cidade || "",
    uf: row.emp_uf || "",
    telefone: row.emp_telefone || "",
    whatsapp: row.emp_whatsapp || "",
    email: row.emp_email || "",
    responsavel: row.emp_responsavel || "",
    capitalSocial: row.emp_capitalsocial || "",
    logoUrl: row.emp_logourl || "",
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
export function normalizeDestino(row: any): Destino {
  return {
    id: Number(row.id) || 0,
    nome: row.nome || "—",
    destino: row.destino || "",
    endereco: row.endereco || "",
    bairro: row.bairro || "",
    telefone: row.telefone || "",
    local: row.local || "",
    ultimaUso: row.ultima_uso || "",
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
