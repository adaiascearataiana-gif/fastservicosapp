import { type ReactNode } from "react";

type Tom = "neutral" | "brand" | "accent" | "success" | "warning" | "danger" | "info";

const tons: Record<Tom, string> = {
  neutral: "bg-neutral-100 text-neutral-600 border-neutral-200",
  brand: "bg-brand-50 text-brand-700 border-brand-100",
  accent: "bg-accent-50 text-accent-700 border-accent-100",
  success: "bg-success-soft text-success border-success-soft",
  warning: "bg-warning-soft text-warning border-warning-soft",
  danger: "bg-danger-soft text-danger border-danger-soft",
  info: "bg-info-soft text-info border-info-soft",
};

/** Badge — pequena etiqueta de status, com borda suave. */
export function Badge({
  tom = "neutral",
  className = "",
  children,
}: {
  tom?: Tom;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${tons[tom]} ${className}`}
    >
      {children}
    </span>
  );
}
