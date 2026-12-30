"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Navigation, Globe, X, Check, Compass } from "lucide-react";

type Ponto = { lat: number; lng: number; nome?: string };

type Opcoes = {
  mapaFast: boolean;
  google: boolean;
  waze: boolean;
};

const STORAGE_KEY = "fast_nav_padrao_v1";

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
  const mapaRef = useRef<HTMLDivElement>(null);
  const mapaLeaflet = useRef<any>(null);

  useEffect(() => {
    try {
      const salvo = localStorage.getItem(STORAGE_KEY);
      if (salvo) setPadrao(JSON.parse(salvo));
    } catch {}
  }, []);

  function salvarPadrao(p: Opcoes) {
    setPadrao(p);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    } catch {}
  }

  function openMapaFast() {
    setAberto(false);
    if (mapaLeaflet.current || !mapaRef.current) return;
    iniciarLeaflet();
  }

  function iniciarLeaflet() {
    const L = (window as any).L;
    if (!L || !mapaRef.current) return;
    const start = origem ?? { lat: -3.73, lng: -38.54 };
    const mapa = L.map(mapaRef.current, { zoomControl: true }).setView([destino.lat, destino.lng], 15);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(mapa);

    L.marker([start.lat, start.lng], { title: "Origem" }).addTo(mapa).bindPopup("Origem");
    L.marker([destino.lat, destino.lng], { title: "Destino" })
      .addTo(mapa)
      .bindPopup(destino.nome ?? "Destino");

    if ((window as any).L.Routing) {
      (window as any).L.Routing.default.route(
        [
          { latLng: [start.lat, start.lng] },
          { latLng: [destino.lat, destino.lng] },
        ],
        (res: any) => {
          if (res && res.routes && res.routes[0]) {
            const coords = res.routes[0].coordinates.map((c: any) => [c[1], c[0]]);
            L.polyline(coords, { color: "#2563eb", weight: 5, opacity: 0.7 }).addTo(mapa);
            mapa.fitBounds(coords, { padding: [40, 40] });
          }
        },
      );
    } else {
      // Fallback: linha reta entre origem e destino.
      L.polyline([
        [start.lat, start.lng],
        [destino.lat, destino.lng],
      ], { color: "#2563eb", weight: 4, dashArray: "8 8" }).addTo(mapa);
    }

    mapaLeaflet.current = mapa;
    setTimeout(() => mapa.invalidateSize(), 100);
  }

  // Garante o Leaflet carregado antes de abrir.
  async function ensureLeaflet(): Promise<void> {
    if ((window as any).L) return;
    await new Promise<void>((resolve, rejeita) => {
      const s = document.createElement("script");
      s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      s.onload = () => resolve();
      s.onerror = () => rejeita(new Error("Leaflet"));
      document.head.appendChild(s);
    });
    if (!(window as any).L.Routing) {
      await new Promise<void>((resolve, rejeita) => {
        const s = document.createElement("script");
        s.src = "https://unpkg.com/leaflet-routing-machine@3.2.12/dist/leaflet-routing-machine.js";
        s.onload = () => resolve();
        s.onerror = () => resolve(); // não fatal
        document.head.appendChild(s);
      });
    }
  }

  async function openMapaFastAsync() {
    setAberto(false);
    try {
      if (endereco && (!destino.lat || !destino.lng)) {
        // Geocodificação Nominatim (no navegador do usuário).
        const r = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(endereco)}`,
        );
        const dados = await r.json();
        if (dados && dados[0]) {
          destino.lat = Number(dados[0].lat);
          destino.lng = Number(dados[0].lon);
        }
      }
      await ensureLeaflet();
      iniciarLeaflet();
    } catch {
      window.open(
        `https://www.openstreetmap.org/?mlat=${destino.lat}&mlon=${destino.lng}#map=17/${destino.lat}/${destino.lng}`,
        "_blank",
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
          mapaLeaflet.current ? "mt-3 h-72 w-full" : "mt-0 h-0 w-0 border-0"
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
