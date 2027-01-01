// Dados de demonstração usados como fallback quando o Supabase não está acessível
// (ex.: ambiente offline). Em produção com acesso ao Supabase, os dados reais são usados.

export const sampleRotas = [
  { id: 1, cliente: "Comercial do Ceará", origem: "Centro", destino: "Praia de Iracema", data: "2026-12-22", status: "EM ROTA", statusexecucao: "EM ROTA", valor: 120 },
  { id: 2, cliente: "Mercado Central", origem: "Fátima", destino: "José de Alencar", data: "2026-12-22", status: "PENDENTE", statusexecucao: "", valor: 85 },
  { id: 3, cliente: "Atlas Logística", origem: "Industrial", destino: "Porto do Mucuripe", data: "2026-12-22", status: "CONCLUÍDA", statusexecucao: "CONCLUÍDO", valor: 210 },
  { id: 4, cliente: "Dropa Cearenses", origem: "Aldeota", destino: "Maracanaú", data: "2026-12-22", status: "EM ROTA", statusexecucao: "EM ROTA", valor: 160 },
  { id: 5, cliente: "Verde Hortas", origem: "Papicu", destino: "Outubro", data: "2026-12-22", status: "PENDENTE", statusexecucao: "", valor: 95 },
  { id: 6, cliente: "Norte Comércio", origem: "Maranguape", destino: "Centro", data: "2026-12-22", status: "CONCLUÍDA", statusexecucao: "CONCLUÍDO", valor: 140 },
] as const;

export const sampleDespesas = [
  { id: 1, descricao: "Combustível", local: "Posto Central", categoria: "Operacional", data: "2026-12-20", valor: 620 },
  { id: 2, descricao: "Manutenção da frota", local: "Oficina", categoria: "Operacional", data: "2026-12-18", valor: 480 },
  { id: 3, descricao: "Embalagens", local: "Fornecedor", categoria: "Materiais", data: "2026-12-15", valor: 210 },
  { id: 4, descricao: "Pedágios", local: "BR-116", categoria: "Operacional", data: "2026-12-12", valor: 150 },
  { id: 5, descricao: "Plano de assinaturas", local: "Tech", categoria: "Tecnologia", data: "2026-12-01", valor: 89 },
] as const;

export const sampleClientes = [
  { id: 1, dados: { nome: "Comercial do Ceará", razaoSocial: "Comercial do Ceará Ltda", telefone: "(85) 9999-1111" } },
  { id: 2, dados: { nome: "Mercado Central", razaoSocial: "", telefone: "(85) 9999-2222" } },
  { id: 3, dados: { nome: "Atlas Logística", razaoSocial: "Atlas Logística ME", telefone: "(85) 9999-3333" } },
  { id: 4, dados: { nome: "Dropa Cearenses", razaoSocial: "", whatsapp: "+55 85 9999-4444" } },
  { id: 5, dados: { nome: "Verde Hortas", razaoSocial: "Verde Hortas Agricultura", telefone: "(85) 9999-5555" } },
] as const;

export const sampleMotoristas = [
  { id: 1, dados: { nome: "Adaías Araújo", telefone: "(85) 9888-1111" } },
  { id: 2, dados: { nome: "João Silva", telefone: "(85) 9888-2222" } },
  { id: 3, dados: { nome: "Maria Souza", whatsapp: "+55 85 9888-3333" } },
  { id: 4, dados: { nome: "Carlos Lima", telefone: "(85) 9888-4444" } },
] as const;
