/**
 * Contratos puros do contexto multiempresa FAST Log 4.0.
 * Este módulo não consulta banco, cookies, Auth ou APIs e não concede acesso sozinho.
 */

export type TenantStatus = "active" | "suspended" | "closed";
export type MembershipStatus = "active" | "invited" | "suspended" | "removed";
export type TenantRole = "owner" | "admin" | "manager" | "operator" | "viewer";
export type TenantModule =
  | "fast"
  | "rotas"
  | "despesas"
  | "clientes"
  | "motoristas"
  | "equipe"
  | "relatorios"
  | "configuracoes";
export type TenantAction = "view" | "create" | "update" | "delete" | "manage";

export interface TenantIdentity {
  readonly id: string;
  readonly status: TenantStatus;
}

export interface TenantMembership {
  readonly tenantId: string;
  readonly userId: string;
  readonly status: MembershipStatus;
  readonly role: TenantRole;
}

export interface TenantPermission {
  readonly module: TenantModule;
  readonly action: TenantAction;
}

export interface TenantContext {
  readonly tenant: TenantIdentity;
  readonly membership: TenantMembership;
  readonly userId: string;
}

/** Resultado fechado: ausência, inconsistência ou suspensão nunca liberam contexto. */
export type TenantContextResult =
  | { readonly ok: true; readonly context: TenantContext }
  | {
      readonly ok: false;
      readonly reason:
        | "invalid_identity"
        | "tenant_not_found"
        | "tenant_inactive"
        | "membership_not_found"
        | "membership_inactive"
        | "membership_mismatch";
    };

const nonEmpty = (value: string) => value.trim().length > 0;

export function resolveTenantContext(input: {
  userId: string | null | undefined;
  requestedTenantId: string | null | undefined;
  tenants: readonly TenantIdentity[];
  memberships: readonly TenantMembership[];
}): TenantContextResult {
  const userId = input.userId?.trim() ?? "";
  const tenantId = input.requestedTenantId?.trim() ?? "";
  if (!nonEmpty(userId) || !nonEmpty(tenantId)) {
    return { ok: false, reason: "invalid_identity" };
  }

  const tenant = input.tenants.find((item) => item.id === tenantId);
  if (!tenant) return { ok: false, reason: "tenant_not_found" };
  if (tenant.status !== "active") return { ok: false, reason: "tenant_inactive" };

  const membership = input.memberships.find(
    (item) => item.tenantId === tenantId && item.userId === userId,
  );
  if (!membership) return { ok: false, reason: "membership_not_found" };
  if (membership.status !== "active") {
    return { ok: false, reason: "membership_inactive" };
  }
  if (membership.tenantId !== tenant.id || membership.userId !== userId) {
    return { ok: false, reason: "membership_mismatch" };
  }

  return {
    ok: true,
    context: { tenant, membership, userId },
  };
}

/**
 * Confere permissões explícitas já carregadas de fonte confiável.
 * Não infere permissões apenas pelo nome do papel.
 */
export function hasTenantPermission(
  context: TenantContext | null | undefined,
  permissions: readonly TenantPermission[],
  module: TenantModule,
  action: TenantAction,
): boolean {
  if (!context) return false;
  if (context.tenant.status !== "active" || context.membership.status !== "active") {
    return false;
  }
  if (
    context.membership.tenantId !== context.tenant.id ||
    context.membership.userId !== context.userId
  ) {
    return false;
  }
  return permissions.some(
    (permission) => permission.module === module && permission.action === action,
  );
}
