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
  type Rota,
  type Despesa,
  type Cliente,
  type Motorista,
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
}

export async function fetchDashboard(): Promise<DashboardData> {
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

  return {
    demo,
    rotas,
    despesas,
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
