import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Botao } from "@/components/ui/Botao";
import { fetchMotoristas } from "@/lib/fetchData";
import { Plus, Motorbike, Phone, Info } from "lucide-react";

function ConteudoMotoristas() {
  return (
    <Suspense fallback={<Card className="h-72 animate-pulse bg-neutral-50" />}>
      <Motoristas />
    </Suspense>
  );
}

async function Motoristas() {
  const { motoristas, demo } = await fetchMotoristas();

  return (
    <AppShell titulo="Motoristas" subtitulo="Equipe de entregadores">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Motoristas</h2>
          <p className="mt-1 text-sm text-neutral-500">{motoristas.length} motorista(s) na equipe</p>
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
            Novo motorista
          </Botao>
        </div>
      </div>

      <Card>
        <CardHeader titulo="Equipe" subtitulo={`${motoristas.length} motorista(s)`} />
        <ul className="px-5 pb-5">
          {motoristas.map((m) => (
            <li key={m.id} className="flex items-center gap-4 border-b border-neutral-100 py-4 last:border-0">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-accent-50 text-lg font-bold text-accent-600">
                {m.nome.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-neutral-900">{m.nome}</p>
                {m.contato ? (
                  <p className="flex items-center gap-1.5 truncate text-xs text-neutral-400">
                    <Phone size={11} />
                    {m.contato}
                  </p>
                ) : null}
              </div>
              <Badge tom="accent">
                <Motorbike size={12} />
                Ativo
              </Badge>
              <Botao variante="secondary" tamanho="sm">
                Rotas
              </Botao>
            </li>
          ))}
          {motoristas.length === 0 ? (
            <li className="py-10 text-center text-sm text-neutral-400">Nenhum motorista cadastrado.</li>
          ) : null}
        </ul>
      </Card>
    </AppShell>
  );
}

export default function MotoristasPage() {
  return <ConteudoMotoristas />;
}
