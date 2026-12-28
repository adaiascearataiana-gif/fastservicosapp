import { Suspense } from "react";
import Link from "next/link";
import Menu from "@/components/Menu";
import { EmptyState, ErrorState, LoadingState } from "@/components/StatusState";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { listarPendentes, NaoAutorizado, validarAcessoSupabase, type Rota } from "@/lib/supabase";

const brl = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (d: string) => (d ? d.split("-").reverse().join("/") : "sem data");

async function Pendentes() {
  const token = (await cookies()).get("fast_token")?.value;
  if (!token) redirect("/login");

  let rotas: Rota[];
  try {
    await validarAcessoSupabase(token);
    rotas = await listarPendentes(token);
  } catch (e) {
    if (e instanceof NaoAutorizado) redirect("/login");
    return <ErrorState titulo="Não foi possível carregar as rotas pendentes" descricao="O serviço não conseguiu concluir a consulta. Tente novamente; se persistir, contate o administrador." />;
  }

  const porDia = new Map<string, Rota[]>();
  for (const r of rotas) {
    const d = r.data || "";
    porDia.set(d, [...(porDia.get(d) ?? []), r]);
  }
  const dias = [...porDia.keys()].sort();
  const totalValor = rotas.reduce((s, r) => s + (Number(r.valor) || 0), 0);
  const aReceber = rotas
    .filter((r) => r.status !== "Recebido")
    .reduce((s, r) => s + (Number(r.valor) || 0), 0);

  return (
    <>
      <div className="kpis">
        <div><span>Pendentes</span><b>{rotas.length}</b></div>
        <div><span>Valor das pendentes</span><b>{brl(totalValor)}</b></div>
        <div><span>A receber</span><b>{brl(aReceber)}</b></div>
      </div>
      {dias.length === 0 && <EmptyState titulo="Nenhuma rota pendente" descricao="Todas as rotas consultadas estão em dia. Novas pendências aparecerão aqui." />}
      {dias.map((d) => (
        <section key={d} className="dia">
          <h2>{dataBR(d)} <small>{porDia.get(d)!.length} rota(s)</small></h2>
          <div className="tabela">
            <table>
              <tbody>
                {porDia.get(d)!.map((r) => (
                  <tr key={r.id}>
                    <td><b>{r.cliente || "-"}</b></td>
                    <td>{r.origem || "-"}</td>
                    <td>{r.destino || "-"}</td>
                    <td>
                      {brl(Number(r.valor) || 0)}
                      <small className={r.status === "Recebido" ? "ok" : "pend"}>
                        {r.status || "Pendente"}
                      </small>
                    </td>
                    <td><span className="tag rota">{r.statusexecucao || "(vazio)"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}

export default function Page() {
  return (
    <main className="rel">
      <h1>Rotas pendentes <small>na nuvem · somente leitura</small></h1>
      <Menu />
      <p><Link href="/relatorio">← Relatório</Link></p>
      <Suspense fallback={<LoadingState titulo="Carregando rotas pendentes" />}>
        <Pendentes />
      </Suspense>
    </main>
  );
}
