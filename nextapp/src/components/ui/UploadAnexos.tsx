"use client";

import { useState } from "react";
import { Botao } from "@/components/ui/Botao";
import { FileUp, X, ExternalLink } from "lucide-react";

export type Anexo = { nome: string; url: string; data: string };

export function UploadAnexos({
  items,
  onChange,
  tipo,
  titulo = "Anexos",
}: {
  items: Anexo[];
  onChange: (items: Anexo[]) => void;
  tipo: string;
  titulo?: string;
}) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  async function enviar(file?: File) {
    if (!file) return;
    setEnviando(true);
    setErro("");
    try {
      const form = new FormData();
      form.set("arquivo", file);
      form.set("tipo", tipo);
      const response = await fetch("/api/upload", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.erro || "Upload não concluído.");
      onChange([...items, { nome: file.name, url: data.url, data: new Date().toISOString() }]);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha no envio do anexo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="space-y-2 sm:col-span-2">
      <p className="text-sm font-medium text-neutral-700">{titulo}</p>
      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-neutral-300 p-3 text-sm text-neutral-600 hover:bg-neutral-50">
        <FileUp size={17} />
        {enviando ? "Enviando arquivo…" : "Selecionar PDF ou imagem (máx. 10 MB)"}
        <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={enviando} className="sr-only" onChange={(e) => { void enviar(e.target.files?.[0]); e.currentTarget.value = ""; }} />
      </label>
      {erro ? <p role="alert" className="text-xs text-red-700">{erro}</p> : null}
      {items.map((item, index) => (
        <div key={item.url} className="flex items-center gap-2 rounded-md bg-neutral-50 px-3 py-2 text-xs">
          <span className="min-w-0 flex-1 truncate">{item.nome}</span>
          <a href={item.url.includes("/storage/v1/object/") ? `/api/downloads?url=${encodeURIComponent(item.url)}` : item.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${item.nome}`}><ExternalLink size={14} /></a>
          <button type="button" onClick={() => onChange(items.filter((_, i) => i !== index))} aria-label={`Remover ${item.nome} da lista`} className="text-red-600"><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}
