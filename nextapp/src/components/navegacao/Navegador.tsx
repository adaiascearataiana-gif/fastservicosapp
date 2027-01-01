"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation, Globe, X, Check, Compass } from "lucide-react";

type LatLng = [number, number];
type Ponto = { lat: number; lng: number; nome?: string };
type Opcoes = { mapaFast: boolean; google: boolean; waze: boolean };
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
type LeafletRouteResult = {
  routes?: Array<{ coordinates: LatLng[] }>;
};
type LeafletApi = {
  map(element: HTMLElement, options: { zoomControl: boolean }): LeafletMap;
  tileLayer(url: string, options: { maxZoom: number; attribution: string }): LeafletLayer;
  marker(point: LatLng, options: { title: string }): LeafletLayer;
  polyline(points: LatLng[], options: {
    color: string;
    weight: number;
    opacity?: number;
    dashArray?: string;
  }): LeafletLayer;
  Routing?: {
    default?: {
      route(
        points: Array<{ latLng: LatLng }>,
        callback: (result: LeafletRouteResult) => void,
      ): void;
    };
  };
};

function getLeaflet(): LeafletApi | undefined {
  return (window as Window & { L?: LeafletApi }).L;
}

const STORAGE_KEY = "fast_nav_padrao_v1";

function isOpcoes(value: unknown): value is Opcoes {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.mapaFast === "boolean" &&
    typeof item.google === "boolean" &&
    typeof item.waze === "boolean";
}

/**
 * Navegador — escolhe entre Mapa FAST (Leaflet + OSRM), Google Maps e Waze.
 * Reproduz a lógica de navegacao-fast.js (com "usar sempre" via localStorage).
 */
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
  const [destinoGeocodificado, setDestinoGeocodificado] = useState<Ponto | null>(null);
  const mapaRef = useRef<HTMLDivElement>(null);
  const mapaLeaflet = useRef<LeafletMap | null>(null);

  useEffect(() => {
    let ativo = true;
    queueMicrotask(() => {
      if (!ativo) return;
      try {
        const salvo = localStorage.getItem(STORAGE_KEY);
        if (!salvo) return;
        const parsed: unknown = JSON.parse(salvo);
        if (isOpcoes(parsed)) setPadrao(parsed);
      } catch {
        // Mantém as opções padrão quando o armazenamento estiver indisponível.
      }
    });
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => () => {
    mapaLeaflet.current?.remove();
    mapaLeaflet.current = null;
  }, []);

  function salvarPadrao(opcoes: Opcoes) {
    setPadrao(opcoes);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(opcoes));
    } catch {
      // A navegação continua disponível mesmo sem persistência local.
    }
  }

  async function ensureLeaflet(): Promise<LeafletApi> {
    if (!getLeaflet()) {
      await new Promise<void>((resolve, rejeita) => {
        const script = document.createElement("script");
        script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
        script.onload = () => resolve();
        script.onerror = () => rejeita(new Error("Falha ao carregar Leaflet"));
        document.head.appendChild(script);
      });
    }
    const leaflet = getLeaflet();
    if (!leaflet) throw new Error("Leaflet não disponibilizou a API global");

    if (!leaflet.Routing?.default) {
      await new Promise<void>((resolve) => {
        const script = document.createElement("script");
        script.src = "https://unpkg.com/leaflet-routing-machine@3.2.12/dist/leaflet-routing-machine.js";
        script.onload = () => resolve();
        script.onerror = () => resolve();
        document.head.appendChild(script);
      });
    }
    return leaflet;
  }

  function iniciarLeaflet(leaflet: LeafletApi, destinoAtual: Ponto) {
    if (mapaLeaflet.current || !mapaRef.current) return;
    const inicio = origem ?? { lat: -3.73, lng: -38.54 };
    const mapa = leaflet.map(mapaRef.current, { zoomControl: true })
      .setView([destinoAtual.lat, destinoAtual.lng], 15);

    leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(mapa);

    leaflet.marker([inicio.lat, inicio.lng], { title: "Origem" })
      .addTo(mapa).bindPopup("Origem");
    leaflet.marker([destinoAtual.lat, destinoAtual.lng], { title: "Destino" })
      .addTo(mapa).bindPopup(destinoAtual.nome ?? "Destino");

    const routing = leaflet.Routing?.default;
    if (routing) {
      routing.route(
        [
          { latLng: [inicio.lat, inicio.lng] },
          { latLng: [destinoAtual.lat, destinoAtual.lng] },
        ],
        (resultado) => {
          const coordenadas = resultado.routes?.[0]?.coordinates;
          if (!coordenadas?.length) return;
          leaflet.polyline(coordenadas, {
            color: "#2563eb",
            weight: 5,
            opacity: 0.7,
          }).addTo(mapa);
          mapa.fitBounds(coordenadas, { padding: [40, 40] });
        },
      );
    } else {
      leaflet.polyline([
        [inicio.lat, inicio.lng],
        [destinoAtual.lat, destinoAtual.lng],
      ], { color: "#2563eb", weight: 4, dashArray: "8 8" }).addTo(mapa);
    }

    mapaLeaflet.current = mapa;
    setMapaVisivel(true);
    window.setTimeout(() => mapa.invalidateSize(), 100);
  }

  async function openMapaFastAsync() {
    setAberto(false);
    const destinoAtual: Ponto = { ...destino };
    try {
      if (endereco && (!destinoAtual.lat || !destinoAtual.lng)) {
        const resposta = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(endereco)}`,
        );
        if (!resposta.ok) throw new Error("Falha na geocodificação");
        const dados = await resposta.json() as Array<{ lat: string; lon: string }>;
        const primeiro = dados[0];
        if (primeiro) {
          const lat = Number(primeiro.lat);
          const lng = Number(primeiro.lon);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            destinoAtual.lat = lat;
            destinoAtual.lng = lng;
          }
        }
      }
      const leaflet = await ensureLeaflet();
      setDestinoGeocodificado(destinoAtual);
      iniciarLeaflet(leaflet, destinoAtual);
      if (mapaLeaflet.current) {
        setMapaVisivel(true);
        window.setTimeout(() => mapaLeaflet.current?.invalidateSize(), 100);
      }
    } catch {
      window.open(
        `https://www.openstreetmap.org/?mlat=${destinoAtual.lat}&mlon=${destinoAtual.lng}#map=17/${destinoAtual.lat}/${destinoAtual.lng}`,
        "_blank",
        "noopener,noreferrer",
      );
    }
  }

  const destinoLink = destinoGeocodificado ?? destino;
  const destParam =
    endereco && (!destinoLink.lat || !destinoLink.lng)
      ? encodeURIComponent(endereco)
      : `${destinoLink.lat},${destinoLink.lng}`;
  const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${destParam}`;
  const wazeUrl = `https://www.waze.com/ul?ll=${destParam}&navigate=yes`;

  return (
    <div className="relative">
      <BotaoNav onClick={() => setAberto((abertoAtual) => !abertoAtual)}>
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
            onClick={() => salvarPadrao({
              mapaFast: !padrao.mapaFast,
              google: !padrao.google,
              waze: !padrao.waze,
            })}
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
