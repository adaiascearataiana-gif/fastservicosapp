import type { TenantContext } from "./tenant-context.ts";
import type { DriverAccessResult } from "./driver-access.ts";

export type DriverRouteStatus = "pending" | "in_progress" | "completed" | "cancelled";
export type DriverRouteOperation = "view" | "arrive" | "upload_photo" | "complete";

export interface DriverRouteAssignment {
  readonly routeId: string | number;
  readonly tenantId: string;
  readonly driverId: number;
  readonly status: DriverRouteStatus;
}

export type DriverRouteAccessResult =
  | { readonly ok: true; readonly routeId: string | number; readonly tenantId: string; readonly driverId: number; readonly operation: DriverRouteOperation }
  | { readonly ok: false; readonly reason:
      | "driver_access_required"
      | "tenant_context_mismatch"
      | "route_not_found"
      | "route_not_assigned"
      | "route_not_operable"
    };

/**
 * Autoriza uma operação sobre uma rota individual após validar identidade,
 * membership e vínculo ativo/aprovado do motorista. A atribuição deve vir de
 * repositório server-side filtrado por tenant_id + route_id.
 */
export function resolveDriverRouteAccess(input: {
  readonly context: TenantContext | null | undefined;
  readonly driver: DriverAccessResult;
  readonly route: DriverRouteAssignment | null | undefined;
  readonly requestedRouteId: string | number | null | undefined;
  readonly operation: DriverRouteOperation;
}): DriverRouteAccessResult {
  if (!input.driver.ok) return { ok: false, reason: "driver_access_required" };
  const context = input.context;
  if (!context || context.tenant.status !== "active" ||
      context.membership.status !== "active" ||
      context.membership.tenantId !== context.tenant.id ||
      context.membership.userId !== context.userId ||
      context.tenant.id !== input.driver.tenantId ||
      context.userId !== input.driver.authUserId) {
    return { ok: false, reason: "tenant_context_mismatch" };
  }
  const route = input.route;
  if (!route || String(route.routeId) !== String(input.requestedRouteId) ||
      route.tenantId !== context.tenant.id) {
    return { ok: false, reason: "route_not_found" };
  }
  if (route.driverId !== input.driver.driverId) {
    return { ok: false, reason: "route_not_assigned" };
  }
  if (route.status === "cancelled" || route.status === "completed") {
    return { ok: false, reason: "route_not_operable" };
  }
  if (input.operation === "complete" && route.status !== "in_progress") {
    return { ok: false, reason: "route_not_operable" };
  }
  return {
    ok: true,
    routeId: route.routeId,
    tenantId: context.tenant.id,
    driverId: input.driver.driverId,
    operation: input.operation,
  };
}
