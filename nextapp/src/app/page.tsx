import Link from "next/link";

export default function Home() {
  return (
    <main className="rel">
      <h1>FAST Serviços <small>painel (teste)</small></h1>
      <p>Painel em Next.js, ligado ao mesmo Supabase do app. Só leitura.</p>
      <p><Link href="/relatorio">Abrir relatório de rotas →</Link></p>
    </main>
  );
}
