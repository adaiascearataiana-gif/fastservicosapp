import type { DriverRouteAccessResult } from "./driver-route-access.ts";

export type DriverDeliveryItemOperation = "view" | "arrive" | "upload_photo" | "complete";

export interface DriverDeliveryItem {
  readonly itemId: string | number;
  readonly tenantId: string;
  readonly routeId: string | number;
  readonly driverId: number;
  readonly status: "pending" | "in_progress" | "completed" | "cancelled";
}

export type DriverDeliveryItemAccessResult =
  | { readonly ok: true; readonly itemId: string | number; readonly tenantId: string; readonly routeId: string | number; readonly driverId: number; readonly operation: DriverDeliveryItemOperation }
  | { readonly ok: false; readonly reason:
      | "route_access_required"
      | "item_not_found"
      | "item_scope_mismatch"
      | "item_not_operable"
      | "route_operation_mismatch"
    };

/**
 * Autoriza item individual usando uma autorização de rota já resolvida
 * server-side. O item deve ser carregado por tenant_id + route_id + item_id.
 * IDs recebidos do browser servem apenas para localizar o registro; nunca
 * substituem a atribuição e o escopo retornados pelo repositório confiável.
 */
export function resolveDriverDeliveryItemAccess(input: {
  readonly routeAccess: DriverRouteAccessResult;
  readonly item: DriverDeliveryItem | null | undefined;
  readonly requestedItemId: string | number | null | undefined;
  readonly operation: DriverDeliveryItemOperation;
}): DriverDeliveryItemAccessResult {
  const routeAccess = input.routeAccess;
  if (!routeAccess.ok) return { ok: false, reason: "route_access_required" };

  const item = input.item;
  if (!item || String(item.itemId) !== String(input.requestedItemId)) {
    return { ok: false, reason: "item_not_found" };
  }
  if (item.tenantId !== routeAccess.tenantId ||
      String(item.routeId) !== String(routeAccess.routeId) ||
      item.driverId !== routeAccess.driverId) {
    return { ok: false, reason: "item_scope_mismatch" };
  }

  const expectedRouteOperation = input.operation === "view" ? "view" : input.operation;
  if (routeAccess.operation !== expectedRouteOperation) {
    return { ok: false, reason: "route_operation_mismatch" };
  }

  if (item.status === "cancelled" || item.status === "completed") {
    return { ok: false, reason: "item_not_operable" };
  }
  if (input.operation === "complete" && item.status !== "in_progress") {
    return { ok: false, reason: "item_not_operable" };
  }

  return {
    ok: true,
    itemId: item.itemId,
    tenantId: routeAccess.tenantId,
    routeId: routeAccess.routeId,
    driverId: routeAccess.driverId,
    operation: input.operation,
  };
}
