"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Botao } from "@/components/ui/Botao";
import { Input } from "@/components/ui/Input";
import { formatarBRL, type Despesa } from "@/lib/data";
import {
  Plus,
  Wallet,
  TrendingUp,
  Info,
  X,
  Save,
  Mic,
  MicOff,
} from "lucide-react";
import { UploadAnexos, type Anexo } from "@/components/ui/UploadAnexos";
import { removerAnexosRemovidos } from "@/lib/attachment-cleanup";

type EventoResultadoVoz = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};

type ReconhecimentoVoz = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: EventoResultadoVoz) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type ConstrutorReconhecimentoVoz = new () => ReconhecimentoVoz;
type JanelaComReconhecimento = Window & {
  SpeechRecognition?: ConstrutorReconhecimentoVoz;
  webkitSpeechRecognition?: ConstrutorReconhecimentoVoz;
};

const CATEGORIA_TOM: Record<string, "neutral" | "info" | "brand" | "accent"> = {
  Operacional: "neutral",
  Materiais: "info",
  Tecnologia: "brand",
  Financeiro: "accent",
};

export default function DespesasPage() {
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [demo, setDemo] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<Despesa | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      const resp = await fetch("/api/despesas", { cache: "no-store" });
      if (!resp.ok) throw new Error();
      const json = await resp.json();
      setDespesas(json.despesas || []);
      setDemo(!!json.demo);
    } catch {
      setDemo(false);
      window.alert("Não foi possível carregar os dados. Verifique sua sessão e conexão.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    let ativo = true;
    async function carregarInicial() {
      try {
        const resp = await fetch("/api/despesas", { cache: "no-store" });
        if (!resp.ok) throw new Error("Falha ao carregar despesas.");
        const json = (await resp.json()) as { despesas?: Despesa[]; demo?: boolean };
        if (!ativo) return;
        setDespesas(Array.isArray(json.despesas) ? json.despesas : []);
        setDemo(Boolean(json.demo));
      } catch {
        if (ativo) { setDemo(false); window.alert("Não foi possível carregar os dados. Verifique sua sessão e conexão."); }
      } finally {
        if (ativo) setCarregando(false);
      }
    }
    void carregarInicial();
    return () => { ativo = false; };
  }, []);

  const total = useMemo(() => despesas.reduce((s, d) => s + d.valor, 0), [despesas]);
  const porCategoria = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const d of despesas) acc[d.categoria] = (acc[d.categoria] || 0) + d.valor;
    return acc;
  }, [despesas]);

  return (
    <AppShell titulo="Despesas" subtitulo="Controle financeiro da operação">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Despesas</h2>
          <p className="mt-1 text-sm text-neutral-500">
            {despesas.length} lançamento(s) · {formatarBRL(total)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {demo ? (
            <Badge tom="warning">
              <Info size={12} />
              Dados de demonstração
            </Badge>
          ) : null}
          <Botao onClick={() => { setEditando(null); setAberto(true); }}>
            <Plus size={18} />
            Nova despesa
          </Botao>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-danger-soft text-danger">
            <Wallet size={22} strokeWidth={2.2} />
          </div>
          <p className="mt-4 font-display text-2xl font-extrabold text-neutral-900">
            {formatarBRL(total)}
          </p>
          <p className="mt-0.5 text-sm text-neutral-500">Total de despesas</p>
        </Card>
        {Object.entries(porCategoria)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 2)
          .map(([cat, val]) => (
            <Card key={cat} className="p-5">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-success-soft text-success">
                <TrendingUp size={22} strokeWidth={2.2} />
              </div>
              <p className="mt-4 font-display text-2xl font-extrabold text-neutral-900">
                {formatarBRL(val)}
              </p>
              <p className="mt-0.5 text-sm text-neutral-500">{cat}</p>
            </Card>
          ))}
      </div>

      <Card>
        <CardHeader titulo="Lançamentos" subtitulo={`${despesas.length} despesas registradas`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-y border-neutral-100 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-400">
                <th className="px-5 py-3 font-semibold">Data</th>
                <th className="px-5 py-3 font-semibold">Descrição</th>
                <th className="px-5 py-3 font-semibold">Local</th>
                <th className="px-5 py-3 font-semibold">Categoria</th>
                <th className="px-5 py-3 font-semibold">Forma</th>
                <th className="px-5 py-3 font-semibold">Valor</th>
                <th className="px-5 py-3 font-semibold"></th>
              </tr>
            </thead>
            <tbody>
              {carregando ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-neutral-400">
                    Carregando…
                  </td>
                </tr>
              ) : despesas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-neutral-400">
                    Nenhuma despesa registrada.
                  </td>
                </tr>
              ) : (
                despesas.map((d) => (
                  <tr key={d.id} className="border-b border-neutral-100 last:border-0">
                    <td className="px-5 py-3.5 text-sm text-neutral-500">{d.data}</td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-neutral-900">{d.descricao}</p>
                      {d.documentos.length > 0 ? (
                        <p className="text-xs text-neutral-400">
                          {d.documentos.length} documento(s)
                        </p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-neutral-500">{d.local || "—"}</td>
                    <td className="px-5 py-3.5">
                      <Badge tom={CATEGORIA_TOM[d.categoria] ?? "neutral"}>{d.categoria}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-neutral-600">{d.formaPgto || "—"}</td>
                    <td className="px-5 py-3.5 font-semibold text-neutral-900">
                      {formatarBRL(d.valor)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Botao
                        variante="ghost"
                        tamanho="sm"
                        onClick={() => { setEditando(d); setAberto(true); }}
                      >
                        <Save size={14} />
                      </Botao>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {aberto ? (
        <ModalDespesa
          despesa={editando}
          onClose={() => setAberto(false)}
          onSave={async (dados) => {
            const metodo = editando?.id ? "PATCH" : "POST";
            try {
              const resposta = await fetch("/api/despesas", {
                method: metodo,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(dados),
              });
              const resultado = await resposta.json().catch(() => ({}));
              if (!resposta.ok) {
                throw new Error(resultado.erro || "O servidor não confirmou a gravação.");
              }
              const falhas = await removerAnexosRemovidos(editando?.documentos ?? [], dados.documentos ?? []);
              if (falhas.length) window.alert(`Despesa salva. Não foi possível excluir ${falhas.length} anexo(s) do Storage; revise-os posteriormente.`);
              setAberto(false);
              await carregar();
            } catch (erro) {
              window.alert(erro instanceof Error ? erro.message : "Falha ao salvar. Tente novamente.");
            }
          }}
        />
      ) : null}
    </AppShell>
  );
}

function ModalDespesa({
  despesa,
  onClose,
  onSave,
}: {
  despesa: Despesa | null;
  onClose: () => void;
  onSave: (dados: Despesa) => void;
}) {
  const [form, setForm] = useState({
    id: despesa?.id ?? 0,
    descricao: despesa?.descricao ?? "",
    local: despesa?.local ?? "",
    categoria: despesa?.categoria ?? "Operacional",
    data: despesa?.data ?? new Date().toISOString().slice(0, 10),
    valor: despesa?.valor ?? 0,
    formaPgto: despesa?.formaPgto ?? "",
    nomeCartao: despesa?.nomeCartao ?? "",
  });
  const [documentos, setDocumentos] = useState<Anexo[]>(despesa?.documentos ?? []);
  const [vocal, setVocal] = useState(false);
  const [rec, setRec] = useState(false);
  const reconhecimentoRef = useRef<ReconhecimentoVoz | null>(null);

  function alterar(campo: string, valor: string | number) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  function toggleVocal() {
    const janela = window as JanelaComReconhecimento;
    const SR = janela.SpeechRecognition ?? janela.webkitSpeechRecognition;
    if (!SR) {
      alert("Seu navegador não suporta entrada por voz.");
      return;
    }
    if (rec) {
      reconhecimentoRef.current?.stop();
      setRec(false);
      return;
    }
    const re = new SR();
    re.lang = "pt-BR";
    re.continuous = false;
    re.interimResults = false;
    re.onresult = (e) => {
      const texto = e.results[0]?.[0]?.transcript ?? "";
      setForm((f) => ({ ...f, descricao: f.descricao ? `${f.descricao} ${texto}` : texto }));
    };
    re.onend = () => setRec(false);
    re.onerror = () => setRec(false);
    reconhecimentoRef.current = re;
    re.start();
    setRec(true);
    setVocal(true);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-lg">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <h3 className="text-base font-semibold text-neutral-900">
            {despesa ? "Editar despesa" : "Nova despesa"}
          </h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
            <X size={20} />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 px-5 py-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-neutral-700">
              Descrição *
            </label>
            <div className="flex gap-2">
              <input
                value={form.descricao}
                onChange={(e) => alterar("descricao", e.target.value)}
                placeholder="Ex.: Reparo na motocicleta"
                className="w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
              />
              <button
                onClick={toggleVocal}
                title="Entrada por voz"
                className={`grid h-[46px] w-[46px] shrink-0 place-items-center rounded-lg border transition-colors ${
                  rec
                    ? "border-danger bg-danger-soft text-danger animate-pulse"
                    : "border-neutral-300 text-neutral-500 hover:bg-neutral-50"
                }`}
              >
                {rec ? <MicOff size={18} /> : <Mic size={18} />}
              </button>
            </div>
            {vocal ? (
              <p className="mt-1 text-xs text-neutral-400">
                {rec ? "Ditando… clique no ícone para parar." : "Voz disponível."}
              </p>
            ) : null}
          </div>
          <Input label="Local" value={form.local} onChange={(e) => alterar("local", e.target.value)} />
          <div>
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">Categoria</span>
            <select
              value={form.categoria}
              onChange={(e) => alterar("categoria", e.target.value)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none focus:border-brand-500"
            >
              {["Operacional", "Materiais", "Tecnologia", "Financeiro", "Geral"].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Data"
            type="date"
            value={form.data}
            onChange={(e) => alterar("data", e.target.value)}
          />
          <Input
            label="Valor (R$)"
            type="number"
            step="0.01"
            value={form.valor}
            onChange={(e) => alterar("valor", Number(e.target.value) || 0)}
          />
          <Input
            label="Forma de pagamento"
            value={form.formaPgto}
            onChange={(e) => alterar("formaPgto", e.target.value)}
          />
          <Input
            label="Nome do cartão"
            value={form.nomeCartao}
            onChange={(e) => alterar("nomeCartao", e.target.value)}
          />
          <UploadAnexos items={documentos} onChange={setDocumentos} tipo="despesa-doc" titulo="Comprovantes da despesa" />
        </div>
        <div className="flex justify-end gap-2 border-t border-neutral-100 px-5 py-4">
          <Botao variante="secondary" onClick={onClose}>
            Cancelar
          </Botao>
          <Botao onClick={() => onSave({ ...form, documentos })} disabled={!form.descricao.trim()}>
            <Save size={16} />
            Salvar
          </Botao>
        </div>
      </Card>
    </div>
  );
}
