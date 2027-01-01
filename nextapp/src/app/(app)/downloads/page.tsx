"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { type Cliente, type Motorista, type Despesa } from "@/lib/data";
import { Download, FileText, ImageIcon, FolderDown } from "lucide-react";

type Item = {
  id: string;
  nome: string;
  url: string;
  tipo: "documento" | "foto";
  origem: string;
};

export default function DownloadsPage() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [motoristas, setMotoristas] = useState<Motorista[]>([]);
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const respostas = await Promise.all([
          fetch("/api/clientes", { cache: "no-store" }),
          fetch("/api/motoristas", { cache: "no-store" }),
          fetch("/api/despesas", { cache: "no-store" }),
        ]);
        if (respostas.some((resposta) => !resposta.ok)) {
          throw new Error("Uma ou mais consultas de arquivos falharam.");
        }
        const [c, m, d] = await Promise.all(respostas.map((resposta) => resposta.json()));
        setClientes(c.clientes || []);
        setMotoristas(m.motoristas || []);
        setDespesas(d.despesas || []);
      } catch {
        setErro("Não foi possível carregar os arquivos. Verifique sua sessão e conexão.");
      } finally {
        setCarregando(false);
      }
    })();
  }, []);

  const itens = useMemo<Item[]>(() => {
    const lista: Item[] = [];
    for (const c of clientes) {
      for (const doc of c.documentos)
        lista.push({ id: `c-${c.id}-${doc.nome}`, nome: doc.nome, url: doc.url, tipo: "documento", origem: c.nome });
      for (const f of c.fotos)
        lista.push({ id: `c-${c.id}-${f.nome}`, nome: f.nome, url: f.url, tipo: "foto", origem: c.nome });
    }
    for (const m of motoristas) {
      for (const doc of m.documentos)
        lista.push({ id: `m-${m.id}-${doc.nome}`, nome: doc.nome, url: doc.url, tipo: "documento", origem: m.nome });
      for (const f of m.fotos)
        lista.push({ id: `m-${m.id}-${f.nome}`, nome: f.nome, url: f.url, tipo: "foto", origem: m.nome });
    }
    for (const d of despesas) {
      for (const doc of d.documentos)
        lista.push({ id: `d-${d.id}-${doc.nome}`, nome: doc.nome, url: doc.url, tipo: "documento", origem: d.descricao });
    }
    return lista.filter((i) => i.url);
  }, [clientes, motoristas, despesas]);

  const filtrados = useMemo(() => {
    const b = busca.trim().toLowerCase();
    if (!b) return itens;
    return itens.filter(
      (i) => i.nome.toLowerCase().includes(b) || i.origem.toLowerCase().includes(b),
    );
  }, [itens, busca]);

  return (
    <AppShell titulo="Central de Downloads" subtitulo="Documentos e comprovantes">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">
            Central de Downloads
          </h2>
          <p className="mt-1 text-sm text-neutral-500">
            {itens.length} arquivo(s) disponível(is)
          </p>
        </div>
      </div>

      <div className="mb-6">
        <Input
          placeholder="Buscar por nome ou origem…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      <Card>
        <CardHeader titulo="Arquivos" subtitulo={`${filtrados.length} item(s)`} />
        {erro ? <p role="alert" className="px-5 py-3 text-sm text-danger">{erro}</p> : null}\n        {carregando ? (\n          <p className="px-5 py-10 text-center text-sm text-neutral-400">Carregando arquivos…</p>\n        ) : filtrados.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <FolderDown size={32} className="mx-auto text-neutral-300" />
            <p className="mt-2 text-sm text-neutral-400">
              Nenhum arquivo para download.
            </p>
            <p className="text-xs text-neutral-400">
              Documentos e fotos ficam disponíveis após o upload.
            </p>
          </div>
        ) : (
          <ul className="px-5 pb-5">
            {filtrados.map((i) => (
              <li
                key={i.id}
                className="flex items-center gap-4 border-b border-neutral-100 py-4 last:border-0"
              >
                <div
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${
                    i.tipo === "foto"
                      ? "bg-accent-50 text-accent-600"
                      : "bg-brand-50 text-brand-600"
                  }`}
                >
                  {i.tipo === "foto" ? <ImageIcon size={20} /> : <FileText size={20} />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-neutral-900">{i.nome}</p>
                  <p className="truncate text-xs text-neutral-400">{i.origem}</p>
                </div>
                <Badge tom={i.tipo === "foto" ? "accent" : "brand"}>
                  {i.tipo === "foto" ? "Foto" : "Documento"}
                </Badge>
                <a
                  href={i.url.includes("/storage/v1/object/") ? `/api/downloads?url=${encodeURIComponent(i.url)}` : i.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  <Download size={15} />
                  Baixar
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AppShell>
  );
}
