"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Botao } from "@/components/ui/Botao";
import { Input } from "@/components/ui/Input";
import { type Motorista } from "@/lib/data";
import {
  Plus,
  Motorbike,
  Phone,
  Mail,
  Info,
  X,
  Save,
  Car,
  Navigation,
} from "lucide-react";
import { UploadAnexos, type Anexo } from "@/components/ui/UploadAnexos";
import { removerAnexosRemovidos } from "@/lib/attachment-cleanup";

export default function MotoristasPage() {
  const [motoristas, setMotoristas] = useState<Motorista[]>([]);
  const [demo, setDemo] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<Motorista | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      const resp = await fetch("/api/motoristas", { cache: "no-store" });
      if (!resp.ok) throw new Error();
      const json = await resp.json();
      setMotoristas(json.motoristas || []);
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
        const resp = await fetch("/api/motoristas", { cache: "no-store" });
        if (!resp.ok) throw new Error("Falha ao carregar motoristas.");
        const json = (await resp.json()) as { motoristas?: Motorista[]; demo?: boolean };
        if (!ativo) return;
        setMotoristas(Array.isArray(json.motoristas) ? json.motoristas : []);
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

  const filtrados = useMemo(() => {
    const b = busca.trim().toLowerCase();
    if (!b) return motoristas;
    return motoristas.filter(
      (m) =>
        m.nome.toLowerCase().includes(b) ||
        m.placa.toLowerCase().includes(b) ||
        m.telefone.toLowerCase().includes(b),
    );
  }, [motoristas, busca]);

  return (
    <AppShell titulo="Motoristas" subtitulo="Equipe, rastreio e documentos">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Motoristas</h2>
          <p className="mt-1 text-sm text-neutral-500">
            {motoristas.length} motorista(s) na equipe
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
            Novo motorista
          </Botao>
        </div>
      </div>

      <div className="mb-6">
        <Input
          placeholder="Buscar por nome, placa ou telefone…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      <Card>
        <CardHeader titulo="Equipe" subtitulo={`${filtrados.length} motorista(s)`} />
        <ul className="px-5 pb-5">
          {carregando ? (
            <li className="py-10 text-center text-sm text-neutral-400">Carregando…</li>
          ) : (
            filtrados.map((m) => (
              <li key={m.id} className="flex items-center gap-4 border-b border-neutral-100 py-4 last:border-0">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-accent-50 text-lg font-bold text-accent-600">
                  {m.nome.charAt(0) || "?"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-neutral-900">{m.nome}</p>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-400">
                    {m.telefone || m.whatsapp ? (
                      <span className="flex items-center gap-1">
                        <Phone size={11} />
                        {m.whatsapp || m.telefone}
                      </span>
                    ) : null}
                    {m.email ? (
                      <span className="flex items-center gap-1">
                        <Mail size={11} />
                        {m.email}
                      </span>
                    ) : null}
                    {m.placa ? (
                      <span className="flex items-center gap-1">
                        <Car size={11} />
                        {m.placa}
                      </span>
                    ) : null}
                    {m.modelo ? (
                      <span className="flex items-center gap-1">
                        <Motorbike size={11} />
                        {m.modelo}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="hidden items-center gap-2 sm:flex">
                  {m.ativo ? (
                    <Badge tom="success">Ativo</Badge>
                  ) : (
                    <Badge tom="neutral">Inativo</Badge>
                  )}
                  <Badge tom="accent">
                    <Navigation size={11} />
                    Rastreio
                  </Badge>
                </div>
                <Botao
                  variante="secondary"
                  tamanho="sm"
                  onClick={() => { setEditando(m); setAberto(true); }}
                >
                  <Save size={14} />
                  Editar
                </Botao>
              </li>
            ))
          )}
          {!carregando && filtrados.length === 0 ? (
            <li className="py-10 text-center text-sm text-neutral-400">Nenhum motorista.</li>
          ) : null}
        </ul>
      </Card>

      {aberto ? (
        <ModalMotorista
          motorista={editando}
          onClose={() => setAberto(false)}
          onSave={async (dados) => {
            const metodo = editando?.id ? "PATCH" : "POST";
            try {
              const resposta = await fetch("/api/motoristas", {
                method: metodo,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(dados),
              });
              const resultado = await resposta.json().catch(() => ({}));
              if (!resposta.ok) {
                throw new Error(resultado.erro || "O servidor não confirmou a gravação.");
              }
              const falhas = await removerAnexosRemovidos([...(editando?.documentos ?? []), ...(editando?.fotos ?? [])], [...(dados.documentos ?? []), ...(dados.fotos ?? [])]);
              if (falhas.length) window.alert(`Registro salvo. Não foi possível excluir ${falhas.length} anexo(s) do Storage; revise-os posteriormente.`);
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

function ModalMotorista({
  motorista,
  onClose,
  onSave,
}: {
  motorista: Motorista | null;
  onClose: () => void;
  onSave: (dados: Omit<Motorista, "dadosCadastro">) => void;
}) {
  const [form, setForm] = useState({
    id: motorista?.id ?? 0,
    nome: motorista?.nome ?? "",
    apelido: motorista?.apelido ?? "",
    documento: motorista?.documento ?? "",
    email: motorista?.email ?? "",
    telefone: motorista?.telefone ?? "",
    whatsapp: motorista?.whatsapp ?? "",
    endereco: motorista?.endereco ?? "",
    placa: motorista?.placa ?? "",
    modelo: motorista?.modelo ?? "",
    ativo: motorista?.ativo ?? true,
    obs: motorista?.obs ?? "",
  });

  const [documentos, setDocumentos] = useState<Anexo[]>(motorista?.documentos ?? []);
  const [fotos, setFotos] = useState<Anexo[]>(motorista?.fotos ?? []);

  function alterar(campo: string, valor: string | boolean) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-lg">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <h3 className="text-base font-semibold text-neutral-900">
            {motorista ? "Editar motorista" : "Novo motorista"}
          </h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
            <X size={20} />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 px-5 py-5 sm:grid-cols-2">
          <Input label="Nome *" value={form.nome} onChange={(e) => alterar("nome", e.target.value)} />
          <Input label="Apelido" value={form.apelido} onChange={(e) => alterar("apelido", e.target.value)} />
          <Input label="Documento (CPF/CNPJ)" value={form.documento} onChange={(e) => alterar("documento", e.target.value)} />
          <Input label="E-mail" type="email" value={form.email} onChange={(e) => alterar("email", e.target.value)} />
          <Input label="Telefone" value={form.telefone} onChange={(e) => alterar("telefone", e.target.value)} />
          <Input label="WhatsApp" value={form.whatsapp} onChange={(e) => alterar("whatsapp", e.target.value)} />
          <Input label="Placa" value={form.placa} onChange={(e) => alterar("placa", e.target.value)} />
          <Input label="Modelo / Veículo" value={form.modelo} onChange={(e) => alterar("modelo", e.target.value)} />
          <div className="sm:col-span-2">
            <Input label="Endereço" value={form.endereco} onChange={(e) => alterar("endereco", e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={form.ativo}
              onChange={(e) => alterar("ativo", e.target.checked)}
              className="h-4 w-4 rounded border-neutral-300"
            />
            Ativo (em operação)
          </label>
          <UploadAnexos items={documentos} onChange={setDocumentos} tipo="motorista-doc" titulo="Documentos do motorista" />
          <UploadAnexos items={fotos} onChange={setFotos} tipo="motorista-foto" titulo="Fotos do motorista" />
          <div className="sm:col-span-2">
            <Input label="Observações" value={form.obs} onChange={(e) => alterar("obs", e.target.value)} />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-neutral-100 px-5 py-4">
          <Botao variante="secondary" onClick={onClose}>
            Cancelar
          </Botao>
          <Botao onClick={() => onSave({ ...form, documentos, fotos })} disabled={!form.nome.trim()}>
            <Save size={16} />
            Salvar
          </Botao>
        </div>
      </Card>
    </div>
  );
}
