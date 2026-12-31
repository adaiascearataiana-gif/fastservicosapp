"use client";

import { useEffect, useRef, useState } from "react";
import type { Rastreamento } from "@/lib/data";

type Coordenada = [number, number];
type LeafletLayer = {
  addTo: (mapa: LeafletMap) => LeafletLayer;
  bindPopup: (conteudo: string) => LeafletLayer;
  remove: () => void;
};
type LeafletMap = {
  setView: (centro: Coordenada, zoom: number) => LeafletMap;
  invalidateSize: () => void;
  remove: () => void;
  fitBounds: (
    pontos: Coordenada[],
    opcoes: { padding: Coordenada; maxZoom?: number },
  ) => void;
  getBounds: () => { getSouth: () => number };
};
type Leaflet = {
  map: (elemento: HTMLElement, opcoes: { zoomControl: boolean }) => LeafletMap;
  tileLayer: (
    url: string,
    opcoes: { maxZoom: number; attribution: string },
  ) => LeafletLayer;
  circleMarker: (
    ponto: Coordenada,
    opcoes: {
      radius: number;
      color: string;
      weight: number;
      fillColor: string;
      fillOpacity: number;
    },
  ) => LeafletLayer;
};
type WindowWithLeaflet = Window & { L?: Leaflet };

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
  const mapaRef = useRef<LeafletMap | null>(null);
  const marcadoresRef = useRef<LeafletLayer[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;

    async function carregar() {
      if (!ref.current || mapaRef.current) return;
      const leafletAtual = (window as WindowWithLeaflet).L;
      if (leafletAtual) {
        iniciar(leafletAtual);
        return;
      }
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Falha ao carregar Leaflet"));
        document.head.appendChild(script);
      })
        .then(() => {
          if (cancelado) return;
          const leafletCarregado = (window as WindowWithLeaflet).L;
          if (leafletCarregado) iniciar(leafletCarregado);
          else throw new Error("Leaflet não foi inicializado");
        })
        .catch((error: unknown) => {
          if (!cancelado) {
            setErro(error instanceof Error ? error.message : String(error));
          }
        });
    }

    function iniciar(leaflet: Leaflet) {
      if (!ref.current || mapaRef.current) return;
      const mapa = leaflet.map(ref.current, { zoomControl: true }).setView([-3.73, -38.54], 13);
      leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(mapa);
      mapaRef.current = mapa;
      window.setTimeout(() => mapa.invalidateSize(), 100);
    }

    void carregar();

    return () => {
      cancelado = true;
      marcadoresRef.current.forEach((marcador) => marcador.remove());
      marcadoresRef.current = [];
      mapaRef.current?.remove();
      mapaRef.current = null;
    };
  }, []);

  useEffect(() => {
    const mapa = mapaRef.current;
    const leaflet = (window as WindowWithLeaflet).L;
    if (!mapa || !leaflet) return;

    marcadoresRef.current.forEach((marcador) => marcador.remove());
    marcadoresRef.current = [];

    const pontosValidos = pontos.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
    const bounds: Coordenada[] = [];

    for (const ponto of pontosValidos) {
      const marcador: Marcador = {
        motoristaId: ponto.motoristaId,
        motoristaNome: ponto.motoristaNome,
        lat: ponto.lat,
        lng: ponto.lng,
        velocidade: ponto.velocidade,
      };
      const layer = leaflet
        .circleMarker([marcador.lat, marcador.lng], {
          radius: 8,
          color: "#2563eb",
          weight: 2,
          fillColor: "#2563eb",
          fillOpacity: 0.6,
        })
        .bindPopup(
          `<b>${marcador.motoristaNome}</b><br>Velocidade: ${marcador.velocidade || 0} km/h<br>${marcador.lat.toFixed(5)}, ${marcador.lng.toFixed(5)}`,
        )
        .addTo(mapa);
      marcadoresRef.current.push(layer);
      bounds.push([marcador.lat, marcador.lng]);
    }

    if (bounds.length) {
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
