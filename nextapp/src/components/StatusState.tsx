import type { ReactNode } from "react";

type EstadoProps = {
  titulo: string;
  descricao?: string;
  acao?: ReactNode;
};

function Estado({
  titulo,
  descricao,
  acao,
  role = "status",
}: EstadoProps & { role?: "status" | "alert" }) {
  return (
    <section className="fast-state" role={role} aria-live={role === "alert" ? "assertive" : "polite"}>
      <span className="fast-state-mark" aria-hidden="true" />
      <div className="fast-state-copy">
        <strong>{titulo}</strong>
        {descricao ? <p>{descricao}</p> : null}
        {acao ? <div className="fast-state-action">{acao}</div> : null}
      </div>
    </section>
  );
}

export function LoadingState({ titulo = "Carregando", descricao }: Partial<EstadoProps>) {
  return <Estado titulo={titulo} descricao={descricao ?? "Aguarde enquanto buscamos as informações."} />;
}

export function EmptyState({ titulo = "Nenhum registro encontrado", descricao, acao }: Partial<EstadoProps>) {
  return <Estado titulo={titulo} descricao={descricao ?? "Quando houver informações disponíveis, elas aparecerão aqui."} acao={acao} />;
}

export function ErrorState({ titulo = "Não foi possível concluir", descricao, acao }: Partial<EstadoProps>) {
  return <Estado role="alert" titulo={titulo} descricao={descricao ?? "Tente novamente. Se o problema continuar, procure o administrador."} acao={acao} />;
}

export function OfflineState({ titulo = "Sem conexão", descricao, acao }: Partial<EstadoProps>) {
  return <Estado titulo={titulo} descricao={descricao ?? "Confira sua conexão. Nenhuma alteração foi confirmada pelo servidor."} acao={acao} />;
}

export function SuccessState({ titulo = "Alteração confirmada", descricao, acao }: Partial<EstadoProps>) {
  return <Estado titulo={titulo} descricao={descricao ?? "A operação foi confirmada."} acao={acao} />;
}
