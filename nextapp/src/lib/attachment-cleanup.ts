import type { Anexo } from "@/components/ui/UploadAnexos";

/**
 * Call only after the parent record save has succeeded.
 * A failed object deletion is reported but never rolls back the saved record.
 */
export async function removerAnexosRemovidos(anteriores: Anexo[], atuais: Anexo[]) {
  const mantidos = new Set(atuais.map((item) => item.url));
  const removidos = anteriores.filter((item) => !mantidos.has(item.url));
  const falhas: string[] = [];
  for (const item of removidos) {
    try {
      const response = await fetch("/api/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: item.url }),
      });
      if (!response.ok) falhas.push(item.nome);
    } catch {
      falhas.push(item.nome);
    }
  }
  return falhas;
}
