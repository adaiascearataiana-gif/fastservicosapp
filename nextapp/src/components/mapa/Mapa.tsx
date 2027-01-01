"use client";

import { useEffect, useRef, useState } from "react";
import type { Rastreamento } from "@/lib/data";

type LatLng = [number, number];
type FitBoundsOptions = { padding?: [number, number]; maxZoom?: number };
type LeafletMap = {
  setView(center: LatLng, zoom: number): LeafletMap;
  invalidateSize(): void;
  remove(): void;
  fitBounds(bounds: LatLng[], options?: FitBoundsOptions): void;
};
type LeafletLayer = {
  addTo(map: LeafletMap): LeafletLayer;
  bindPopup(content: string): LeafletLayer;
};
type LeafletLayerGroup = {
  addTo(map: LeafletMap): LeafletLayerGroup;
  clearLayers(): void;
  addLayer(layer: LeafletLayer): void;
};
type LeafletApi = {
  map(element: HTMLElement, options: { zoomControl: boolean }): LeafletMap;
  tileLayer(url: string, options: { maxZoom: number; attribution: string }): LeafletLayer;
  circleMarker(point: LatLng, options: {
    radius: number;
    color: string;
    weight: number;
    fillColor: string;
    fillOpacity: number;
  }): LeafletLayer;
  layerGroup(): LeafletLayerGroup;
};

function getLeaflet(): LeafletApi | undefined {
  return (window as Window & { L?: LeafletApi }).L;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

/**
 * Mapa Leaflet (OpenStreetMap) carregado via CDN — sem dependência npm.
 * Renderiza os pontos de rastreamento dos motoristas.
 */
export function Mapa({ pontos }: { pontos: Rastreamento[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<LeafletMap | null>(null);
  const camadaMarcadoresRef = useRef<LeafletLayerGroup | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    let cancelado = false;

    async function carregar() {
      if (!ref.current || mapaRef.current) return;
      try {
        if (!getLeaflet()) {
          await new Promise<void>((resolve, rejeita) => {
            const script = document.createElement("script");
            script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
            script.onload = () => resolve();
            script.onerror = () => rejeita(new Error("Falha ao carregar Leaflet"));
            document.head.appendChild(script);
          });
        }
        if (cancelado) return;
        const leaflet = getLeaflet();
        if (!leaflet) throw new Error("Leaflet não disponibilizou a API global");

        const mapa = leaflet.map(ref.current!, { zoomControl: true }).setView([-3.73, -38.54], 13);
        leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "© OpenStreetMap",
        }).addTo(mapa);
        mapaRef.current = mapa;
        camadaMarcadoresRef.current = leaflet.layerGroup().addTo(mapa);
        setPronto(true);
        window.setTimeout(() => mapa.invalidateSize(), 100);
      } catch (error: unknown) {
        if (!cancelado) {
          setErro(error instanceof Error ? error.message : String(error));
        }
      }
    }

    void carregar();

    return () => {
      cancelado = true;
      camadaMarcadoresRef.current?.clearLayers();
      camadaMarcadoresRef.current = null;
      mapaRef.current?.remove();
      mapaRef.current = null;
    };
  }, []);

  // Atualiza os marcadores depois que o mapa estiver pronto e quando os pontos mudarem.
  useEffect(() => {
    const mapa = mapaRef.current;
    const camada = camadaMarcadoresRef.current;
    const leaflet = getLeaflet();
    if (!pronto || !mapa || !camada || !leaflet) return;

    camada.clearLayers();
    const pontosValidos = pontos.filter(
      (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
        p.lat >= -90 && p.lat <= 90 && p.lng >= -180 && p.lng <= 180,
    );
    const bounds: LatLng[] = [];

    for (const ponto of pontosValidos) {
      const popup = [
        `<b>${escapeHtml(ponto.motoristaNome)}</b>`,
        `Velocidade: ${Number.isFinite(ponto.velocidade) ? ponto.velocidade : 0} km/h`,
        `${ponto.lat.toFixed(5)}, ${ponto.lng.toFixed(5)}`,
      ].join("<br>");

      const marker = leaflet.circleMarker([ponto.lat, ponto.lng], {
        radius: 8,
        color: "#2563eb",
        weight: 2,
        fillColor: "#2563eb",
        fillOpacity: 0.6,
      }).bindPopup(popup);

      camada.addLayer(marker);
      bounds.push([ponto.lat, ponto.lng]);
    }

    if (bounds.length > 0) {
      mapa.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    }
  }, [pontos, pronto]);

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
