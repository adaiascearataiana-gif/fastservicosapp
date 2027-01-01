import { Suspense } from "react";
import { getFastSession } from "@/lib/fast-session";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Botao } from "@/components/ui/Botao";
import { fetchRecibos, fetchPix } from "@/lib/fetchData";
import { formatarBRL } from "@/lib/data";
import { PixCheckout } from "@/components/recibos/PixCheckout";
import {
  FileText,
  QrCode,
  CheckCircle2,
  Clock,
  Info,
  Plus,
  Calendar,
  Mail,
} from "lucide-react";

function tomStatus(s: string): "success" | "warning" | "danger" | "neutral" {
  const v = s.toLowerCase();
  if (/pago|confirm|succ/.test(v)) return "success";
  if (/pend|aber|atras/.test(v)) return "warning";
  if (/falha|cancel|rejeit/.test(v)) return "danger";
  return "neutral";
}

async function Recibos() {
  const session = await getFastSession();
  if (!session) {
    return <AppShell titulo="Recibos e PIX" subtitulo="Cobranças e comprovantes"><p className="p-6 text-sm text-neutral-500">Entre novamente para consultar os pagamentos.</p></AppShell>;
  }
  const { recibos, demo } = await fetchRecibos(session.token);
  const { pix, demo: demoPix } = await fetchPix(session.token);

  const total = recibos.reduce((s, r) => s + r.valor, 0);
  const recebido = recibos
    .filter((r) => /pago|confirm|succ/i.test(r.status))
    .reduce((s, r) => s + r.valor, 0);

  return (
    <AppShell titulo="Recibos e PIX" subtitulo="Cobranças e comprovantes">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Recibos e PIX</h2>
          <p className="mt-1 text-sm text-neutral-500">
            {recibos.length} recibo(s) · {formatarBRL(total)} no total
          </p>
        </div>
        <div className="flex items-center gap-3">
          {(demo || demoPix) && (
            <Badge tom="warning">
              <Info size={12} />
              Dados de demonstração
            </Badge>
          )}
          <Botao disabled title="A criação de recibos ainda depende da integração de cobrança.">
            <Plus size={18} />
            Novo recibo
          </Botao>
        </div>
      </div>

      <PixCheckout />\n\n      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <FileText size={22} strokeWidth={2.2} />
          </div>
          <p className="mt-4 font-display text-2xl font-extrabold text-neutral-900">
            {formatarBRL(total)}
          </p>
          <p className="mt-0.5 text-sm text-neutral-500">Total cobrado</p>
        </Card>
        <Card className="p-5">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-success-soft text-success">
            <CheckCircle2 size={22} strokeWidth={2.2} />
          </div>
          <p className="mt-4 font-display text-2xl font-extrabold text-neutral-900">
            {formatarBRL(recebido)}
          </p>
          <p className="mt-0.5 text-sm text-neutral-500">Recebido</p>
        </Card>
        <Card className="p-5">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent-50 text-accent-600">
            <QrCode size={22} strokeWidth={2.2} />
          </div>
          <p className="mt-4 font-display text-2xl font-extrabold text-neutral-900">
            {pix.length}
          </p>
          <p className="mt-0.5 text-sm text-neutral-500">Cobranças PIX</p>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            titulo="Recibos"
            subtitulo={`${recibos.length} lançamento(s)`}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
              <thead>
                <tr className="border-y border-neutral-100 bg-neutral-50 text-xs uppercase tracking-wide text-neutral-400">
                  <th className="px-5 py-3 font-semibold">Cliente</th>
                  <th className="px-5 py-3 font-semibold">Valor</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Data</th>
                  <th className="px-5 py-3 font-semibold"></th>
                </tr>
              </thead>
              <tbody>
                {recibos.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-neutral-400">
                      Nenhum recibo registrado.
                    </td>
                  </tr>
                )}
                {recibos.map((r) => (
                  <tr key={r.id} className="border-b border-neutral-100 last:border-0">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-neutral-900">{r.clienteNome}</p>
                      {r.numero !== "—" ? (
                        <p className="text-xs text-neutral-400">Nº {r.numero}</p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-neutral-900">
                      {formatarBRL(r.valor)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tom={tomStatus(r.status)}>
                        {r.status === "—" ? <Clock size={12} /> : <CheckCircle2 size={12} />}
                        {r.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-neutral-500">
                      <span className="flex items-center gap-1.5">
                        <Calendar size={13} className="text-neutral-400" />
                        {r.criadoEm ? r.criadoEm.slice(0, 10) : "—"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex gap-1.5">
                        {r.txid ? (
                          <span className="rounded px-2 py-1 text-xs text-neutral-500" title={`TXID: ${r.txid}`}>TXID disponível</span>
                        ) : null}
                        {r.comprovante ? (
                          <a href={r.comprovante} target="_blank" rel="noopener noreferrer" className="rounded px-2 py-1 text-xs text-brand-700 underline">Ver comprovante</a>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader titulo="Cobranças PIX" subtitulo={`${pix.length} cobrança(s)`} />
          <ul className="flex flex-col gap-3 px-5 pb-5">
            {pix.length === 0 && (
              <li className="py-6 text-center text-sm text-neutral-400">
                Nenhuma cobrança PIX.
              </li>
            )}
            {pix.map((p) => (
              <li key={p.id} className="rounded-lg border border-neutral-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-semibold text-neutral-900">{p.cliente}</p>
                  <Badge tom={tomStatus(p.mpStatus || p.status)}>{p.mpStatus || p.status}</Badge>
                </div>
                <p className="mt-1 font-display text-lg font-extrabold text-neutral-900">
                  {formatarBRL(p.valor)}
                </p>
                {p.email ? (
                  <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-neutral-400">
                    <Mail size={11} />
                    {p.email}
                  </p>
                ) : null}
                {p.qrCode ? (
                  <div className="mt-3 flex items-center gap-2 rounded-md bg-neutral-50 p-2">
                    <QrCode size={16} className="text-neutral-400" />
                    <span className="truncate text-xs text-neutral-400">QR Code disponível</span>
                    <span className="ml-auto text-xs text-neutral-500">Disponível para consulta</span>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </AppShell>
  );
}

function ConteudoRecibos() {
  return (
    <Suspense fallback={<Card className="h-72 animate-pulse bg-neutral-50" />}>
      <Recibos />
    </Suspense>
  );
}

export default function RecibosPage() {
  return <ConteudoRecibos />;
}
