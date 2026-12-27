import "server-only";

import { createSupabaseTenantRepository } from "./tenant-supabase-repository.ts";

/**
 * Cria o repositório para uso em Server Components, Route Handlers e Server Actions.
 * O token deve vir exclusivamente do cookie HttpOnly após validação da sessão Auth.
 */
export function tenantRepositoryForSession(accessToken: string) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_KEY;
  if (!supabaseUrl || !publishableKey) {
    throw new Error("Variáveis SUPABASE_URL e SUPABASE_KEY são obrigatórias.");
  }
  return createSupabaseTenantRepository({
    supabaseUrl,
    publishableKey,
    accessToken,
  });
}
