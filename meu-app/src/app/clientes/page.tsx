import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Botao } from "@/components/ui/Botao";
import { fetchClientes } from "@/lib/fetchData";
import { Plus, Users, Phone, Building2, Info } from "lucide-react";

function ConteudoClientes() {
  return (
    <Suspense fallback={<Card className="h-72 animate-pulse bg-neutral-50" />}>
      <Clientes />
    </Suspense>
  );
}

async function Clientes() {
  const { clientes, demo } = await fetchClientes();

  return (
    <AppShell titulo="Clientes" subtitulo="Cadastro e histórico de clientes">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Clientes</h2>
          <p className="mt-1 text-sm text-neutral-500">{clientes.length} cliente(s) cadastrado(s)</p>
        </div>
        <div className="flex items-center gap-3">
          {demo ? (
            <Badge tom="warning">
              <Info size={12} />
              Dados de demonstração
            </Badge>
          ) : null}
          <Botao>
            <Plus size={18} />
            Novo cliente
          </Botao>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {clientes.map((c) => (
          <Card key={c.id} className="p-5 transition-shadow hover:shadow-card">
            <div className="flex items-start gap-3">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-lg font-bold text-brand-600">
                {c.nome.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-neutral-900">{c.nome}</p>
                {c.razaoSocial ? (
                  <p className="flex items-center gap-1 truncate text-xs text-neutral-400">
                    <Building2 size={11} />
                    {c.razaoSocial}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-neutral-100 pt-4">
              {c.contato ? (
                <p className="flex items-center gap-2 text-sm text-neutral-600">
                  <Phone size={14} className="text-neutral-400" />
                  {c.contato}
                </p>
              ) : (
                <p className="flex items-center gap-2 text-sm text-neutral-400">
                  <Phone size={14} />
                  Sem contato
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-4">
              <Badge tom="brand">
                <Users size={12} />
                Cliente
              </Badge>
              <Botao variante="secondary" tamanho="sm">
                Ver histórico
              </Botao>
            </div>
          </Card>
        ))}

        {clientes.length === 0 ? (
          <Card className="col-span-full p-10 text-center">
            <p className="text-sm text-neutral-400">Nenhum cliente cadastrado.</p>
          </Card>
        ) : null}
      </div>
    </AppShell>
  );
}

export default function ClientesPage() {
  return <ConteudoClientes />;
}
