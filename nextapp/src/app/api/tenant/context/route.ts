import { cookies } from "next/headers";
import { handleTenantContextRequest } from "@/lib/tenant-context-handler";
import { tenantRepositoryForSession } from "@/lib/tenant-repository.server";

/**
 * Rota piloto somente de leitura.
 * Valida o access token no Supabase Auth antes de resolver tenant/membership.
 * Não consulta nem altera tabelas operacionais e não concede permissões de módulo.
 */
export async function GET(request: Request) {
  return handleTenantContextRequest(request, {
    getAccessToken: async () => (await cookies()).get("fast_token")?.value,
    supabaseUrl: process.env.SUPABASE_URL,
    publishableKey: process.env.SUPABASE_KEY,
    createRepository: tenantRepositoryForSession,
  });
}
