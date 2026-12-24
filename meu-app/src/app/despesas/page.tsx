import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Botao } from "@/components/ui/Botao";
import { fetchDespesas } from "@/lib/fetchData";
import { formatarBRL } from "@/lib/data";
import { Plus, Wallet, TrendingUp, TrendingDown, Info } from "lucide-react";

const tomCategoria: Record<string, "neutral" | "info" | "brand" | "accent"> = {
  Operacional: "neutral",
  Materiais: "info",
  Tecnologia: "brand",
  Financeiro: "accent",
};

function ConteudoDespesas() {
  return (
    <Suspense fallback={<Card className="h-72 animate-pulse bg-neutral-50" />}>
      <Despesas />
    </Suspense>
  );
}

async function Despesas() {
  const { despesas, demo } = await fetchDespesas();

  const total = despesas.reduce((s, d) => s + d.valor, 0);
  const porCategoria = despesas.reduce<Record<string, number>>((acc, d) => {
    acc[d.categoria] = (acc[d.categoria] || 0) + d.valor;
    return acc;
  }, {});
  const maiorCategoria = Object.entries(porCategoria).sort((a, b) => b[1] - a[1])[0];

  const resumo = [
    { icone: Wallet, label: "Total de despesas", valor: formatarBRL(total), variacao: "+12%", cor: "bg-danger-soft text-danger" },
    { icone: TrendingUp, label: "Maior categoria", valor: maiorCategoria ? maiorCategoria[0] : "—", variacao: maiorCategoria ? formatarBRL(maiorCategoria[1]) : "", cor: "bg-success-soft text-success" },
    { icone: TrendingDown, label: "Lançamentos", valor: String(despesas.length), variacao: "no mês", cor: "bg-accent-50 text-accent-600" },
  ];

  return (
    <AppShell titulo="Despesas" subtitulo="Controle financeiro da operação">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Despesas</h2>
          <p className="mt-1 text-sm text-neutral-500">Resumo do mês em curso</p>
        </div>
        <div className="flex items-center gap-3">
          {demo ? (
            <Badge tom="warning">
              <Info size={12} />
              Dados de demonstração
            </Badge>
          ) : null}
          <Botao>
            <Plus size={18} />
            Nova despesa
          </Botao>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {resumo.map((s) => {
          const Icone = s.icone;
          return (
            <Card key={s.label} className="p-5">
              <div className="flex items-center justify-between">
                <div className={`grid h-11 w-11 place-items-center rounded-xl ${s.cor}`}>
                  <Icone size={22} strokeWidth={2.2} />
                </div>
                {s.variacao ? (
                  <span className="text-xs font-semibold text-neutral-400">{s.variacao}</span>
                ) : null}
              </div>
              <p className="mt-4 font-display text-2xl font-extrabold text-neutral-900">{s.valor}</p>
              <p className="mt-0.5 text-sm text-neutral-500">{s.label}</p>
            </Card>
          );
        })}
      </div>

      <Card className="mt-6">
        <CardHeader titulo="Lançamentos" subtitulo={`${despesas.length} despesas registradas`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left">
            <thead>
              <tr className="border-y border-neutral-100 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-400">
                <th className="px-5 py-3 font-semibold">Descrição</th>
                <th className="px-5 py-3 font-semibold">Categoria</th>
                <th className="px-5 py-3 font-semibold">Data</th>
                <th className="px-5 py-3 text-right font-semibold">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {despesas.map((d) => (
                <tr key={d.id} className="transition-colors hover:bg-neutral-50/60">
                  <td className="px-5 py-3.5 font-medium text-neutral-800">{d.descricao}</td>
                  <td className="px-5 py-3.5">
                    <Badge tom={tomCategoria[d.categoria] || "neutral"}>{d.categoria}</Badge>
                  </td>
                  <td className="px-5 py-3.5 text-sm text-neutral-500">{d.data}</td>
                  <td className="px-5 py-3.5 text-right font-semibold text-neutral-900">{formatarBRL(d.valor)}</td>
                </tr>
              ))}
            </tbody>
            {despesas.length === 0 ? (
              <tbody>
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-sm text-neutral-400">
                    Nenhuma despesa registrada.
                  </td>
                </tr>
              </tbody>
            ) : null}
          </table>
        </div>
      </Card>
    </AppShell>
  );
}

export default function DespesasPage() {
  return <ConteudoDespesas />;
}
