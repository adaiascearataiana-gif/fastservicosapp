"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { formatarBRL, type Rota, type Despesa, type ResumoRelatorios } from "@/lib/data";
import { Info, TrendingUp, TrendingDown, Wallet, Route, CheckCircle2, Clock, Banknote } from "lucide-react";

type Filtro = "todas" | "concluída" | "pendente";

export default function RelatorioPage() {
  const [resumo, setResumo] = useState<ResumoRelatorios | null>(null);
  const [rotas, setRotas] = useState<Rota[]>([]);
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [demo, setDemo] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [ini, setIni] = useState("");
  const [fim, setFim] = useState("");

  async function carregar() {
    setCarregando(true);
    try {
      const resp = await fetch("/api/relatorios", { cache: "no-store" });
      if (!resp.ok) throw new Error();
      const json = await resp.json();
      setResumo(json.resumo);
      setRotas(json.rotas || []);
      setDespesas(json.despesas || []);
      setDemo(!!json.demo);
    } catch {
      setDemo(true);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    let ativo = true;
    async function carregarInicial() {
      try {
        const resp = await fetch("/api/relatorios", { cache: "no-store" });
        if (!resp.ok) throw new Error("Falha ao carregar relatórios.");
        const json = (await resp.json()) as {
          resumo?: ResumoRelatorios;
          rotas?: Rota[];
          despesas?: Despesa[];
          demo?: boolean;
        };
        if (!ativo) return;
        setResumo(json.resumo ?? null);
        setRotas(Array.isArray(json.rotas) ? json.rotas : []);
        setDespesas(Array.isArray(json.despesas) ? json.despesas : []);
        setDemo(Boolean(json.demo));
      } catch {
        if (ativo) setDemo(true);
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void carregarInicial();
    return () => { ativo = false; };
  }, []);

  const lista = useMemo(() => {
    let base = rotas;
    if (filtro === "concluída") base = base.filter((r) => r.status === "concluída");
    else if (filtro === "pendente") base = base.filter((r) => r.status !== "concluída");
    if (ini) base = base.filter((r) => r.data >= ini);
    if (fim) base = base.filter((r) => r.data <= fim);
    return base;
  }, [rotas, filtro, ini, fim]);

  const estatisticas = resumo
    ? [
        { icone: Route, label: "Rotas", valor: String(resumo.total), cor: "bg-brand-50 text-brand-600" },
        { icone: CheckCircle2, label: "Concluídas", valor: String(resumo.concluidas), cor: "bg-success-soft text-success" },
        { icone: Clock, label: "Pendentes", valor: String(resumo.pendentes), cor: "bg-warning-soft text-warning" },
        { icone: Banknote, label: "Faturamento", valor: formatarBRL(resumo.valorTotal), cor: "bg-accent-50 text-accent-600" },
        { icone: TrendingUp, label: "Recebido", valor: formatarBRL(resumo.valorRecebido), cor: "bg-success-soft text-success" },
        { icone: Wallet, label: "Despesas", valor: formatarBRL(resumo.despesasTotal), cor: "bg-danger-soft text-danger" },
      ]
    : [];

  return (
    <AppShell titulo="Relatórios" subtitulo="Visão geral da operação">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Relatórios</h2>
          <p className="mt-1 text-sm text-neutral-500">
            Total, concluídas, pendentes e valores
          </p>
        </div>
        {demo ? (
          <Badge tom="warning">
            <Info size={12} />
            Dados de demonstração
          </Badge>
        ) : null}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {carregando ? (
          <Card className="col-span-2 h-28 animate-pulse bg-neutral-50" />
        ) : (
          estatisticas.map((s) => {
            const Icone = s.icone;
            return (
              <Card key={s.label} className="p-5">
                <div className={`grid h-11 w-11 place-items-center rounded-xl ${s.cor}`}>
                  <Icone size={22} strokeWidth={2.2} />
                </div>
                <p className="mt-4 font-display text-xl font-extrabold text-neutral-900">
                  {s.valor}
                </p>
                <p className="mt-0.5 text-xs text-neutral-500">{s.label}</p>
              </Card>
            );
          })
        )}
      </div>

      {resumo ? (
        <Card className="mb-6 bg-gradient-to-br from-brand-600 to-brand-800 p-5 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-brand-100">Lucro estimado</p>
              <p className="mt-1 font-display text-3xl font-extrabold">
                {formatarBRL(resumo.lucro)}
              </p>
            </div>
            <div className="text-right text-sm text-brand-100">
              <p>Recebido: {formatarBRL(resumo.valorRecebido)}</p>
              <p>Despesas: {formatarBRL(resumo.despesasTotal)}</p>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div className="flex gap-2">
          {(["todas", "concluída", "pendente"] as Filtro[]).map((f) => (
            <button
              key={f}
              onClick={() => setFiltro(f)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                filtro === f
                  ? "bg-brand-600 text-white"
                  : "bg-white text-neutral-600 border border-neutral-200"
              }`}
            >
              {f === "todas" ? "Todas" : f === "concluída" ? "Concluídas" : "Pendentes"}
            </button>
          ))}
        </div>
        <Input label="De" type="date" value={ini} onChange={(e) => setIni(e.target.value)} />
        <Input label="Até" type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
        <button
          onClick={() => { setIni(""); setFim(""); setFiltro("todas"); }}
          className="rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-neutral-500 border border-neutral-200 hover:bg-neutral-50"
        >
          Limpar
        </button>
      </div>

      <Card>
        <CardHeader titulo="Rotas" subtitulo={`${lista.length} rota(s)`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-y border-neutral-100 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-400">
                <th className="px-5 py-3 font-semibold">Data</th>
                <th className="px-5 py-3 font-semibold">Cliente</th>
                <th className="px-5 py-3 font-semibold">Origem</th>
                <th className="px-5 py-3 font-semibold">Destino</th>
                <th className="px-5 py-3 font-semibold">Pagamento</th>
                <th className="px-5 py-3 font-semibold">Valor</th>
                <th className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {lista.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-neutral-400">
                    Nenhuma rota encontrada.
                  </td>
                </tr>
              ) : (
                lista.map((r) => (
                  <tr key={r.id} className="border-b border-neutral-100 last:border-0">
                    <td className="px-5 py-3.5 text-sm text-neutral-500">{r.data}</td>
                    <td className="px-5 py-3.5 font-medium text-neutral-900">{r.cliente}</td>
                    <td className="px-5 py-3.5 text-sm text-neutral-500">{r.origem}</td>
                    <td className="px-5 py-3.5 text-sm text-neutral-500">{r.destino}</td>
                    <td className="px-5 py-3.5 text-sm text-neutral-600">{r.pagamento || "—"}</td>
                    <td className="px-5 py-3.5 font-semibold text-neutral-900">
                      {formatarBRL(r.valor)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        tom={
                          r.status === "concluída"
                            ? "success"
                            : r.status === "em rota"
                            ? "accent"
                            : "warning"
                        }
                      >
                        {r.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  );
}
