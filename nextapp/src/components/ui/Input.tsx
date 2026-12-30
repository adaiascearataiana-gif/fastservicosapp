import { type InputHTMLAttributes, type ReactNode } from "react";

/** Input padronizado: borda, foco com anel azul, rótulo. */
export function Input({
  label,
  className = "",
  containerClassName = "",
  children,
  ...props
}: {
  label?: ReactNode;
  containerClassName?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`block ${containerClassName}`}>
      {label ? (
        <span className="mb-1.5 block text-sm font-medium text-neutral-700">{label}</span>
      ) : null}
      <input
        className={`w-full rounded-lg border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-neutral-900 shadow-xs outline-none transition-colors placeholder:text-neutral-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 ${className}`}
        {...props}
      />
    </label>
  );
}
