"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Estado = "carregando" | "aguardando" | "expirado" | "indisponivel" | "erro";

export default function QrLogin() {
  const [svg, setSvg] = useState("");
  const [estado, setEstado] = useState<Estado>("carregando");
  const tempo = useRef<ReturnType<typeof setInterval> | null>(null);
  const router = useRouter();

  const parar = () => {
    if (tempo.current) clearInterval(tempo.current);
    tempo.current = null;
  };

  const gerar = useCallback(async () => {
    parar();
    setEstado("carregando");
    try {
      const r = await fetch("/api/qr/criar", { method: "POST" });
      if (r.status === 503) return setEstado("indisponivel");
      if (!r.ok) return setEstado("erro");
      const { id, svg } = (await r.json()) as { id: string; svg: string };
      setSvg(svg);
      setEstado("aguardando");
      tempo.current = setInterval(async () => {
        try {
          const e = await fetch(`/api/qr/estado?c=${id}`, { cache: "no-store" });
          const { estado: s } = (await e.json()) as { estado: string };
          if (s === "ok") {
            parar();
            router.push("/relatorio");
          } else if (s !== "aguardando") {
            parar();
            setEstado("expirado");
          }
        } catch {
          /* tenta de novo no próximo ciclo */
        }
      }, 2000);
    } catch {
      setEstado("erro");
    }
  }, [router]);

  useEffect(() => {
    const agendamento = window.setTimeout(() => {
      void gerar();
    }, 0);
    return () => {
      window.clearTimeout(agendamento);
      parar();
    };
  }, [gerar]);

  if (estado === "indisponivel") return null;

  return (
    <section className="qr">
      <h2>Entrar com QR Code</h2>
      {estado === "aguardando" && (
        <>
          <div className="qrimg" dangerouslySetInnerHTML={{ __html: svg }} />
          <p>No celular, escaneie com a câmera, toque no link e depois em <b>Autorizar</b>.</p>
        </>
      )}
      {estado === "carregando" && <p className="carregando">Gerando QR Code…</p>}
      {(estado === "expirado" || estado === "erro") && (
        <>
          <p className="erro">{estado === "erro" ? "Não foi possível gerar o QR Code." : "O QR Code expirou."}</p>
          <button type="button" onClick={gerar}>Gerar outro</button>
        </>
      )}
    </section>
  );
}
