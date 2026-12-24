import { type ButtonHTMLAttributes, type ReactNode } from "react";

type Variante = "primary" | "secondary" | "ghost" | "outline" | "danger" | "accent";
type Tamanho = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98]";

const variantes: Record<Variante, string> = {
  primary:
    "bg-brand-600 text-white shadow-soft hover:bg-brand-700 hover:shadow-card",
  secondary:
    "bg-white text-neutral-700 border border-neutral-200 shadow-xs hover:bg-neutral-50 hover:border-neutral-300",
  ghost: "bg-transparent text-neutral-600 hover:bg-neutral-100",
  outline:
    "bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100 hover:border-brand-300",
  danger: "bg-danger text-white shadow-soft hover:brightness-95",
  accent: "bg-accent-500 text-white shadow-soft hover:bg-accent-600",
};

const tamanhos: Record<Tamanho, string> = {
  sm: "text-sm px-3 py-1.5",
  md: "text-sm px-4 py-2.5",
  lg: "text-base px-5 py-3",
};

export function Botao({
  variante = "primary",
  tamanho = "md",
  className = "",
  children,
  ...props
}: {
  variante?: Variante;
  tamanho?: Tamanho;
} & ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  return (
    <button
      className={`${base} ${variantes[variante]} ${tamanhos[tamanho]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
