import { Bell, Search, Truck } from "lucide-react";

export function Header({ titulo, subtitulo }: { titulo: string; subtitulo?: string }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-neutral-200 bg-white/80 px-4 md:px-8 backdrop-blur">
      {/* Título / navegação */}
      <div className="min-w-0 flex items-center gap-2.5">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 md:hidden">
          <Truck size={18} strokeWidth={2.4} />
        </div>
        <div className="min-w-0">
          <h1 className="truncate font-display text-lg font-bold text-neutral-900">{titulo}</h1>
          {subtitulo ? (
            <p className="hidden truncate text-xs text-neutral-400 sm:block">{subtitulo}</p>
          ) : null}
        </div>
      </div>

      <div className="ml-auto flex items-center gap-2">
        {/* Busca */}
        <div className="relative hidden sm:block">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
          />
          <input
            type="text"
            placeholder="Buscar..."
            className="w-56 rounded-lg border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-3 text-sm text-neutral-700 outline-none transition-colors placeholder:text-neutral-400 focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/30"
          />
        </div>

        {/* Notificações */}
        <button className="relative grid h-9 w-9 place-items-center rounded-lg border border-neutral-200 bg-white text-neutral-500 transition-colors hover:bg-neutral-50 hover:text-neutral-700">
          <Bell size={17} />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger ring-2 ring-white" />
        </button>
      </div>
    </header>
  );
}
