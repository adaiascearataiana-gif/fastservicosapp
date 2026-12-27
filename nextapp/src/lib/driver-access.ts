import type { TenantContext } from "./tenant-context.ts";

export type DriverLinkStatus = "active" | "suspended" | "removed";
export type DriverApprovalStatus = "pending" | "approved" | "rejected" | "suspended";

export interface DriverTenantLink {
  readonly tenantId: string;
  readonly authUserId: string;
  readonly driverId: number;
  readonly status: DriverLinkStatus;
  readonly approvalStatus: DriverApprovalStatus;
}

export type DriverAccessResult =
  | { readonly ok: true; readonly driverId: number; readonly tenantId: string; readonly authUserId: string }
  | { readonly ok: false; readonly reason:
      | "tenant_context_required"
      | "identity_mismatch"
      | "driver_link_not_found"
      | "driver_link_inactive"
      | "driver_not_approved"
      | "invalid_driver_id"
    };

/**
 * Resolve o vínculo operacional do motorista somente após a resolução do tenant.
 * O link deve vir de repositório server-side filtrado por authUserId + tenantId.
 * Nunca use tenantId/authUserId/driverId fornecidos pelo navegador como autoridade.
 */
export function resolveDriverAccess(input: {
  readonly context: TenantContext | null | undefined;
  readonly authenticatedUserId: string | null | undefined;
  readonly link: DriverTenantLink | null | undefined;
}): DriverAccessResult {
  const context = input.context;
  const userId = input.authenticatedUserId?.trim() ?? "";
  if (!context || context.tenant.status !== "active" || context.membership.status !== "active") {
    return { ok: false, reason: "tenant_context_required" };
  }
  if (!userId || userId !== context.userId || context.membership.userId !== userId ||
      context.membership.tenantId !== context.tenant.id) {
    return { ok: false, reason: "identity_mismatch" };
  }
  const link = input.link;
  if (!link || link.authUserId !== userId || link.tenantId !== context.tenant.id) {
    return { ok: false, reason: "driver_link_not_found" };
  }
  if (link.status !== "active") return { ok: false, reason: "driver_link_inactive" };
  if (link.approvalStatus !== "approved") return { ok: false, reason: "driver_not_approved" };
  if (!Number.isSafeInteger(link.driverId) || link.driverId <= 0) {
    return { ok: false, reason: "invalid_driver_id" };
  }
  return {
    ok: true,
    driverId: link.driverId,
    tenantId: context.tenant.id,
    authUserId: userId,
  };
}
