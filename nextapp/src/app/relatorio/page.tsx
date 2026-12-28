import { Suspense } from "react";
import Link from "next/link";
import Menu from "@/components/Menu";
import { EmptyState, ErrorState, LoadingState } from "@/components/StatusState";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  listarRotas,
  totais,
  POR_PAGINA,
  paginaSegura,
  NaoAutorizado,
  validarAcessoSupabase,
  type Filtros,
} from "@/lib/supabase";

// Esta página depende de sessão e parâmetros da requisição; não deve ser pré-renderizada estaticamente.
export const instant = false;

const brl = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (d: string) => (d ? d.split("-").reverse().join("/") : "-");
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Relatorio({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const f: Filtros = {
    cliente: um(sp.cliente),
    status: um(sp.status),
    exec: um(sp.exec),
    ini: um(sp.ini),
    fim: um(sp.fim),
  };
  const pagina = paginaSegura(um(sp.p));

  const token = (await cookies()).get("fast_token")?.value;
  if (!token) redirect("/login");

  let dados;
  try {
    await validarAcessoSupabase(token);
    const [lista, soma] = await Promise.all([
      listarRotas(token, f, pagina),
      totais(token, f),
    ]);
    dados = { ...lista, ...soma };
  } catch (e) {
    if (e instanceof NaoAutorizado) redirect("/login");
    return (
      <ErrorState
        titulo="Não foi possível carregar o relatório"
        descricao="O serviço não conseguiu concluir a consulta. Tente novamente; se persistir, contate o administrador."
      />
    );
  }

  const paginas = Math.max(1, Math.ceil(dados.total / POR_PAGINA));
  const link = (p: number) => {
    const q = new URLSearchParams();
    (Object.keys(f) as (keyof Filtros)[]).forEach((k) => f[k] && q.set(k, f[k]));
    q.set("p", String(p));
    return `/relatorio?${q.toString()}`;
  };

  return (
    <>
      <div className="kpis">
        <div><span>Rotas</span><b>{dados.total}</b></div>
        <div><span>Recebido</span><b>{brl(dados.recebido)}</b></div>
        <div><span>Pendente</span><b>{brl(dados.pendente)}</b></div>
      </div>

      <div className="tabela">
        <table>
          <thead>
            <tr>
              <th>Data</th><th>Cliente</th><th>Origem</th><th>Destino</th>
              <th>Pagamento</th><th>Valor</th><th>Execução</th>
            </tr>
          </thead>
          <tbody>
            {dados.linhas.length === 0 && (
              <tr><td colSpan={7}><EmptyState titulo="Nenhuma rota encontrada" descricao="Ajuste os filtros ou volte mais tarde para consultar novas rotas." /></td></tr>
            )}
            {dados.linhas.map((r) => (
              <tr key={r.id}>
                <td>{dataBR(r.data)}</td>
                <td><b>{r.cliente || "-"}</b></td>
                <td>{r.origem || "-"}</td>
                <td>{r.destino || "-"}</td>
                <td>
                  {r.pagamento || "-"}
                  <small className={r.status === "Recebido" ? "ok" : "pend"}>
                    {r.status || "Pendente"}
                  </small>
                </td>
                <td><b>{brl(Number(r.valor) || 0)}</b></td>
                <td>
                  <span className={r.statusexecucao === "CONCLUÍDA" ? "tag done" : "tag rota"}>
                    {r.statusexecucao || "EM ROTA"}
                  </span>
                </td>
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
      <h1>Relatório de rotas <small>somente leitura</small></h1>
      <Menu />
      <form method="get" action="/relatorio" className="filtros">
        <input name="cliente" placeholder="Cliente" aria-label="Filtrar por cliente" defaultValue={um(sp.cliente)} />
        <select name="status" aria-label="Filtrar por situação do pagamento" defaultValue={um(sp.status)}>
          <option value="">Pagamento: todos</option>
          <option value="Pendente">Pendente</option>
          <option value="Recebido">Recebido</option>
        </select>
        <select name="exec" aria-label="Filtrar por situação da rota" defaultValue={um(sp.exec)}>
          <option value="">Execução: todas</option>
          <option value="EM ROTA">Em rota</option>
          <option value="CONCLUÍDA">Concluída</option>
        </select>
        <label>De <input type="date" name="ini" aria-label="Data inicial" defaultValue={um(sp.ini)} /></label>
        <label>Até <input type="date" name="fim" aria-label="Data final" defaultValue={um(sp.fim)} /></label>
        <button type="submit">Filtrar</button>
        <Link href="/relatorio">Limpar</Link>
        <Link href="/pendentes">Pendentes</Link>
      </form>
      <Suspense fallback={<LoadingState titulo="Carregando relatório" />}>
        <Relatorio searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
