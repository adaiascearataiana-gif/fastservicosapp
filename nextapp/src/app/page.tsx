import Link from "next/link";

export default function Home() {
  return (
    <main className="rel">
      <h1>FAST Serviços <small>painel (teste)</small></h1>
      <p>Painel em Next.js, ligado ao mesmo Supabase do app. Só leitura.</p>
      <p><Link href="/relatorio">Relatório de rotas →</Link></p>
      <p><Link href="/pendentes">Rotas pendentes →</Link></p>
      <p><Link href="/despesas">Despesas →</Link></p>
      <p><Link href="/clientes">Clientes →</Link></p>
    </main>
  );
}
