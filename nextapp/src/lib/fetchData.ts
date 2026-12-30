// Busca dados do Supabase com fallback para dados de demonstração.
// Retorna um flag `demo` indicando se os dados são de demonstração (Supabase
// indisponível/vazio) ou reais. Usado por Server Components e API Routes.

import { supabaseGet } from "./supabase";
import { sampleRotas, sampleDespesas, sampleClientes, sampleMotoristas } from "./sample";
import {
  normalizeRota,
  normalizeDespesa,
  normalizeCliente,
  normalizeMotorista,
  normalizeRecibo,
  normalizePix,
  normalizeRastreamento,
  normalizeDadosEmpresa,
  normalizeDestino,
  resumoRelatorios,
  type Rota,
  type Despesa,
  type Cliente,
  type Motorista,
  type Recibo,
  type PixCobranca,
  type Rastreamento,
  type DadosEmpresa,
  type Destino,
  type ResumoRelatorios,
} from "./data";

export interface ResultadoRotas {
  rotas: Rota[];
  demo: boolean;
}

export async function fetchRotas(): Promise<ResultadoRotas> {
  try {
    const rows = await supabaseGet("rotas");
    if (rows && rows.length > 0) {
      return { rotas: rows.map(normalizeRota), demo: false };
    }
    return { rotas: sampleRotas.map(normalizeRota), demo: true };
  } catch {
    return { rotas: sampleRotas.map(normalizeRota), demo: true };
  }
}

export interface ResultadoDespesas {
  despesas: Despesa[];
  demo: boolean;
}

export async function fetchDespesas(): Promise<ResultadoDespesas> {
  try {
    const rows = await supabaseGet("despesas");
    if (rows && rows.length > 0) {
      return { despesas: rows.map(normalizeDespesa), demo: false };
    }
    return { despesas: sampleDespesas.map(normalizeDespesa), demo: true };
  } catch {
    return { despesas: sampleDespesas.map(normalizeDespesa), demo: true };
  }
}

export interface DashboardData {
  demo: boolean;
  rotas: Rota[];
  despesas: Despesa[];
  receita: number;
  totalDespesas: number;
  emRot: number;
  concluidas: number;
  clientes: number;
}

export async function fetchDashboard(): Promise<DashboardData> {
  let rotas: Rota[] = [];
  let despesas: Despesa[] = [];
  let clientes = 0;
  let demo = false;

  try {
    const [r, d, c] = await Promise.all([
      supabaseGet("rotas"),
      supabaseGet("despesas"),
      supabaseGet("clientes"),
    ]);
    rotas = (r && r.length ? r : sampleRotas).map(normalizeRota);
    despesas = (d && d.length ? d : sampleDespesas).map(normalizeDespesa);
    clientes = c && c.length ? c.length : 0;
    demo = !(r && r.length) && !(d && d.length);
  } catch {
    rotas = sampleRotas.map(normalizeRota);
    despesas = sampleDespesas.map(normalizeDespesa);
    clientes = 0;
    demo = true;
  }

  return {
    demo,
    rotas,
    despesas,
    clientes,
    receita: rotas.reduce((s, x) => s + x.valor, 0),
    totalDespesas: despesas.reduce((s, x) => s + x.valor, 0),
    emRot: rotas.filter((r) => r.status === "em rota").length,
    concluidas: rotas.filter((r) => r.status === "concluída").length,
  };
}

export interface ResultadoClientes {
  clientes: Cliente[];
  demo: boolean;
}

export async function fetchClientes(): Promise<ResultadoClientes> {
  try {
    const rows = await supabaseGet("clientes");
    if (rows && rows.length > 0) {
      return { clientes: rows.map(normalizeCliente), demo: false };
    }
    return { clientes: sampleClientes.map(normalizeCliente), demo: true };
  } catch {
    return { clientes: sampleClientes.map(normalizeCliente), demo: true };
  }
}

export interface ResultadoMotoristas {
  motoristas: Motorista[];
  demo: boolean;
}

export async function fetchMotoristas(): Promise<ResultadoMotoristas> {
  try {
    const rows = await supabaseGet("motoristas");
    if (rows && rows.length > 0) {
      return { motoristas: rows.map(normalizeMotorista), demo: false };
    }
    return { motoristas: sampleMotoristas.map(normalizeMotorista), demo: true };
  } catch {
    return { motoristas: sampleMotoristas.map(normalizeMotorista), demo: true };
  }
}

// ============================================================
// Recibos / PIX (pagamentos_clientes + pix_cobrancas)
// ============================================================
export interface ResultadoRecibos {
  recibos: Recibo[];
  demo: boolean;
}

export async function fetchRecibos(): Promise<ResultadoRecibos> {
  try {
    const rows = await supabaseGet("pagamentos_clientes");
    if (rows && rows.length > 0) {
      return { recibos: rows.map(normalizeRecibo), demo: false };
    }
    return { recibos: [], demo: true };
  } catch {
    return { recibos: [], demo: true };
  }
}

export interface ResultadoPix {
  pix: PixCobranca[];
  demo: boolean;
}

export async function fetchPix(): Promise<ResultadoPix> {
  try {
    const rows = await supabaseGet("pix_cobrancas");
    if (rows && rows.length > 0) {
      return { pix: rows.map(normalizePix), demo: false };
    }
    return { pix: [], demo: true };
  } catch {
    return { pix: [], demo: true };
  }
}

// ============================================================
// Rastreamento
// ============================================================
export interface ResultadoRastreamento {
  pontos: Rastreamento[];
  demo: boolean;
}

export async function fetchRastreamento(): Promise<ResultadoRastreamento> {
  try {
    const rows = await supabaseGet("rastreamento");
    if (rows && rows.length > 0) {
      return { pontos: rows.map(normalizeRastreamento), demo: false };
    }
    return { pontos: [], demo: true };
  } catch {
    return { pontos: [], demo: true };
  }
}

// ============================================================
// Dados da empresa (configurações)
// ============================================================
export interface ResultadoEmpresa {
  dados: DadosEmpresa | null;
  demo: boolean;
}

export async function fetchDadosEmpresa(): Promise<ResultadoEmpresa> {
  try {
    const rows = await supabaseGet("dados_empresa");
    if (rows && rows.length > 0) {
      return { dados: normalizeDadosEmpresa(rows[0]), demo: false };
    }
    return { dados: null, demo: true };
  } catch {
    return { dados: null, demo: true };
  }
}

// ============================================================
// Destinos
// ============================================================
export interface ResultadoDestinos {
  destinos: Destino[];
  demo: boolean;
}

export async function fetchDestinos(): Promise<ResultadoDestinos> {
  try {
    const rows = await supabaseGet("destinos");
    if (rows && rows.length > 0) {
      return { destinos: rows.map(normalizeDestino), demo: false };
    }
    return { destinos: [], demo: true };
  } catch {
    return { destinos: [], demo: true };
  }
}

// ============================================================
// Relatórios
// ============================================================
export interface ResultadoRelatorios {
  resumo: ResumoRelatorios;
  rotas: Rota[];
  despesas: Despesa[];
  demo: boolean;
}

export async function fetchRelatorios(): Promise<ResultadoRelatorios> {
  let rotas: Rota[] = [];
  let despesas: Despesa[] = [];
  let demo = false;
  try {
    const [r, d] = await Promise.all([supabaseGet("rotas"), supabaseGet("despesas")]);
    rotas = (r && r.length ? r : sampleRotas).map(normalizeRota);
    despesas = (d && d.length ? d : sampleDespesas).map(normalizeDespesa);
    demo = !(r && r.length) && !(d && d.length);
  } catch {
    rotas = sampleRotas.map(normalizeRota);
    despesas = sampleDespesas.map(normalizeDespesa);
    demo = true;
  }
  return { resumo: resumoRelatorios(rotas, despesas), rotas, despesas, demo };
}
