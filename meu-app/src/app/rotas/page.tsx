"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Botao } from "@/components/ui/Botao";
import { formatarBRL, type Rota, type StatusRota } from "@/lib/data";
import { Truck, Clock, CheckCircle2, CircleDot, Plus, ArrowRight, MapPin, Info } from "lucide-react";

type Filtro = "todas" | StatusRota;

const filtros: { chave: Filtro; label: string }[] = [
  { chave: "todas", label: "Todas" },
  { chave: "em rota", label: "Em rota" },
  { chave: "pendente", label: "Pendentes" },
  { chave: "concluída", label: "Concluídas" },
];

const statusTom: Record<StatusRota, "accent" | "warning" | "success"> = {
  "em rota": "accent",
  pendente: "warning",
  concluída: "success",
};

export default function RotasPage() {
  const [rotas, setRotas] = useState<Rota[]>([]);
  const [demo, setDemo] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState<Filtro>("todas");

  useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        const resp = await fetch("/api/rotas", { cache: "no-store" });
        if (!resp.ok) throw new Error();
        const json = await resp.json();
        if (!cancelado) {
          setRotas(json.rotas || []);
          setDemo(!!json.demo);
        }
      } catch {
        if (!cancelado) setDemo(true);
      } finally {
        if (!cancelado) setCarregando(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, []);

  const lista = useMemo(
    () => (filtro === "todas" ? rotas : rotas.filter((r) => r.status === filtro)),
    [rotas, filtro]
  );

  return (
    <AppShell titulo="Rotas do Dia" subtitulo="Gerencie suas coletas e entregas">
      {/* Cabeçalho */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Rotas do Dia</h2>
          <p className="mt-1 text-sm text-neutral-500">{lista.length} rota(s) nesta visualização</p>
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
            Nova rota
          </Botao>
        </div>
      </div>

      {/* Filtros */}
      <div className="mb-6 flex flex-wrap gap-2">
        {filtros.map((f) => {
          const ativo = filtro === f.chave;
          return (
            <button
              key={f.chave}
              onClick={() => setFiltro(f.chave)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                ativo
                  ? "bg-brand-600 text-white shadow-soft"
                  : "bg-white text-neutral-600 border border-neutral-200 hover:bg-neutral-50"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Lista de rotas */}
      {carregando ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="h-52 animate-pulse bg-neutral-50" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {lista.map((r) => (
            <Card key={r.id} className="p-5 transition-shadow hover:shadow-card">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <Truck size={22} strokeWidth={2.2} />
                  </div>
                  <div>
                    <p className="font-semibold text-neutral-900">{r.cliente}</p>
                    <p className="text-xs text-neutral-400">{r.data}</p>
                  </div>
                </div>
                <Badge tom={statusTom[r.status]}>
                  {r.status === "em rota" ? (
                    <CircleDot size={12} />
                  ) : r.status === "concluída" ? (
                    <CheckCircle2 size={12} />
                  ) : (
                    <Clock size={12} />
                  )}
                  {r.status}
                </Badge>
              </div>

              {/* Origem → destino */}
              <div className="mt-4 flex items-center gap-3 rounded-lg bg-neutral-50 p-3">
                <MapPin size={16} className="shrink-0 text-neutral-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-neutral-700">{r.origem}</p>
                  <p className="truncate text-sm font-medium text-neutral-700">{r.destino}</p>
                </div>
                <ArrowRight size={16} className="shrink-0 text-neutral-300" />
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-4">
                <span className="font-display text-lg font-bold text-neutral-900">{formatarBRL(r.valor)}</span>
                <Botao variante="secondary" tamanho="sm">
                  Editar
                </Botao>
              </div>
            </Card>
          ))}

          {lista.length === 0 ? (
            <Card className="col-span-full p-10 text-center">
              <p className="text-sm text-neutral-400">Nenhuma rota neste filtro.</p>
            </Card>
          ) : null}
        </div>
      )}
    </AppShell>
  );
}
