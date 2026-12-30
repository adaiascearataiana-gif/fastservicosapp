import { type HTMLAttributes, type ReactNode } from "react";

/**
 * Card — superfície padrão: borda suave, sombra leve, cantos arredondados.
 * Pode ter título (header) e corpo.
 */
export function Card({
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`bg-white border border-neutral-200/80 rounded-xl shadow-soft ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  titulo,
  subtitulo,
  acao,
  className = "",
}: {
  titulo: ReactNode;
  subtitulo?: ReactNode;
  acao?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-start justify-between gap-4 px-5 pt-5 pb-4 ${className}`}>
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-neutral-900 truncate">{titulo}</h3>
        {subtitulo ? (
          <p className="mt-0.5 text-sm text-neutral-500">{subtitulo}</p>
        ) : null}
      </div>
      {acao ? <div className="shrink-0">{acao}</div> : null}
    </div>
  );
}
