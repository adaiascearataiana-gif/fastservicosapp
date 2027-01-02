import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getFastSession } from "@/lib/fast-session";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Botao } from "@/components/ui/Botao";
import { fetchDashboard } from "@/lib/fetchData";
import { formatarBRL } from "@/lib/data";
import {
  Route,
  Truck,
  Banknote,
  Wallet,
  TrendingUp,
  Plus,
  ArrowRight,
  Clock,
  CheckCircle2,
  CircleDot,
  Info,
  Users,
} from "lucide-react";

const statusTom: Record<string, "accent" | "warning" | "success"> = {
  "em rota": "accent",
  pendente: "warning",
  concluída: "success",
};

function ConteudoDashboard() {
  return (
    <Suspense fallback={<Card className="h-72 animate-pulse bg-neutral-50" />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const session = await getFastSession();
  if (!session) redirect("/login");
  const dados = await fetchDashboard(session.token);

  const estatisticas = [
    { icone: Route, label: "Rotas", valor: String(dados.rotas.length), variacao: "+12%", tom: "brand" as const },
    { icone: Truck, label: "Em operação", valor: String(dados.emRot), variacao: "ativo", tom: "accent" as const },
    { icone: Users, label: "Clientes", valor: String(dados.clientes), variacao: "cadastrados", tom: "info" as const },
    { icone: Banknote, label: "Faturamento", valor: formatarBRL(dados.receita), variacao: "+5%", tom: "success" as const },
    { icone: Wallet, label: "Despesas", valor: formatarBRL(dados.totalDespesas), variacao: "-3%", tom: "danger" as const },
  ];

  const tomVariacao: Record<string, string> = {
    brand: "text-brand-600 bg-brand-50",
    accent: "text-accent-600 bg-accent-50",
    info: "text-info bg-info-soft",
    success: "text-success bg-success-soft",
    danger: "text-danger bg-danger-soft",
  };

  const rotas = dados.rotas.slice(0, 4);
  const porcentagem = dados.rotas.length
    ? Math.round((dados.concluidas / dados.rotas.length) * 100)
    : 0;

  return (
    <AppShell titulo="Início" subtitulo="Visão geral do seu dia">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Bom dia, Adaías</h2>
          <p className="mt-1 text-sm text-neutral-500">
            Aqui está o resumo da sua operação de hoje.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {dados.demo ? (
            <Badge tom="warning">
              <Info size={12} />
              Dados de demonstração
            </Badge>
          ) : null}
          <Botao>
            <Plus size={18} />
            Nova rota
          </Botao>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {estatisticas.map((s) => {
          const Icone = s.icone;
          return (
            <Card key={s.label} className="p-5">
              <div className="flex items-center justify-between">
                <div
                  className={`grid h-11 w-11 place-items-center rounded-xl ${
                    s.tom === "brand"
                      ? "bg-brand-50 text-brand-600"
                      : s.tom === "accent"
                      ? "bg-accent-50 text-accent-600"
                      : s.tom === "info"
                      ? "bg-info-soft text-info"
                      : s.tom === "danger"
                      ? "bg-danger-soft text-danger"
                      : "bg-success-soft text-success"
                  }`}
                >
                  <Icone size={22} strokeWidth={2.2} />
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tomVariacao[s.tom]}`}>
                  {s.variacao}
                </span>
              </div>
              <p className="mt-4 font-display text-2xl font-extrabold text-neutral-900">{s.valor}</p>
              <p className="mt-0.5 text-sm text-neutral-500">{s.label}</p>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            titulo="Rotas do Dia"
            subtitulo={`${dados.rotas.length} rota(s)`}
            acao={
              <Botao variante="ghost" tamanho="sm">
                Ver tudo
                <ArrowRight size={15} />
              </Botao>
            }
          />
          <ul className="px-5 pb-5">
            {rotas.map((r) => (
              <li key={r.id} className="flex items-center gap-4 border-b border-neutral-100 py-4 last:border-0">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-500">
                  <Truck size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-neutral-900">{r.cliente}</p>
                  <p className="mt-0.5 flex items-center gap-2 truncate text-xs text-neutral-500">
                    <span className="truncate">{r.origem}</span>
                    <ArrowRight size={12} className="shrink-0" />
                    <span className="truncate">{r.destino}</span>
                  </p>
                </div>
                <div className="hidden items-center gap-1.5 text-xs text-neutral-400 sm:flex">
                  <Clock size={13} />
                  {r.data}
                </div>
                <Badge tom={statusTom[r.status]}>
                  {r.status === "em rota" ? <CircleDot size={12} /> : r.status === "concluída" ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                  {r.status}
                </Badge>
              </li>
            ))}
            {rotas.length === 0 ? (
              <li className="py-10 text-center text-sm text-neutral-400">Nenhuma rota encontrada.</li>
            ) : null}
          </ul>
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="bg-gradient-to-br from-brand-600 to-brand-800 text-white">
            <div className="p-5">
              <div className="flex items-center gap-2 text-brand-100">
                <TrendingUp size={16} />
                <span className="text-sm font-semibold">Conclusão no prazo</span>
              </div>
              <p className="mt-3 font-display text-3xl font-extrabold">{porcentagem}%</p>
              <p className="mt-1 text-sm text-brand-100">
                {dados.concluidas} de {dados.rotas.length} rotas concluídas
              </p>
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-accent-400" style={{ width: `${porcentagem}%` }} />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader titulo="Despesas do mês" />
            <div className="px-5 pb-5">
              <p className="font-display text-2xl font-extrabold text-neutral-900">
                {formatarBRL(dados.totalDespesas)}
              </p>
              <p className="mt-0.5 text-sm text-neutral-500">
                {dados.despesas.length} lançamento(s) registrado(s)
              </p>
              <div className="mt-4 flex -space-x-2">
                {dados.despesas.slice(0, 4).map((d) => (
                  <span
                    key={d.id}
                    className="grid h-9 w-9 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 ring-2 ring-white"
                    title={d.descricao}
                  >
                    {d.descricao.charAt(0)}
                  </span>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}

export default function Home() {
  return <ConteudoDashboard />;
}
