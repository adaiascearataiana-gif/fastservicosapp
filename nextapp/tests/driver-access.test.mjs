import test from "node:test";
import assert from "node:assert/strict";
import { resolveDriverAccess } from "../src/lib/driver-access.ts";

const context = {
  tenant: { id: "empresa-a", status: "active" },
  membership: { tenantId: "empresa-a", userId: "auth-a", status: "active", role: "operator" },
  userId: "auth-a",
};
const link = {
  tenantId: "empresa-a",
  authUserId: "auth-a",
  driverId: 42,
  status: "active",
  approvalStatus: "approved",
};

test("permite somente motorista aprovado com vínculo ativo no tenant autenticado", () => {
  assert.deepEqual(resolveDriverAccess({
    context,
    authenticatedUserId: "auth-a",
    link,
  }), {
    ok: true,
    driverId: 42,
    tenantId: "empresa-a",
    authUserId: "auth-a",
  });
});

test("nega ausência de contexto multiempresa", () => {
  assert.deepEqual(resolveDriverAccess({
    context: null,
    authenticatedUserId: "auth-a",
    link,
  }), { ok: false, reason: "tenant_context_required" });
});

test("nega identidade diferente da sessão e do membership", () => {
  assert.deepEqual(resolveDriverAccess({
    context,
    authenticatedUserId: "auth-b",
    link,
  }), { ok: false, reason: "identity_mismatch" });
});

test("nega vínculo pertencente a outra empresa ou outro usuário", () => {
  assert.deepEqual(resolveDriverAccess({
    context,
    authenticatedUserId: "auth-a",
    link: { ...link, tenantId: "empresa-b" },
  }), { ok: false, reason: "driver_link_not_found" });
  assert.deepEqual(resolveDriverAccess({
    context,
    authenticatedUserId: "auth-a",
    link: { ...link, authUserId: "auth-b" },
  }), { ok: false, reason: "driver_link_not_found" });
});

test("nega vínculo suspenso ou removido", () => {
  assert.deepEqual(resolveDriverAccess({
    context,
    authenticatedUserId: "auth-a",
    link: { ...link, status: "suspended" },
  }), { ok: false, reason: "driver_link_inactive" });
});

test("nega motorista pendente, rejeitado ou suspenso", () => {
  for (const approvalStatus of ["pending", "rejected", "suspended"]) {
    assert.deepEqual(resolveDriverAccess({
      context,
      authenticatedUserId: "auth-a",
      link: { ...link, approvalStatus },
    }), { ok: false, reason: "driver_not_approved" });
  }
});

test("nega identificador operacional inválido", () => {
  for (const driverId of [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
    assert.deepEqual(resolveDriverAccess({
      context,
      authenticatedUserId: "auth-a",
      link: { ...link, driverId },
    }), { ok: false, reason: "invalid_driver_id" });
  }
});
