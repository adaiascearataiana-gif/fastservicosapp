import {
  resolveTenantContext,
  type MembershipStatus,
  type TenantContextResult,
  type TenantIdentity,
  type TenantMembership,
} from "./tenant-context";

export interface TenantRepository {
  findTenantById(tenantId: string): Promise<TenantIdentity | null>;
  findMembership(userId: string, tenantId: string): Promise<TenantMembership | null>;
}

export type TenantServiceResult =
  | TenantContextResult
  | { readonly ok: false; readonly reason: "repository_error" };

/**
 * Resolve o vínculo usando somente o ID de usuário obtido de uma sessão
 * autenticada no servidor. Nunca passe userId recebido do body/query string.
 * A implementação do repositório deve filtrar membership por user_id E tenant_id.
 */
export async function resolveTenantContextForUser(input: {
  authenticatedUserId: string | null | undefined;
  requestedTenantId: string | null | undefined;
  repository: TenantRepository;
}): Promise<TenantServiceResult> {
  const userId = input.authenticatedUserId?.trim() ?? "";
  const tenantId = input.requestedTenantId?.trim() ?? "";

  if (!userId || !tenantId) {
    return resolveTenantContext({
      userId,
      requestedTenantId: tenantId,
      tenants: [],
      memberships: [],
    });
  }

  try {
    const tenant = await input.repository.findTenantById(tenantId);
    if (!tenant) {
      return { ok: false, reason: "tenant_not_found" };
    }

    if (tenant.status !== "active") {
      return { ok: false, reason: "tenant_inactive" };
    }

    const membership = await input.repository.findMembership(userId, tenantId);
    if (!membership) {
      return { ok: false, reason: "membership_not_found" };
    }

    return resolveTenantContext({
      userId,
      requestedTenantId: tenantId,
      tenants: [tenant],
      memberships: [membership],
    });
  } catch {
    // Falha de banco/rede nunca deve virar acesso liberado.
    return { ok: false, reason: "repository_error" };
  }
}
