"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Route,
  Wallet,
  Users,
  Motorbike,
  Settings,
  Truck,
  CircleUserRound,
  FileText,
  Map,
  BarChart3,
  Lock,
} from "lucide-react";

const navegacao = [
  { href: "/", label: "Início", icone: LayoutDashboard },
  { href: "/rotas", label: "Rotas do Dia", icone: Route },
  { href: "/pendentes", label: "Pendentes", icone: Truck },
  { href: "/clientes", label: "Clientes", icone: Users },
  { href: "/despesas", label: "Despesas", icone: Wallet },
  { href: "/motoristas", label: "Motoristas", icone: Motorbike },
  { href: "/recibos", label: "Recibos / PIX", icone: FileText },
  { href: "/rastreio", label: "Rastreio", icone: Map },
  { href: "/relatorios", label: "Relatórios", icone: BarChart3 },
  { href: "/configuracoes", label: "Configurações", icone: Settings },
];

const extras = [{ href: "/protegido", label: "Área Protegida", icone: Lock }];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-neutral-200 bg-white">
      {/* Marca */}
      <div className="flex items-center gap-3 px-5 h-16 border-b border-neutral-100">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white shadow-soft">
          <Truck size={20} strokeWidth={2.4} />
        </div>
        <div className="leading-tight">
          <span className="font-display text-lg font-extrabold tracking-tight text-neutral-900">FAST</span>
          <span className="block text-[11px] font-medium text-neutral-400">Serviços</span>
        </div>
      </div>

      {/* Navegação */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
          Menu
        </p>
        <ul className="flex flex-col gap-1">
          {navegacao.map((item) => {
            const ativo = pathname === item.href;
            const Icone = item.icone;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    ativo
                      ? "bg-brand-50 text-brand-700"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                  }`}
                >
                  <span
                    className={`grid h-8 w-8 place-items-center rounded-md transition-colors ${
                      ativo ? "bg-brand-600 text-white" : "bg-neutral-100 text-neutral-500 group-hover:bg-neutral-200"
                    }`}
                  >
                    <Icone size={18} strokeWidth={2.2} />
                  </span>
                  {item.label}
                  {ativo ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-600" /> : null}
                </Link>
              </li>
            );
          })}
        </ul>

        <p className="px-3 pb-2 pt-6 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
          Área Restrita
        </p>
        <ul className="flex flex-col gap-1">
          {extras.map((item) => {
            const ativo = pathname === item.href;
            const Icone = item.icone;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    ativo
                      ? "bg-brand-50 text-brand-700"
                      : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                  }`}
                >
                  <span
                    className={`grid h-8 w-8 place-items-center rounded-md transition-colors ${
                      ativo ? "bg-brand-600 text-white" : "bg-neutral-100 text-neutral-500 group-hover:bg-neutral-200"
                    }`}
                  >
                    <Icone size={18} strokeWidth={2.2} />
                  </span>
                  {item.label}
                  {ativo ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-brand-600" /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Usuário */}
      <div className="border-t border-neutral-100 p-4">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-accent-500 text-sm font-bold text-white">
            A
          </div>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold text-neutral-900">Adaías</p>
            <p className="truncate text-xs text-neutral-400">Administrador</p>
          </div>
          <CircleUserRound size={16} className="ml-auto text-neutral-300" />
        </div>
      </div>
    </aside>
  );
}
