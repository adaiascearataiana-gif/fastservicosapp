"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Botao } from "@/components/ui/Botao";
import type { Destino } from "@/lib/data";
import { MapPin, Plus, Pencil, Trash2 } from "lucide-react";

const vazio = { nome: "", endereco: "", bairro: "", telefone: "", local: "" };

export default function DestinosPage() {
  const [destinos, setDestinos] = useState<Destino[]>([]);
  const [form, setForm] = useState(vazio);
  const [editando, setEditando] = useState<number | null>(null);
  const [aberto, setAberto] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  async function carregar() {
    const response = await fetch("/api/destinos", { cache: "no-store" });
    if (!response.ok) throw new Error("Não foi possível carregar os destinos.");
    const data = await response.json();
    setDestinos(Array.isArray(data.destinos) ? data.destinos : []);
  }

  useEffect(() => {
    let ativo = true;
    fetch("/api/destinos", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Não foi possível carregar os destinos.");
        return response.json();
      })
      .then((data) => { if (ativo) setDestinos(Array.isArray(data.destinos) ? data.destinos : []); })
      .catch((e: unknown) => { if (ativo) setErro(e instanceof Error ? e.message : "Falha ao carregar."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  function novo() { setEditando(null); setForm(vazio); setErro(""); setAberto(true); }
  function editar(item: Destino) {
    setEditando(item.id);
    setForm({ nome: item.nome === "—" ? item.destino : item.nome, endereco: item.endereco, bairro: item.bairro, telefone: item.telefone, local: item.local });
    setErro("");
    setAberto(true);
  }

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSalvando(true);
    setErro("");
    try {
      const response = await fetch("/api/destinos", {
        method: editando === null ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, id: editando ?? undefined }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.erro || "Não foi possível salvar.");
      await carregar();
      setAberto(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao salvar.");
    } finally {
      setSalvando(false);
    }
  }

  async function excluir(item: Destino) {
    if (!window.confirm(`Confirma excluir o destino "${item.nome}"? O histórico de rotas será preservado.`)) return;
    setErro("");
    try {
      const response = await fetch(`/api/destinos?id=${item.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.erro || "Não foi possível excluir.");
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao excluir.");
    }
  }

  return (
    <AppShell titulo="Destinos" subtitulo="Locais frequentes de coleta e entrega">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div><h2 className="font-display text-2xl font-extrabold text-neutral-900">Destinos cadastrados</h2><p className="text-sm text-neutral-500">{destinos.length} local(is)</p></div>
        <Botao type="button" onClick={novo}><Plus size={17} /> Novo destino</Botao>
      </div>
      {erro ? <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p> : null}
      <Card>
        <CardHeader titulo="Locais" subtitulo="A exclusão é bloqueada quando o destino consta no histórico de rotas." />
        {carregando ? <p className="p-6 text-sm text-neutral-500">Carregando…</p> : destinos.length === 0 ? <p className="p-8 text-center text-sm text-neutral-500">Nenhum destino cadastrado.</p> : (
          <div className="divide-y divide-neutral-100">
            {destinos.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center gap-3 p-4">
                <MapPin size={18} className="text-brand-600" />
                <div className="min-w-0 flex-1"><p className="font-semibold text-neutral-900">{item.nome === "—" ? item.destino : item.nome}</p><p className="text-sm text-neutral-500">{[item.endereco, item.bairro, item.local].filter(Boolean).join(" · ") || "Sem endereço complementar"}</p></div>
                <Botao type="button" variante="ghost" tamanho="sm" onClick={() => editar(item)}><Pencil size={15} /> Editar</Botao>
                <Botao type="button" variante="ghost" tamanho="sm" onClick={() => excluir(item)}><Trash2 size={15} /> Excluir</Botao>
              </div>
            ))}
          </div>
        )}
      </Card>
      {aberto ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="destino-title">
          <form onSubmit={salvar} className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <h3 id="destino-title" className="mb-4 text-xl font-bold">{editando === null ? "Novo destino" : "Editar destino"}</h3>
            {erro ? <p role="alert" className="mb-3 text-sm text-red-700">{erro}</p> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm sm:col-span-2">Nome do destino<input required maxLength={160} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} className="mt-1 w-full rounded-lg border p-2.5" /></label>
              <label className="text-sm sm:col-span-2">Endereço<input value={form.endereco} onChange={(e) => setForm({ ...form, endereco: e.target.value })} className="mt-1 w-full rounded-lg border p-2.5" /></label>
              <label className="text-sm">Bairro<input value={form.bairro} onChange={(e) => setForm({ ...form, bairro: e.target.value })} className="mt-1 w-full rounded-lg border p-2.5" /></label>
              <label className="text-sm">Telefone<input value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} className="mt-1 w-full rounded-lg border p-2.5" /></label>
              <label className="text-sm sm:col-span-2">Referência/local<input value={form.local} onChange={(e) => setForm({ ...form, local: e.target.value })} className="mt-1 w-full rounded-lg border p-2.5" /></label>
            </div>
            <div className="mt-5 flex justify-end gap-2"><Botao type="button" variante="secondary" onClick={() => setAberto(false)}>Cancelar</Botao><Botao type="submit" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</Botao></div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
