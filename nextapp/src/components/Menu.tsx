import Link from "next/link";

export default function Menu() {
  return (
    <nav className="menu">
      <Link href="/relatorio">Relatório</Link>
      <Link href="/pendentes">Pendentes</Link>
      <Link href="/despesas">Despesas</Link>
      <Link href="/clientes">Clientes</Link>
      <form action="/sair" method="post">
        <button type="submit">Sair</button>
      </form>
    </nav>
  );
}
