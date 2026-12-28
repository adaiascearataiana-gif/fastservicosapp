"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/relatorio", label: "Visão geral", short: "Início", icon: "⌂" },
  { href: "/pendentes", label: "Rotas pendentes", short: "Pendentes", icon: "⇢" },
  { href: "/despesas", label: "Despesas", short: "Despesas", icon: "▤" },
  { href: "/clientes", label: "Clientes", short: "Clientes", icon: "♙" },
];

export default function Menu() {
  const pathname = usePathname();
  return (
    <div className="fast-shell">
      <aside className="fast-sidebar" aria-label="Navegação principal">
        <Link className="fast-brand" href="/relatorio" aria-label="FAST Log - início">
          <span className="fast-brand-mark">F</span>
          <span className="fast-brand-copy"><strong>FAST Log</strong><small>GESTÃO LOGÍSTICA</small></span>
          <span className="fast-version">4.0</span>
        </Link>
        <div className="fast-nav-label">OPERAÇÃO</div>
        <nav className="fast-nav">
          {links.map((item) => {
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} className={active ? "fast-nav-link active" : "fast-nav-link"} aria-current={active ? "page" : undefined}>
                <span className="fast-nav-icon" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                {active && <span className="fast-nav-indicator" />}
              </Link>
            );
          })}
        </nav>
        <div className="fast-sidebar-bottom">
          <div className="fast-online"><span /> Conexão protegida</div>
          <form action="/sair" method="post">
            <button className="fast-logout" type="submit"><span aria-hidden="true">↪</span> Encerrar sessão</button>
          </form>
        </div>
      </aside>
      <div className="fast-mobile-brand">
        <Link className="fast-brand" href="/relatorio">
          <span className="fast-brand-mark">F</span>
          <span className="fast-brand-copy"><strong>FAST Log</strong><small>GESTÃO LOGÍSTICA</small></span>
          <span className="fast-version">4.0</span>
        </Link>
        <span className="fast-mobile-secure"><span /> Seguro</span>
      </div>
      <nav className="fast-mobile-nav" aria-label="Navegação inferior">
        {links.map((item) => (
          <Link key={item.href} href={item.href} className={pathname === item.href ? "fast-mobile-link active" : "fast-mobile-link"} aria-current={pathname === item.href ? "page" : undefined}>
            <span aria-hidden="true">{item.icon}</span><small>{item.short}</small>
          </Link>
        ))}
      </nav>
    </div>
  );
}
