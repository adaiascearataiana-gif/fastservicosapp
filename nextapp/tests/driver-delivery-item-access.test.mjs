import test from "node:test";
import assert from "node:assert/strict";
import { resolveDriverDeliveryItemAccess } from "../src/lib/driver-delivery-item-access.ts";

const routeAccess = {
  ok: true,
  routeId: 1001,
  tenantId: "empresa-a",
  driverId: 42,
  operation: "view",
};
const item = {
  itemId: 501,
  tenantId: "empresa-a",
  routeId: 1001,
  driverId: 42,
  status: "pending",
};

test("permite consultar item pertencente à rota atribuída", () => {
  assert.deepEqual(resolveDriverDeliveryItemAccess({
    routeAccess, item, requestedItemId: 501, operation: "view",
  }), {
    ok: true, itemId: 501, tenantId: "empresa-a", routeId: 1001,
    driverId: 42, operation: "view",
  });
});

test("nega item ausente ou ID adulterado", () => {
  assert.deepEqual(resolveDriverDeliveryItemAccess({
    routeAccess, item: null, requestedItemId: 501, operation: "view",
  }), { ok: false, reason: "item_not_found" });
  assert.deepEqual(resolveDriverDeliveryItemAccess({
    routeAccess, item, requestedItemId: 999, operation: "view",
  }), { ok: false, reason: "item_not_found" });
});

test("nega item de outra empresa, rota ou motorista", () => {
  for (const changed of [
    { ...item, tenantId: "empresa-b" },
    { ...item, routeId: 2002 },
    { ...item, driverId: 99 },
  ]) {
    assert.deepEqual(resolveDriverDeliveryItemAccess({
      routeAccess, item: changed, requestedItemId: 501, operation: "view",
    }), { ok: false, reason: "item_scope_mismatch" });
  }
});

test("nega se a autorização da rota não foi concedida", () => {
  assert.deepEqual(resolveDriverDeliveryItemAccess({
    routeAccess: { ok: false, reason: "route_not_assigned" },
    item, requestedItemId: 501, operation: "view",
  }), { ok: false, reason: "route_access_required" });
});

test("exige autorização de rota compatível com a operação do item", () => {
  assert.deepEqual(resolveDriverDeliveryItemAccess({
    routeAccess: { ...routeAccess, operation: "view" },
    item, requestedItemId: 501, operation: "upload_photo",
  }), { ok: false, reason: "route_operation_mismatch" });
  assert.deepEqual(resolveDriverDeliveryItemAccess({
    routeAccess: { ...routeAccess, operation: "upload_photo" },
    item, requestedItemId: 501, operation: "complete",
  }), { ok: false, reason: "route_operation_mismatch" });
});

test("nega item concluído ou cancelado e conclusão fora de andamento", () => {
  for (const status of ["completed", "cancelled"]) {
    assert.deepEqual(resolveDriverDeliveryItemAccess({
      routeAccess, item: { ...item, status }, requestedItemId: 501, operation: "view",
    }), { ok: false, reason: "item_not_operable" });
  }
  assert.deepEqual(resolveDriverDeliveryItemAccess({
    routeAccess: { ...routeAccess, operation: "complete" },
    item, requestedItemId: 501, operation: "complete",
  }), { ok: false, reason: "item_not_operable" });
});

test("permite operação de foto apenas com rota autorizada para upload", () => {
  assert.equal(resolveDriverDeliveryItemAccess({
    routeAccess: { ...routeAccess, operation: "upload_photo" },
    item, requestedItemId: 501, operation: "upload_photo",
  }).ok, true);
});
