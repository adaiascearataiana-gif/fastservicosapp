"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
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
  const [modal, setModal] = useState(false);
  const [editando, setEditando] = useState<number | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [form, setForm] = useState({
    cliente: "", origem: "", destino: "", data: new Date().toISOString().slice(0, 10),
    pagamento: "Pendente", statusexecucao: "PENDENTE", valor: "0",
  });

  async function recarregar() {
    const resp = await fetch("/api/rotas", { cache: "no-store" });
    if (!resp.ok) throw new Error("Não foi possível carregar as rotas.");
    const json = await resp.json();
    setRotas(json.rotas || []);
    setDemo(!!json.demo);
  }

  function novaRota() {
    setEditando(null);
    setErro("");
    setForm({
      cliente: "", origem: "", destino: "", data: new Date().toISOString().slice(0, 10),
      pagamento: "Pendente", statusexecucao: "PENDENTE", valor: "0",
    });
    setModal(true);
  }

  function editarRota(rota: Rota) {
    setEditando(rota.id);
    setErro("");
    setForm({
      cliente: rota.cliente, origem: rota.origem, destino: rota.destino, data: rota.data,
      pagamento: rota.statusBruto || "Pendente",
      statusexecucao: rota.statusExecucaoBruto || rota.status.toUpperCase(),
      valor: String(rota.valor),
    });
    setModal(true);
  }

  async function salvarRota(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSalvando(true);
    setErro("");
    try {
      const response = await fetch("/api/rotas", {
        method: editando === null ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, id: editando ?? undefined, valor: Number(form.valor) }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.erro || "Não foi possível salvar a rota.");
      await recarregar();
      setModal(false);
    } catch (error) {
      setErro(error instanceof Error ? error.message : String(error));
    } finally {
      setSalvando(false);
    }
  }

  useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        const resp = await fetch("/api/rotas", { cache: "no-store" });
        if (!resp.ok) throw new Error("Não foi possível carregar as rotas.");
        const json = await resp.json();
        if (!cancelado) {
          setRotas(json.rotas || []);
          setDemo(!!json.demo);
        }
      } catch {
        if (!cancelado) setErro("Não foi possível carregar as rotas. Verifique sua sessão e conexão.");
      } finally {
        if (!cancelado) setCarregando(false);
      }
    })();
    return () => { cancelado = true; };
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
          <Botao type="button" onClick={novaRota}>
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
                <Botao type="button" variante="secondary" tamanho="sm" onClick={() => editarRota(r)}>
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

      {modal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="rota-modal-title">
          <form onSubmit={salvarRota} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h3 id="rota-modal-title" className="text-xl font-bold text-neutral-900">{editando === null ? "Nova rota" : "Editar rota"}</h3>
              <button type="button" onClick={() => setModal(false)} className="rounded-lg px-3 py-2 text-neutral-500 hover:bg-neutral-100">Fechar</button>
            </div>
            {erro ? <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p> : null}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-neutral-700">Cliente
                <input required value={form.cliente} onChange={(e) => setForm({ ...form, cliente: e.target.value })} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2.5" />
              </label>
              <label className="text-sm font-medium text-neutral-700">Data
                <input required type="date" value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2.5" />
              </label>
              <label className="text-sm font-medium text-neutral-700">Origem
                <input value={form.origem} onChange={(e) => setForm({ ...form, origem: e.target.value })} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2.5" />
              </label>
              <label className="text-sm font-medium text-neutral-700">Destino
                <input value={form.destino} onChange={(e) => setForm({ ...form, destino: e.target.value })} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2.5" />
              </label>
              <label className="text-sm font-medium text-neutral-700">Pagamento
                <select value={form.pagamento} onChange={(e) => setForm({ ...form, pagamento: e.target.value })} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2.5">
                  <option value="Pendente">Pendente</option><option value="Recebido">Recebido</option>
                </select>
              </label>
              <label className="text-sm font-medium text-neutral-700">Execução
                <select value={form.statusexecucao} onChange={(e) => setForm({ ...form, statusexecucao: e.target.value })} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2.5">
                  <option value="PENDENTE">Pendente</option><option value="EM ROTA">Em rota</option><option value="CONCLUÍDA">Concluída</option>
                </select>
              </label>
              <label className="text-sm font-medium text-neutral-700 sm:col-span-2">Valor (R$)
                <input required type="number" min="0" step="0.01" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2.5" />
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Botao type="button" variante="secondary" onClick={() => setModal(false)}>Cancelar</Botao>
              <Botao type="submit" disabled={salvando}>{salvando ? "Salvando..." : "Salvar rota"}</Botao>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
