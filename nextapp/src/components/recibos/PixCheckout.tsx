"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Copy, QrCode, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { formatarBRL, type Rota } from "@/lib/data";
import { Botao } from "@/components/ui/Botao";

type PixResult = {
  id?: string | number;
  valor?: number;
  rotas?: number;
  qr_code?: string;
  qr_code_base64?: string;
  status?: string;
  erro?: string;
};

type PixStatus = { status?: string; mpStatus?: string; erro?: string };

export function PixCheckout() {
  const router = useRouter();
  const [rotas, setRotas] = useState<Rota[]>([]);
  const [selecionadas, setSelecionadas] = useState<number[]>([]);
  const [cliente, setCliente] = useState("");
  const [valorAvulso, setValorAvulso] = useState("");
  const [pix, setPix] = useState<PixResult | null>(null);
  const [status, setStatus] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [consultando, setConsultando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    let ativo = true;
    fetch("/api/rotas", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error("Não foi possível carregar as rotas para cobrança.");
        return r.json();
      })
      .then((data) => { if (ativo) setRotas(Array.isArray(data.rotas) ? data.rotas : []); })
      .catch((e: unknown) => { if (ativo) setErro(e instanceof Error ? e.message : "Falha ao carregar rotas."); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, []);

  const rotasSelecionadas = useMemo(
    () => rotas.filter((r) => selecionadas.includes(Number(r.id))),
    [rotas, selecionadas],
  );
  const totalRotas = rotasSelecionadas.reduce((sum, r) => sum + Number(r.valor || 0), 0);
  const valor = selecionadas.length ? totalRotas : Number(valorAvulso.replace(/\./g, "").replace(",", "."));
  const encerrado = /approved|pago|aprovado|cancel|expired|expir|rejected|rejeitado/i.test(status);

  async function gerar() {
    setErro("");
    if (!cliente.trim()) { setErro("Informe o nome do cliente."); return; }
    if (!selecionadas.length && (!Number.isFinite(valor) || valor < 1)) {
      setErro("Selecione rotas ou informe um valor avulso de pelo menos R$ 1,00.");
      return;
    }
    setGerando(true);
    try {
      const response = await fetch("/api/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "criar",
          rota_ids: selecionadas,
          valor: selecionadas.length ? totalRotas : valor,
          cliente: cliente.trim(),
        }),
      });
      const data = await response.json() as PixResult;
      if (!response.ok || !data.id || !data.qr_code) {
        throw new Error(data.erro || "O provedor não retornou o identificador e o código PIX.");
      }
      setPix(data);
      setStatus(data.status || "pending");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível gerar o PIX.");
    } finally {
      setGerando(false);
    }
  }

  useEffect(() => {
    if (!pix?.id || encerrado) return;
    let emConsulta = false;
    const consultar = async () => {
      if (emConsulta) return;
      emConsulta = true;
      setConsultando(true);
      try {
        const response = await fetch("/api/pix", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ acao: "status", id: String(pix.id) }),
        });
        const data = await response.json() as PixStatus;
        if (!response.ok) throw new Error(data.erro || "Falha ao consultar pagamento.");
        setStatus(data.mpStatus || data.status || "pending");
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Falha ao consultar pagamento.");
      } finally {
        emConsulta = false;
        setConsultando(false);
      }
    };
    void consultar();
    const timer = window.setInterval(() => { void consultar(); }, 5000);
    return () => window.clearInterval(timer);
  }, [pix?.id, encerrado]);

  useEffect(() => {
    if (/approved|pago|aprovado/i.test(status)) router.refresh();
  }, [status, router]);

  async function consultarStatus() {
    if (!pix?.id || consultando) return;
    setConsultando(true);
    setErro("");
    try {
      const response = await fetch("/api/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acao: "status", id: String(pix.id) }),
      });
      const data = await response.json() as PixStatus;
      if (!response.ok) throw new Error(data.erro || "Falha ao consultar pagamento.");
      setStatus(data.mpStatus || data.status || "pending");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao consultar pagamento.");
    } finally {
      setConsultando(false);
    }
  }

  async function copiarCodigo() {
    if (!pix?.qr_code) return;
    try {
      await navigator.clipboard.writeText(pix.qr_code);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2200);
    } catch {
      setErro("Não foi possível copiar automaticamente. Selecione e copie o código PIX.");
    }
  }

  return (
    <section className="mb-6 rounded-xl border border-sky-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <QrCode className="text-sky-700" size={22} />
        <div>
          <h3 className="font-display text-lg font-bold text-neutral-900">Gerar cobrança PIX</h3>
          <p className="text-sm text-neutral-500">Mercado Pago · confirmação automática pelo status da cobrança</p>
        </div>
      </div>
      {!pix ? (
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm font-medium text-neutral-700">
            Cliente
            <input value={cliente} onChange={(e) => setCliente(e.target.value)} maxLength={160} className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" placeholder="Nome do cliente" />
          </label>
          <label className="text-sm font-medium text-neutral-700">
            Valor avulso (R$), se não selecionar rotas
            <input value={valorAvulso} onChange={(e) => setValorAvulso(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2" placeholder="0,00" disabled={selecionadas.length > 0} />
          </label>
          <div className="md:col-span-2">
            <p className="mb-2 text-sm font-semibold text-neutral-700">Rotas a cobrar</p>
            {carregando ? <p className="text-sm text-neutral-500">Carregando rotas…</p> : rotas.length === 0 ? <p className="text-sm text-neutral-500">Nenhuma rota disponível. Você pode informar um valor avulso.</p> : (
              <div className="max-h-48 space-y-2 overflow-y-auto rounded-lg border border-neutral-200 p-3">
                {rotas.map((r) => (
                  <label key={r.id} className="flex items-center gap-3 text-sm">
                    <input type="checkbox" checked={selecionadas.includes(Number(r.id))} onChange={(e) => setSelecionadas((old) => e.target.checked ? [...old, Number(r.id)] : old.filter((id) => id !== Number(r.id)))} />
                    <span className="min-w-0 flex-1 truncate">{r.cliente} · {r.destino}</span>
                    <span className="font-semibold">{formatarBRL(Number(r.valor || 0))}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center justify-between md:col-span-2">
            <span className="font-semibold text-neutral-800">Total: {formatarBRL(valor || 0)}</span>
            <Botao type="button" onClick={gerar} disabled={gerando || carregando}>
              {gerando ? "Gerando…" : "Gerar PIX"}
            </Botao>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-[180px_1fr]">
          <div className="flex items-center justify-center rounded-lg bg-neutral-50 p-3">
            {pix.qr_code_base64 ? <Image alt="QR Code PIX" width={180} height={180} unoptimized className="h-auto w-full max-w-[180px]" src={pix.qr_code_base64.startsWith("data:") ? pix.qr_code_base64 : `data:image/png;base64,${pix.qr_code_base64}`} /> : <QrCode size={100} className="text-neutral-400" />}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-neutral-900">{cliente} · {formatarBRL(Number(pix.valor ?? valor))}</p>
            <p className="mt-1 flex items-center gap-2 text-sm text-neutral-600">
              {/approved|pago|aprovado/i.test(status) ? <CheckCircle2 className="text-green-600" size={16} /> : <RefreshCw className="text-sky-700" size={16} />}
              Status: {status || "Aguardando pagamento"}
            </p>
            <textarea readOnly value={pix.qr_code || ""} rows={3} className="mt-3 w-full rounded-lg border border-neutral-300 p-2 text-xs" aria-label="Código PIX copia e cola" />
            <div className="mt-2 flex flex-wrap gap-2">
              <Botao type="button" onClick={copiarCodigo}><Copy size={15} /> {copiado ? "Copiado" : "Copiar código PIX"}</Botao>
              <Botao type="button" variante="ghost" onClick={consultarStatus} disabled={consultando}>
                {consultando ? "Consultando…" : "Consultar agora"}
              </Botao>
              {encerrado ? <Botao type="button" variante="ghost" onClick={() => { setPix(null); setStatus(""); }}>Nova cobrança</Botao> : null}
            </div>
          </div>
        </div>
      )}
      {erro ? <p role="alert" className="mt-3 flex items-center gap-2 text-sm text-red-700"><AlertCircle size={16} />{erro}</p> : null}
    </section>
  );
}
