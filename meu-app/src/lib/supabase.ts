// Cliente Supabase via PostgREST REST (server-side).
// Usa a chave publishable — funciona com as políticas RLS do seu projeto.
// Só deve ser usado em Server Components e API Routes (nunca no navegador).

export async function supabaseGet(table: string, params = "select=*"): Promise<any[]> {
  const url = `${process.env.SUPABASE_URL}/${table}?${params}`;
  const key = process.env.SUPABASE_ANON_KEY!;

  const resp = await fetch(url, {
    method: "GET",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "Prefer": "count=exact",
    },
    cache: "no-store",
  });

  if (!resp.ok) {
    throw new Error(`Supabase GET ${table}: HTTP ${resp.status}`);
  }
  return (await resp.json()) as any[];
}
