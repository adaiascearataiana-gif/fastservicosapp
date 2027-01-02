"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Botao } from "@/components/ui/Botao";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import {
  Save,
  Palette,
  Bell,
  Shield,
  Truck,
  Building2,
  Info,
  MapPin,
  Phone,
  Mail,
  User,
  Wallet,
  CheckCircle2,
} from "lucide-react";
import type { DadosEmpresa } from "@/lib/data";

const grupos = [
  { icone: Palette, titulo: "Aparência", subtitulo: "Cores e tema da interface" },
  { icone: Bell, titulo: "Notificações", subtitulo: "Alertas e lembretes" },
  { icone: Shield, titulo: "Segurança", subtitulo: "Senha, acessos e área protegida" },
];

const campos: {
  label: string;
  campo: keyof DadosEmpresa;
  icone?: typeof Building2;
  col?: 1 | 2;
}[] = [
  { label: "Razão Social", campo: "razaoSocial", icone: Building2, col: 2 },
  { label: "Nome Fantasia", campo: "nomeFantasia", icone: Building2 },
  { label: "CNPJ", campo: "cnpj" },
  { label: "Inscrição Estadual", campo: "inscricaoEstadual" },
  { label: "Inscrição Municipal", campo: "inscricaoMunicipal" },
  { label: "Capital Social", campo: "capitalSocial", icone: Wallet },
  { label: "Endereço", campo: "endereco", icone: MapPin, col: 2 },
  { label: "Número", campo: "numero" },
  { label: "Complemento", campo: "complemento" },
  { label: "Bairro", campo: "bairro" },
  { label: "Cidade", campo: "cidade" },
  { label: "UF", campo: "uf" },
  { label: "CEP", campo: "cep" },
  { label: "Telefone", campo: "telefone", icone: Phone },
  { label: "WhatsApp", campo: "whatsapp", icone: Phone },
  { label: "E-mail", campo: "email", icone: Mail },
  { label: "Responsável", campo: "responsavel", icone: User },
];

export default function ConfiguracoesPage() {
  const [dados, setDados] = useState<DadosEmpresa | null>(null);
  const [demo, setDemo] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [carregou, setCarregou] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const resp = await fetch("/api/empresa", { cache: "no-store" });
        if (!resp.ok) throw new Error();
        const json = await resp.json();
        setDados(json.dados ?? {
          razaoSocial: "", nomeFantasia: "", cnpj: "", inscricaoEstadual: "",
          inscricaoMunicipal: "", endereco: "", numero: "", complemento: "",
          bairro: "", cep: "", cidade: "", uf: "", telefone: "", whatsapp: "",
          email: "", responsavel: "", capitalSocial: "", logoUrl: "",
        });
        setDemo(!!json.demo);
      } catch {
        setDemo(true);
        setErro("Não foi possível carregar os dados da empresa. Salvar está bloqueado para evitar sobrescrever informações.");
      } finally {
        setCarregou(true);
      }
    })();
  }, []);

  function alterar(campo: keyof DadosEmpresa, valor: string) {
    setDados((d) => (d ? { ...d, [campo]: valor } : d));
  }

  async function salvar() {
    if (!dados || salvando || erro) return;
    setSalvando(true);
    setErro("");
    try {
      const response = await fetch("/api/empresa", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dados),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.erro || "Não foi possível salvar os dados da empresa.");
      setSalvo(true);
      window.setTimeout(() => setSalvo(false), 2500);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao salvar.");
    } finally {
      setSalvando(false);
    }
  }

  const empresa = dados ?? {
    razaoSocial: "",
    nomeFantasia: "",
    cnpj: "",
    inscricaoEstadual: "",
    inscricaoMunicipal: "",
    endereco: "",
    numero: "",
    complemento: "",
    bairro: "",
    cep: "",
    cidade: "",
    uf: "",
    telefone: "",
    whatsapp: "",
    email: "",
    responsavel: "",
    capitalSocial: "",
    logoUrl: "",
  };

  return (
    <AppShell titulo="Configurações" subtitulo="Dados da empresa e opções do app">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Configurações</h2>
          <p className="mt-1 text-sm text-neutral-500">Gerencie os dados da empresa e o app</p>
        </div>
        {demo ? (
          <Badge tom="warning">
            <Info size={12} />
            Dados de demonstração
          </Badge>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Dados da empresa */}
        <Card className="lg:col-span-2">
          <CardHeader
            titulo="Dados da empresa"
            subtitulo="Informações cadastrais e de contato"
            acao={
              salvo ? (
                <Badge tom="success">
                  <CheckCircle2 size={12} />
                  Salvo
                </Badge>
              ) : undefined
            }
          />
          <div className="grid grid-cols-1 gap-4 px-5 pb-5 sm:grid-cols-2">
            {erro ? <p role="alert" className="sm:col-span-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">{erro}</p> : null}
            {campos.map((c) => {
              return (
                <div key={c.campo} className={c.col === 2 ? "sm:col-span-2" : ""}>
                  <Input
                    label={c.label}
                    value={empresa[c.campo] ?? ""}
                    onChange={(e) => alterar(c.campo, e.target.value)}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-end border-t border-neutral-100 px-5 py-4">
            <Botao onClick={salvar} disabled={!carregou || !dados || salvando || !!erro}>
              <Save size={17} />
              {salvando ? "Salvando…" : "Salvar alterações"}
            </Botao>
          </div>
        </Card>

        {/* Grupos de configuração */}
        <div className="flex flex-col gap-4">
          {grupos.map((g) => {
            const Icone = g.icone;
            return (
              <Card key={g.titulo} className="p-5">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-600">
                    <Icone size={20} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-neutral-900">{g.titulo}</p>
                    <p className="text-xs text-neutral-400">{g.subtitulo}</p>
                  </div>
                  <Botao variante="ghost" tamanho="sm">
                    Abrir
                  </Botao>
                </div>
              </Card>
            );
          })}

          <Card className="p-5">
            <div className="flex items-center gap-3">
              <MapPin size={20} className="text-brand-600" />
              <div className="flex-1"><p className="font-semibold text-neutral-900">Destinos cadastrados</p><p className="text-xs text-neutral-500">Criar, editar e excluir com proteção do histórico</p></div>
              <Link href="/configuracoes/destinos" className="text-sm font-semibold text-brand-700 underline">Gerenciar</Link>
            </div>
          </Card>

          <Card className="bg-gradient-to-br from-brand-600 to-brand-800 p-5 text-white">
            <div className="flex items-center gap-2 text-brand-100">
              <Truck size={16} />
              <span className="text-sm font-semibold">Versão</span>
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold">2.0</p>
            <p className="text-sm text-brand-100">Nova interface — reformulação total</p>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
