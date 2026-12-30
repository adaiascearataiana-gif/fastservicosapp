import type { TenantIdentity, TenantMembership } from "./tenant-context.ts";
import type { TenantRepository } from "./tenant-service.ts";

type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

type RepositoryOptions = {
  supabaseUrl: string;
  publishableKey: string;
  accessToken: string;
  fetchImpl?: FetchLike;
};

const TENANT_STATUSES = new Set(["active", "suspended", "closed"]);
const MEMBERSHIP_STATUSES = new Set(["active", "invited", "suspended", "removed"]);
const TENANT_ROLES = new Set(["owner", "admin", "manager", "operator", "viewer"]);

function requiredText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * A URL do projeto vem exclusivamente da configuração do servidor.
 * Ainda assim, rejeitamos esquemas inseguros, credenciais e caminhos
 * inesperados para impedir que uma configuração incorreta direcione
 * tokens de sessão para um destino não-Supabase.
 */
function validatedSupabaseOrigin(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("URL do Supabase inválida.");
  }
  const localHttp =
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  if (
    (parsed.protocol !== "https:" && !localHttp) ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password ||
    (parsed.pathname !== "/" && parsed.pathname !== "") ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error("URL do Supabase deve ser a origem HTTPS de um projeto.");
  }
  return parsed.origin;
}

function endpoint(base: string, table: string, filters: Record<string, string>) {
  const url = new URL(`/rest/v1/${table}`, base);
  for (const [key, value] of Object.entries(filters)) url.searchParams.set(key, value);
  url.searchParams.set("select", table === "tenants" ? "id,status" : "tenant_id,user_id,status,role");
  url.searchParams.set("limit", "2");
  return url.toString();
}

/**
 * Repositório PostgREST restrito ao token do usuário autenticado.
 * Não usa service_role nem aceita user_id vindo de body/query.
 *
 * Contrato de schema esperado (ainda não provisionado neste repositório):
 * tenants(id uuid, status text)
 * tenant_memberships(tenant_id uuid, user_id uuid, status text, role text)
 */
export function createSupabaseTenantRepository(options: RepositoryOptions): TenantRepository {
  const base = requiredText(options.supabaseUrl);
  const key = requiredText(options.publishableKey);
  const token = requiredText(options.accessToken);
  if (!base || !key || !token) throw new Error("Configuração de sessão Supabase incompleta.");

  // Captura valores já validados em constantes não anuláveis para uso nas closures.
  const supabaseBase: string = validatedSupabaseOrigin(base);
  const anonKey: string = key;
  const bearerToken: string = token;
  const fetcher = options.fetchImpl ?? fetch;

  async function rows(table: "tenants" | "tenant_memberships", filters: Record<string, string>) {
    const response = await fetcher(endpoint(supabaseBase, table, filters), {
      method: "GET",
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${bearerToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Falha ao consultar ${table}: HTTP ${response.status}`);
    const value: unknown = await response.json();
    if (!Array.isArray(value)) throw new Error(`Resposta inválida de ${table}.`);
    if (value.length > 1) throw new Error(`Resultado ambíguo em ${table}.`);
    return value as Record<string, unknown>[];
  }

  return {
    async findTenantById(tenantId: string): Promise<TenantIdentity | null> {
      const id = requiredText(tenantId);
      if (!id) return null;
      const result = await rows("tenants", { id: `eq.${id}` });
      if (!result.length) return null;
      const status = requiredText(result[0].status);
      const returnedId = requiredText(result[0].id);
      if (returnedId !== id || !status || !TENANT_STATUSES.has(status)) {
        throw new Error("Registro de tenant inválido ou inconsistente.");
      }
      return { id: returnedId, status: status as TenantIdentity["status"] };
    },

    async findMembership(userId: string, tenantId: string): Promise<TenantMembership | null> {
      const user = requiredText(userId);
      const tenant = requiredText(tenantId);
      if (!user || !tenant) return null;
      const result = await rows("tenant_memberships", {
        user_id: `eq.${user}`,
        tenant_id: `eq.${tenant}`,
      });
      if (!result.length) return null;
      const row = result[0];
      const returnedUser = requiredText(row.user_id);
      const returnedTenant = requiredText(row.tenant_id);
      const status = requiredText(row.status);
      const role = requiredText(row.role);
      if (
        returnedUser !== user ||
        returnedTenant !== tenant ||
        !status ||
        !MEMBERSHIP_STATUSES.has(status) ||
        !role ||
        !TENANT_ROLES.has(role)
      ) {
        throw new Error("Registro de membership inválido ou inconsistente.");
      }
      return {
        userId: returnedUser,
        tenantId: returnedTenant,
        status: status as TenantMembership["status"],
        role: role as TenantMembership["role"],
      };
    },
  };
}
