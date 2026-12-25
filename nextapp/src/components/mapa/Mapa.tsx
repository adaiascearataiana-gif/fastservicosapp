"use client";

import { useEffect, useRef, useState } from "react";
import type { Rastreamento } from "@/lib/data";

type Marcador = {
  motoristaId: number;
  motoristaNome: string;
  lat: number;
  lng: number;
  velocidade: number;
};

/**
 * Mapa Leaflet (OpenStreetMap) carregado via CDN — sem dependência npm.
 * Renderiza os pontos de rastreamento dos motoristas.
 */
export function Mapa({ pontos }: { pontos: Rastreamento[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<any>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;

    async function carregar() {
      if (!ref.current || mapaRef.current) return;
      if ((window as any).L) {
        iniciar((window as any).L);
        return;
      }
      await new Promise<void>((resolve, rejeita) => {
        const s = document.createElement("script");
        s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        s.onload = () => resolve();
        s.onerror = () => rejeita(new Error("Falha ao carregar Leaflet"));
        document.head.appendChild(s);
      }).then(() => {
        if (cancelado) return;
        iniciar((window as any).L);
      }).catch((e) => {
        if (!cancelado) setErro(String(e?.message ?? e));
      });
    }

    function iniciar(L: any) {
      if (!ref.current || mapaRef.current) return;
      const mapa = L.map(ref.current, { zoomControl: true }).setView([-3.73, -38.54], 13);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(mapa);
      mapaRef.current = mapa;
      setTimeout(() => mapa.invalidateSize(), 100);
    }

    carregar();

    return () => {
      cancelado = true;
      if (mapaRef.current) {
        mapaRef.current.remove();
        mapaRef.current = null;
      }
    };
  }, []);

  // Atualiza os marcadores quando os pontos mudam.
  useEffect(() => {
    const mapa = mapaRef.current;
    const L = (window as any).L;
    if (!mapa || !L) return;
    mapa.eachLayer((layer: any) => {
      if (layer._leaflet_pos && layer.getTolerance) {
        // só remove marcadores de usuário (não os tiles)
      }
    });
    const marcadores: any[] = [];
    const pontosValidos = pontos.filter((p) => p.lat && p.lng);
    const bounds: any[] = [];
    for (const p of pontosValidos) {
      const m: Marcador = {
        motoristaId: p.motoristaId,
        motoristaNome: p.motoristaNome,
        lat: p.lat,
        lng: p.lng,
        velocidade: p.velocidade,
      };
      const marcador = L.circleMarker([m.lat, m.lng], {
        radius: 8,
        color: "#2563eb",
        weight: 2,
        fillColor: "#2563eb",
        fillOpacity: 0.6,
      })
        .bindPopup(
          `<b>${m.motoristaNome}</b><br>Velocidade: ${m.velocidade || 0} km/h<br>${m.lat.toFixed(5)}, ${m.lng.toFixed(5)}`,
        )
        .addTo(mapa);
      marcadores.push(marcador);
      bounds.push([m.lat, m.lng]);
    }
    if (bounds.length && mapa.getBounds().getSouth() === undefined) {
      mapa.fitBounds(bounds, { padding: [40, 40] });
    } else if (bounds.length) {
      mapa.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    }
  }, [pontos]);

  return (
    <div className="relative">
      {erro ? (
        <div className="flex h-[420px] items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50 text-sm text-neutral-500">
          Não foi possível carregar o mapa: {erro}
        </div>
      ) : (
        <div ref={ref} className="h-[420px] w-full overflow-hidden rounded-xl border border-neutral-200" />
      )}
    </div>
  );
}
