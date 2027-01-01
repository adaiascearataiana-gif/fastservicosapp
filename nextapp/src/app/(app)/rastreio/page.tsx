"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Mapa } from "@/components/mapa/Mapa";
import { formatarBRL, type Rastreamento } from "@/lib/data";
import { MapPin, Navigation, Gauge, Clock, Info, RefreshCw } from "lucide-react";

export default function RastreioPage() {
  const [pontos, setPontos] = useState<Rastreamento[]>([]);
  const [demo, setDemo] = useState(false);
  const [carregando, setCarregando] = useState(true);

  async function carregar() {
    setCarregando(true);
    try {
      const resp = await fetch("/api/rastreamento", { cache: "no-store" });
      if (!resp.ok) throw new Error();
      const json = await resp.json();
      setPontos(json.pontos || []);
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
        const resp = await fetch("/api/rastreamento", { cache: "no-store" });
        if (!resp.ok) throw new Error("Falha ao carregar rastreamento.");
        const json = (await resp.json()) as { pontos?: Rastreamento[]; demo?: boolean };
        if (!ativo) return;
        setPontos(Array.isArray(json.pontos) ? json.pontos : []);
        setDemo(Boolean(json.demo));
      } catch {
        if (ativo) setDemo(true);
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void carregarInicial();
    const id = setInterval(() => { void carregar(); }, 30000);
    return () => {
      ativo = false;
      clearInterval(id);
    };
  }, []);

  return (
    <AppShell titulo="Rastreamento" subtitulo="Localização dos motoristas em tempo real">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Rastreamento</h2>
          <p className="mt-1 text-sm text-neutral-500">
            {pontos.length} ponto(s) ativo(s) · atualiza a cada 30s
          </p>
        </div>
        <div className="flex items-center gap-3">
          {demo ? (
            <Badge tom="warning">
              <Info size={12} />
              Dados de demonstração
            </Badge>
          ) : null}
          <button onClick={carregar} className="inline-flex items-center gap-2">
            <RefreshCw size={16} />
            Atualizar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            titulo="Mapa"
            subtitulo={carregando ? "Carregando…" : `${pontos.length} ponto(s)`}
          />
          <div className="px-5 pb-5">
            {carregando && pontos.length === 0 ? (
              <div className="flex h-[420px] items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50 text-sm text-neutral-500">
                Carregando mapa…
              </div>
            ) : (
              <Mapa pontos={pontos} />
            )}
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader titulo="Motoristas rastreados" />
          <ul className="flex flex-col gap-3 px-5 pb-5">
            {pontos.length === 0 ? (
              <li className="py-6 text-center text-sm text-neutral-400">
                Nenhum ponto de rastreamento.
              </li>
            ) : null}
            {pontos.map((p, i) => (
              <li key={`${p.motoristaId}-${i}`} className="rounded-lg border border-neutral-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent-50 text-accent-600">
                      <Navigation size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-neutral-900">
                        {p.motoristaNome}
                      </p>
                      <p className="truncate text-xs text-neutral-400">
                        {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                      </p>
                    </div>
                  </div>
                  <Badge tom="accent">
                    <MapPin size={11} />
                    Online
                  </Badge>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-md bg-neutral-50 p-2 text-center">
                    <p className="flex items-center justify-center gap-1 text-xs text-neutral-400">
                      <Gauge size={11} />
                      Velocidade
                    </p>
                    <p className="mt-0.5 font-semibold text-neutral-900">
                      {p.velocidade || 0} km/h
                    </p>
                  </div>
                  <div className="rounded-md bg-neutral-50 p-2 text-center">
                    <p className="flex items-center justify-center gap-1 text-xs text-neutral-400">
                      <Clock size={11} />
                      Prec.
                    </p>
                    <p className="mt-0.5 font-semibold text-neutral-900">
                      {p.precisao ? `${Math.round(p.precisao)}m` : "—"}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </AppShell>
  );
}
