"use client";

import { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Botao } from "@/components/ui/Botao";
import { Badge } from "@/components/ui/Badge";
import { Lock, Download, FileText, ShieldCheck, KeyRound, FolderDown } from "lucide-react";

const SENHA_PADRAO = "fast2026";

const itensProtegidos = [
  { icone: Download, titulo: "Central de Downloads", subtitulo: "Documentos e comprovantes no Drive" },
  { icone: FileText, titulo: "Backups do App", subtitulo: "Exportação de dados e cópias de segurança" },
  { icone: ShieldCheck, titulo: "Configurações de Segurança", subtitulo: "Senhas, permissões e acessos" },
];

export default function ProtegidoPage() {
  const [senha, setSenha] = useState("");
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (senha === SENHA_PADRAO) {
      setAberto(true);
      setErro(false);
    } else {
      setErro(true);
      setAberto(false);
    }
  }

  return (
    <AppShell titulo="Área Protegida" subtitulo="Acesso restrito · senha de administrador">
      <div className="mx-auto max-w-xl">
        <div className="mb-6">
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Área Protegida</h2>
          <p className="mt-1 text-sm text-neutral-500">
            Informe a senha de administrador para acessar recursos sensíveis.
          </p>
        </div>

        {!aberto ? (
          <Card className="p-6">
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-neutral-700">Senha</label>
                <input
                  type="password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="Digite a senha de administrador"
                  className="w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none transition-colors placeholder:text-neutral-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
                  autoFocus
                />
                {erro ? (
                  <p className="mt-2 text-sm font-medium text-danger">
                    Senha incorreta. Tente novamente.
                  </p>
                ) : null}
              </div>
              <Botao type="submit" variante="primary">
                <KeyRound size={17} />
                Acessar área restrita
              </Botao>
              <p className="text-center text-xs text-neutral-400">
                Senha de demonstração: <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono">{SENHA_PADRAO}</code>
              </p>
            </form>
          </Card>
        ) : (
          <div className="space-y-6">
            <Card className="border-success/30 bg-success-soft/30">
              <div className="flex items-center gap-3 p-5">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-success text-white">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <p className="font-semibold text-neutral-900">Acesso liberado</p>
                  <p className="text-sm text-neutral-500">
                    Você tem acesso à área protegida do app.
                  </p>
                </div>
                <Badge tom="success" className="ml-auto">
                  <Lock size={11} />
                  Autenticado
                </Badge>
              </div>
            </Card>

            <div className="grid grid-cols-1 gap-4">
              {itensProtegidos.map((item) => {
                const Icone = item.icone;
                return (
                  <Card key={item.titulo} className="p-5">
                    <div className="flex items-center gap-3">
                      <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                        <Icone size={22} strokeWidth={2.2} />
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-neutral-900">{item.titulo}</p>
                        <p className="text-sm text-neutral-500">{item.subtitulo}</p>
                      </div>
                      <Botao variante="outline" tamanho="sm">
                        <FolderDown size={15} />
                        Abrir
                      </Botao>
                    </div>
                  </Card>
                );
              })}
            </div>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-neutral-600">
                  <Lock size={16} />
                  <span className="text-sm font-medium">Sair da área protegida</span>
                </div>
                <Botao variante="ghost" tamanho="sm" onClick={() => setAberto(false)}>
                  <Lock size={15} />
                  Bloquear
                </Botao>
              </div>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
