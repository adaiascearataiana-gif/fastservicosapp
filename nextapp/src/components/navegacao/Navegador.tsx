"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation, Globe, X, Check, Compass } from "lucide-react";

type Ponto = { lat: number; lng: number; nome?: string };
type Opcoes = { mapaFast: boolean; google: boolean; waze: boolean };
type Coordenada = [number, number];
type LeafletMap = {
  setView: (center: Coordenada, zoom: number) => LeafletMap;
  invalidateSize: () => void;
  fitBounds: (bounds: Coordenada[], options: { padding: Coordenada }) => void;
};
type LeafletLayer = { addTo: (map: LeafletMap) => LeafletLayer; bindPopup: (text: string) => LeafletLayer };
type LeafletNamespace = {
  map: (element: HTMLElement, options: { zoomControl: boolean }) => LeafletMap;
  tileLayer: (url: string, options: { maxZoom: number; attribution: string }) => LeafletLayer;
  marker: (point: Coordenada, options: { title: string }) => LeafletLayer;
  polyline: (points: Coordenada[], options: Record<string, string | number>) => LeafletLayer;
  Routing?: {
    control?: unknown;
    default?: {
      route: (
        points: Array<{ latLng: Coordenada }>,
        callback: (result: { routes?: Array<{ coordinates: Coordenada[] }> }) => void,
      ) => void;
    };
  };
};
type WindowWithLeaflet = Window & { L?: LeafletNamespace };

const STORAGE_KEY = "fast_nav_padrao_v1";

export function Navegador({
  destino,
  origem,
  endereco,
}: {
  destino: Ponto;
  origem?: Ponto;
  endereco?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [padrao, setPadrao] = useState<Opcoes>({ mapaFast: true, google: false, waze: false });
  const [mapaVisivel, setMapaVisivel] = useState(false);
  const mapaRef = useRef<HTMLDivElement>(null);
  const mapaLeaflet = useRef<LeafletMap | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
    try {
      const salvo = localStorage.getItem(STORAGE_KEY);
      if (salvo) {
        const parsed: unknown = JSON.parse(salvo);
        if (
          typeof parsed === "object" &&
          parsed !== null &&
          "mapaFast" in parsed &&
          "google" in parsed &&
          "waze" in parsed
        ) {
          setPadrao(parsed as Opcoes);
        }
      }
    } catch {
      // Preferências inválidas não impedem a navegação.
    }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  function salvarPadrao(p: Opcoes) {
    setPadrao(p);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    } catch {
      // A navegação continua disponível sem persistência local.
    }
  }

  function iniciarLeaflet(pontoDestino: Ponto) {
    const leaflet = (window as WindowWithLeaflet).L;
    if (!leaflet || !mapaRef.current || mapaLeaflet.current) return;
    const start = origem ?? { lat: -3.73, lng: -38.54 };
    const mapa = leaflet.map(mapaRef.current, { zoomControl: true }).setView(
      [pontoDestino.lat, pontoDestino.lng],
      15,
    );
    leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(mapa);

    leaflet.marker([start.lat, start.lng], { title: "Origem" }).addTo(mapa).bindPopup("Origem");
    leaflet
      .marker([pontoDestino.lat, pontoDestino.lng], { title: "Destino" })
      .addTo(mapa)
      .bindPopup(pontoDestino.nome ?? "Destino");

    const routing = leaflet.Routing?.default;
    if (routing) {
      routing.route(
        [
          { latLng: [start.lat, start.lng] },
          { latLng: [pontoDestino.lat, pontoDestino.lng] },
        ],
        (result) => {
          const coordinates = result.routes?.[0]?.coordinates;
          if (coordinates) {
            const coords = coordinates.map(([lat, lng]) => [lng, lat] as Coordenada);
            leaflet.polyline(coords, { color: "#2563eb", weight: 5, opacity: 0.7 }).addTo(mapa);
            mapa.fitBounds(coords, { padding: [40, 40] });
          }
        },
      );
    } else {
      leaflet.polyline(
        [
          [start.lat, start.lng],
          [pontoDestino.lat, pontoDestino.lng],
        ],
        { color: "#2563eb", weight: 4, dashArray: "8 8" },
      ).addTo(mapa);
    }

    mapaLeaflet.current = mapa;
    setMapaVisivel(true);
    window.setTimeout(() => mapa.invalidateSize(), 100);
  }

  async function ensureLeaflet(): Promise<void> {
    if ((window as WindowWithLeaflet).L) return;
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Leaflet"));
      document.head.appendChild(script);
    });
    if (!(window as WindowWithLeaflet).L?.Routing) {
      await new Promise<void>((resolve) => {
        const script = document.createElement("script");
        script.src = "https://unpkg.com/leaflet-routing-machine@3.2.12/dist/leaflet-routing-machine.js";
        script.onload = () => resolve();
        script.onerror = () => resolve();
        document.head.appendChild(script);
      });
    }
  }

  async function openMapaFastAsync() {
    setAberto(false);
    let pontoDestino = destino;
    try {
      if (endereco && (!pontoDestino.lat || !pontoDestino.lng)) {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(endereco)}`,
        );
        const dados: unknown = await response.json();
        if (Array.isArray(dados) && dados[0] && typeof dados[0] === "object") {
          const primeiro = dados[0] as { lat?: string; lon?: string };
          const lat = Number(primeiro.lat);
          const lng = Number(primeiro.lon);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            pontoDestino = { ...destino, lat, lng };
          }
        }
      }
      await ensureLeaflet();
      iniciarLeaflet(pontoDestino);
    } catch {
      window.open(
        `https://www.openstreetmap.org/?mlat=${pontoDestino.lat}&mlon=${pontoDestino.lng}#map=17/${pontoDestino.lat}/${pontoDestino.lng}`,
        "_blank",
        "noopener,noreferrer",
      );
    }
  }

  const destParam =
    endereco && (!destino.lat || !destino.lng)
      ? encodeURIComponent(endereco)
      : `${destino.lat},${destino.lng}`;
  const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${destParam}`;
  const wazeUrl = `https://www.waze.com/ul?ll=${destParam}&navigate=yes`;

  return (
    <div className="relative">
      <BotaoNav onClick={() => setAberto((a) => !a)}>
        <Navigation size={15} />
        Navegar
      </BotaoNav>

      {aberto ? (
        <div className="absolute right-0 z-30 mt-2 w-60 rounded-xl border border-neutral-200 bg-white p-3 shadow-card">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">
              Navegação
            </span>
            <button onClick={() => setAberto(false)} className="text-neutral-400 hover:text-neutral-600">
              <X size={14} />
            </button>
          </div>
          <ul className="space-y-1.5">
            <li>
              <button
                onClick={openMapaFastAsync}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-neutral-50 ${
                  padrao.mapaFast ? "text-brand-700" : "text-neutral-700"
                }`}
              >
                <MapPin size={15} className="text-brand-600" />
                Mapa FAST
                {padrao.mapaFast ? <Check size={14} className="ml-auto text-brand-600" /> : null}
              </button>
            </li>
            <li>
              <a
                href={googleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-neutral-50 ${
                  padrao.google ? "text-brand-700" : "text-neutral-700"
                }`}
              >
                <Globe size={15} className="text-accent-600" />
                Google Maps
                {padrao.google ? <Check size={14} className="ml-auto text-brand-600" /> : null}
              </a>
            </li>
            <li>
              <a
                href={wazeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-neutral-50 ${
                  padrao.waze ? "text-brand-700" : "text-neutral-700"
                }`}
              >
                <Compass size={15} className="text-success" />
                Waze
                {padrao.waze ? <Check size={14} className="ml-auto text-brand-600" /> : null}
              </a>
            </li>
          </ul>
          <button
            onClick={() => salvarPadrao({ mapaFast: !padrao.mapaFast, google: !padrao.google, waze: !padrao.waze })}
            className="mt-2 w-full rounded-lg bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-200"
          >
            {Object.values(padrao).some(Boolean) ? "Usar sempre" : "Ativar padrão"}
          </button>
        </div>
      ) : null}

      <div
        ref={mapaRef}
        className={`overflow-hidden rounded-xl border border-neutral-200 transition-all ${
          mapaVisivel ? "mt-3 h-72 w-full" : "mt-0 h-0 w-0 border-0"
        }`}
      />
    </div>
  );
}

function BotaoNav({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-brand-700"
    >
      {children}
    </button>
  );
}
