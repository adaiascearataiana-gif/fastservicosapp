"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Botao } from "@/components/ui/Botao";
import { Input } from "@/components/ui/Input";
import { type Cliente } from "@/lib/data";
import {
  Plus,
  Users,
  Phone,
  Mail,
  MapPin,
  Info,
  X,
  Save,
  Building2,
  FileText,
  ImageIcon,
} from "lucide-react";
import { UploadAnexos, type Anexo } from "@/components/ui/UploadAnexos";
import { removerAnexosRemovidos } from "@/lib/attachment-cleanup";

const listaCategorias = ["PF", "PJ"];

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [demo, setDemo] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<Cliente | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      const resp = await fetch("/api/clientes", { cache: "no-store" });
      if (!resp.ok) throw new Error();
      const json = await resp.json();
      setClientes(json.clientes || []);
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
        const resp = await fetch("/api/clientes", { cache: "no-store" });
        if (!resp.ok) throw new Error("Falha ao carregar clientes.");
        const json = (await resp.json()) as { clientes?: Cliente[]; demo?: boolean };
        if (!ativo) return;
        setClientes(Array.isArray(json.clientes) ? json.clientes : []);
        setDemo(Boolean(json.demo));
      } catch {
        if (ativo) { setDemo(false); window.alert("Não foi possível carregar os dados. Verifique sua sessão e conexão."); }
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    void carregarInicial();
    return () => {
      ativo = false;
    };
  }, []);

  const filtrados = useMemo(() => {
    const b = busca.trim().toLowerCase();
    if (!b) return clientes;
    return clientes.filter(
      (c) =>
        c.nome.toLowerCase().includes(b) ||
        c.documento.toLowerCase().includes(b) ||
        c.email.toLowerCase().includes(b),
    );
  }, [clientes, busca]);

  function novo() {
    setEditando(null);
    setAberto(true);
  }

  function editar(c: Cliente) {
    setEditando(c);
    setAberto(true);
  }

  return (
    <AppShell titulo="Clientes" subtitulo="Cadastro, documentos e histórico">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Clientes</h2>
          <p className="mt-1 text-sm text-neutral-500">
            {clientes.length} cliente(s) cadastrado(s)
          </p>
        </div>
        <div className="flex items-center gap-3">
          {demo ? (
            <Badge tom="warning">
              <Info size={12} />
              Dados de demonstração
            </Badge>
          ) : null}
          <Botao onClick={novo}>
            <Plus size={18} />
            Novo cliente
          </Botao>
        </div>
      </div>

      <div className="mb-6">
        <Input
          placeholder="Buscar por nome, documento ou e-mail…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {carregando ? (
          <Card className="col-span-full h-72 animate-pulse bg-neutral-50" />
        ) : (
          filtrados.map((c) => (
            <Card key={c.id} className="p-5 transition-shadow hover:shadow-card">
              <div className="flex items-start gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-lg font-bold text-brand-600">
                  {c.nome.charAt(0) || "?"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-neutral-900">{c.nome}</p>
                  {c.apelido ? (
                    <p className="truncate text-xs text-neutral-400">{c.apelido}</p>
                  ) : null}
                  <div className="mt-1 flex gap-2">
                    <Badge tom="brand">{c.tipoPessoa}</Badge>
                    {c.codigoCliente ? (
                      <Badge tom="neutral">
                        <Building2 size={11} />
                        {c.codigoCliente}
                      </Badge>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-1.5 border-t border-neutral-100 pt-4 text-sm">
                {c.documento ? (
                  <p className="flex items-center gap-2 text-neutral-600">
                    <FileText size={13} className="text-neutral-400" />
                    {c.documento}
                  </p>
                ) : null}
                {c.telefone || c.whatsapp ? (
                  <p className="flex items-center gap-2 text-neutral-600">
                    <Phone size={13} className="text-neutral-400" />
                    {c.whatsapp || c.telefone}
                  </p>
                ) : null}
                {c.email ? (
                  <p className="flex items-center gap-2 truncate text-neutral-600">
                    <Mail size={13} className="text-neutral-400" />
                    {c.email}
                  </p>
                ) : null}
                {c.endereco ? (
                  <p className="flex items-center gap-2 truncate text-neutral-600">
                    <MapPin size={13} className="text-neutral-400" />
                    {c.endereco}
                  </p>
                ) : null}
              </div>

              {c.documentos.length > 0 || c.fotos.length > 0 ? (
                <div className="mt-3 flex gap-2 border-t border-neutral-100 pt-3 text-xs">
                  {c.documentos.length > 0 ? (
                    <Badge tom="info">
                      <FileText size={11} />
                      {c.documentos.length} doc
                    </Badge>
                  ) : null}
                  {c.fotos.length > 0 ? (
                    <Badge tom="info">
                      <ImageIcon size={11} />
                      {c.fotos.length} foto
                    </Badge>
                  ) : null}
                </div>
              ) : null}

              {c.obs ? (
                <p className="mt-3 rounded-md bg-neutral-50 p-2 text-xs text-neutral-500">
                  {c.obs}
                </p>
              ) : null}

              <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-4">
                <Badge tom="brand">
                  <Users size={12} />
                  Cliente
                </Badge>
                <Botao variante="secondary" tamanho="sm" onClick={() => editar(c)}>
                  <Save size={14} />
                  Editar
                </Botao>
              </div>
            </Card>
          ))
        )}

        {!carregando && filtrados.length === 0 ? (
          <Card className="col-span-full p-10 text-center">
            <p className="text-sm text-neutral-400">Nenhum cliente encontrado.</p>
          </Card>
        ) : null}
      </div>

      {aberto ? (
        <ModalCliente
          cliente={editando}
          onClose={() => setAberto(false)}
          onSave={async (dados) => {
            const metodo = editando?.id ? "PATCH" : "POST";
            try {
              const resposta = await fetch("/api/clientes", {
                method: metodo,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...dados, id: editando?.id }),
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

function ModalCliente({
  cliente,
  onClose,
  onSave,
}: {
  cliente: Cliente | null;
  onClose: () => void;
  onSave: (dados: Omit<Cliente, "id" | "responsavel" | "dadosCadastro">) => void;
}) {
  const [form, setForm] = useState({
    nome: cliente?.nome ?? "",
    apelido: cliente?.apelido ?? "",
    documento: cliente?.documento ?? "",
    tipoPessoa: cliente?.tipoPessoa ?? "PF",
    email: cliente?.email ?? "",
    telefone: cliente?.telefone ?? "",
    whatsapp: cliente?.whatsapp ?? "",
    endereco: cliente?.endereco ?? "",
    pagamento: cliente?.pagamento ?? "",
    obs: cliente?.obs ?? "",
    codigoCliente: cliente?.codigoCliente ?? "",
  });

  const [documentos, setDocumentos] = useState<Anexo[]>(cliente?.documentos ?? []);
  const [fotos, setFotos] = useState<Anexo[]>(cliente?.fotos ?? []);

  function alterar(campo: string, valor: string) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="w-full max-w-lg">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <h3 className="text-base font-semibold text-neutral-900">
            {cliente ? "Editar cliente" : "Novo cliente"}
          </h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
            <X size={20} />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 px-5 py-5 sm:grid-cols-2">
          <Input label="Nome *" value={form.nome} onChange={(e) => alterar("nome", e.target.value)} />
          <Input label="Apelido" value={form.apelido} onChange={(e) => alterar("apelido", e.target.value)} />
          <Input label="Documento (CPF/CNPJ)" value={form.documento} onChange={(e) => alterar("documento", e.target.value)} />
          <div>
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">Tipo</span>
            <select
              value={form.tipoPessoa}
              onChange={(e) => alterar("tipoPessoa", e.target.value)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none focus:border-brand-500"
            >
              {listaCategorias.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <Input label="E-mail" type="email" value={form.email} onChange={(e) => alterar("email", e.target.value)} />
          <Input label="Telefone" value={form.telefone} onChange={(e) => alterar("telefone", e.target.value)} />
          <Input label="WhatsApp" value={form.whatsapp} onChange={(e) => alterar("whatsapp", e.target.value)} />
          <Input label="Código do cliente" value={form.codigoCliente} onChange={(e) => alterar("codigoCliente", e.target.value)} />
          <div className="sm:col-span-2">
            <Input label="Endereço" value={form.endereco} onChange={(e) => alterar("endereco", e.target.value)} />
          </div>
          <Input label="Forma de pagamento" value={form.pagamento} onChange={(e) => alterar("pagamento", e.target.value)} />
          <UploadAnexos items={documentos} onChange={setDocumentos} tipo="cliente-doc" titulo="Documentos do cliente" />
          <UploadAnexos items={fotos} onChange={setFotos} tipo="cliente-foto" titulo="Fotos do cliente" />
          <div className="sm:col-span-2">
            <Input label="Observações" value={form.obs} onChange={(e) => alterar("obs", e.target.value)} />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-neutral-100 px-5 py-4">
          <Botao variante="secondary" onClick={onClose}>
            Cancelar
          </Botao>
          <Botao
            onClick={() => onSave({ ...form, documentos, fotos })}
            disabled={!form.nome.trim()}
          >
            <Save size={16} />
            Salvar
          </Botao>
        </div>
      </Card>
    </div>
  );
}
