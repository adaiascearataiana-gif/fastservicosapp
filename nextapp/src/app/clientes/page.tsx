import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Menu from "@/components/Menu";
import { EmptyState, ErrorState, LoadingState } from "@/components/StatusState";
import { listarClientes, NaoAutorizado, POR_PAGINA, paginaSegura, validarAcessoSupabase } from "@/lib/supabase";

// Esta página depende de sessão e parâmetros da requisição; não deve ser pré-renderizada estaticamente.
export const instant = false;

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
type SP = Promise<Record<string, string | string[] | undefined>>;

async function Lista({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const busca = um(sp.busca);
  const pagina = paginaSegura(um(sp.p));
  const token = (await cookies()).get("fast_token")?.value;
  if (!token) redirect("/login");

  let d;
  try {
    await validarAcessoSupabase(token);
    d = await listarClientes(token, busca, pagina);
  } catch (e) {
    if (e instanceof NaoAutorizado) redirect("/login");
    return <ErrorState titulo="Não foi possível carregar os clientes" descricao="O serviço não conseguiu concluir a consulta. Tente novamente; se persistir, contate o administrador." />;
  }
  const paginas = Math.max(1, Math.ceil(d.total / POR_PAGINA));
  const link = (p: number) =>
    `/clientes?${new URLSearchParams({ ...(busca ? { busca } : {}), p: String(p) }).toString()}`;
  return (
    <>
      <div className="kpis">
        <div><span>Clientes</span><b>{d.total}</b></div>
      </div>
      <div className="tabela">
        <table>
          <thead><tr><th>Nome</th><th>Telefone</th></tr></thead>
          <tbody>
            {d.linhas.length === 0 && <tr><td colSpan={2}><EmptyState titulo="Nenhum cliente encontrado" descricao="Ajuste a busca ou volte mais tarde para consultar novos clientes." /></td></tr>}
            {d.linhas.map((c) => (
              <tr key={String(c.id)}>
                <td><b>{c.nome || "-"}</b></td>
                <td>{c.telefone || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav className="pag">
        {pagina > 1 ? <Link href={link(pagina - 1)}>← Anterior</Link> : <span />}
        <span>Página {pagina} de {paginas}</span>
        {pagina < paginas ? <Link href={link(pagina + 1)}>Próxima →</Link> : <span />}
      </nav>
    </>
  );
}

export default async function Page({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return (
    <main className="rel">
      <h1>Clientes <small>somente leitura</small></h1>
      <Menu />
      <form method="get" action="/clientes" className="filtros">
        <input name="busca" placeholder="Nome do cliente" aria-label="Buscar clientes pelo nome" defaultValue={um(sp.busca)} />
        <button type="submit">Buscar</button>
        <Link href="/clientes">Limpar</Link>
      </form>
      <Suspense fallback={<LoadingState titulo="Carregando clientes" />}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
