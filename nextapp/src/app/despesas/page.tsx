import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Menu from "@/components/Menu";
import { EmptyState, ErrorState, LoadingState } from "@/components/StatusState";
import { listarDespesas, NaoAutorizado, POR_PAGINA, paginaSegura, validarAcessoSupabase } from "@/lib/supabase";

// Esta página depende de sessão e parâmetros da requisição; não deve ser pré-renderizada estaticamente.
export const instant = false;

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (d: string) => (d ? d.split("-").reverse().join("/") : "-");
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
type SP = Promise<Record<string, string | string[] | undefined>>;

async function Lista({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const f = { ini: um(sp.ini), fim: um(sp.fim), busca: um(sp.busca) };
  const pagina = paginaSegura(um(sp.p));
  const token = (await cookies()).get("fast_token")?.value;
  if (!token) redirect("/login");

  let d;
  try {
    await validarAcessoSupabase(token);
    d = await listarDespesas(token, f, pagina);
  } catch (e) {
    if (e instanceof NaoAutorizado) redirect("/login");
    return <ErrorState titulo="Não foi possível carregar as despesas" descricao="O serviço não conseguiu concluir a consulta. Tente novamente; se persistir, contate o administrador." />;
  }
  const paginas = Math.max(1, Math.ceil(d.total / POR_PAGINA));
  const link = (p: number) => {
    const q = new URLSearchParams();
    (Object.keys(f) as (keyof typeof f)[]).forEach((k) => f[k] && q.set(k, f[k]));
    q.set("p", String(p));
    return `/despesas?${q.toString()}`;
  };
  return (
    <>
      <div className="kpis">
        <div><span>Despesas</span><b>{d.total}</b></div>
        <div><span>Total filtrado</span><b>{brl(d.soma)}</b></div>
        <div><span>Média</span><b>{brl(d.total ? d.soma / d.total : 0)}</b></div>
      </div>
      <div className="tabela">
        <table>
          <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Local</th><th>Valor</th></tr></thead>
          <tbody>
            {d.linhas.length === 0 && <tr><td colSpan={5}><EmptyState titulo="Nenhuma despesa encontrada" descricao="Ajuste os filtros ou volte mais tarde para consultar novas despesas." /></td></tr>}
            {d.linhas.map((x) => (
              <tr key={x.id}>
                <td>{dataBR(x.data)}</td>
                <td><b>{x.descricao || "-"}</b></td>
                <td>{x.categoria || "-"}</td>
                <td>{x.local || "-"}</td>
                <td><b>{brl(Number(x.valor) || 0)}</b></td>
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
      <h1>Despesas <small>somente leitura</small></h1>
      <Menu />
      <form method="get" action="/despesas" className="filtros">
        <input name="busca" placeholder="Descrição, categoria ou local" aria-label="Buscar despesas" defaultValue={um(sp.busca)} />
        <label>De <input type="date" name="ini" aria-label="Data inicial" defaultValue={um(sp.ini)} /></label>
        <label>Até <input type="date" name="fim" aria-label="Data final" defaultValue={um(sp.fim)} /></label>
        <button type="submit">Filtrar</button>
        <Link href="/despesas">Limpar</Link>
      </form>
      <Suspense fallback={<LoadingState titulo="Carregando despesas" />}>
        <Lista searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
