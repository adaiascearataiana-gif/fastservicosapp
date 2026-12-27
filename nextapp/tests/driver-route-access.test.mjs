import test from "node:test";
import assert from "node:assert/strict";
import { resolveDriverRouteAccess } from "../src/lib/driver-route-access.ts";

const context = {
  tenant: { id: "empresa-a", status: "active" },
  membership: { tenantId: "empresa-a", userId: "auth-a", status: "active", role: "operator" },
  userId: "auth-a",
};
const driver = {
  ok: true,
  driverId: 42,
  tenantId: "empresa-a",
  authUserId: "auth-a",
};
const route = {
  routeId: 1001,
  tenantId: "empresa-a",
  driverId: 42,
  status: "in_progress",
};

test("permite visualizar e operar somente rota atribuída ao motorista", () => {
  for (const operation of ["view", "arrive", "upload_photo", "complete"]) {
    assert.deepEqual(resolveDriverRouteAccess({
      context, driver, route, requestedRouteId: 1001, operation,
    }), {
      ok: true, routeId: 1001, tenantId: "empresa-a", driverId: 42, operation,
    });
  }
});

test("nega motorista sem autorização prévia", () => {
  assert.deepEqual(resolveDriverRouteAccess({
    context, driver: { ok: false, reason: "driver_not_approved" },
    route, requestedRouteId: 1001, operation: "view",
  }), { ok: false, reason: "driver_access_required" });
});

test("nega contexto empresarial incompatível", () => {
  assert.deepEqual(resolveDriverRouteAccess({
    context: { ...context, tenant: { id: "empresa-b", status: "active" } },
    driver, route, requestedRouteId: 1001, operation: "view",
  }), { ok: false, reason: "tenant_context_mismatch" });
});

test("nega rota ausente, ID divergente ou de outra empresa", () => {
  assert.deepEqual(resolveDriverRouteAccess({
    context, driver, route: null, requestedRouteId: 1001, operation: "view",
  }), { ok: false, reason: "route_not_found" });
  assert.deepEqual(resolveDriverRouteAccess({
    context, driver, route, requestedRouteId: 1002, operation: "view",
  }), { ok: false, reason: "route_not_found" });
  assert.deepEqual(resolveDriverRouteAccess({
    context, driver, route: { ...route, tenantId: "empresa-b" },
    requestedRouteId: 1001, operation: "view",
  }), { ok: false, reason: "route_not_found" });
});

test("nega rota atribuída a outro motorista", () => {
  assert.deepEqual(resolveDriverRouteAccess({
    context, driver, route: { ...route, driverId: 99 },
    requestedRouteId: 1001, operation: "view",
  }), { ok: false, reason: "route_not_assigned" });
});

test("nega operação em rota concluída ou cancelada", () => {
  for (const status of ["completed", "cancelled"]) {
    assert.deepEqual(resolveDriverRouteAccess({
      context, driver, route: { ...route, status },
      requestedRouteId: 1001, operation: "view",
    }), { ok: false, reason: "route_not_operable" });
  }
});

test("só permite concluir rota em andamento", () => {
  assert.deepEqual(resolveDriverRouteAccess({
    context, driver, route: { ...route, status: "pending" },
    requestedRouteId: 1001, operation: "complete",
  }), { ok: false, reason: "route_not_operable" });
});

test("nega membership suspensa ou inconsistente mesmo com motorista informado como autorizado", () => {
  assert.deepEqual(resolveDriverRouteAccess({
    context: { ...context, membership: { ...context.membership, status: "suspended" } },
    driver, route, requestedRouteId: 1001, operation: "view",
  }), { ok: false, reason: "tenant_context_mismatch" });
  assert.deepEqual(resolveDriverRouteAccess({
    context: { ...context, membership: { ...context.membership, tenantId: "empresa-b" } },
    driver, route, requestedRouteId: 1001, operation: "view",
  }), { ok: false, reason: "tenant_context_mismatch" });
  assert.deepEqual(resolveDriverRouteAccess({
    context: { ...context, membership: { ...context.membership, userId: "auth-b" } },
    driver, route, requestedRouteId: 1001, operation: "view",
  }), { ok: false, reason: "tenant_context_mismatch" });
});
