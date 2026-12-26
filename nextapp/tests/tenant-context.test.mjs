import test from "node:test";
import assert from "node:assert/strict";
import {
  hasTenantPermission,
  resolveTenantContext,
} from "../src/lib/tenant-context.ts";

const tenants = [
  { id: "empresa-a", status: "active" },
  { id: "empresa-b", status: "active" },
];
const memberships = [
  { tenantId: "empresa-a", userId: "usuario-a", status: "active", role: "owner" },
  { tenantId: "empresa-b", userId: "usuario-b", status: "active", role: "admin" },
];

test("resolve contexto somente com vínculo ativo da mesma empresa e usuário", () => {
  const result = resolveTenantContext({
    userId: "usuario-a",
    requestedTenantId: "empresa-a",
    tenants,
    memberships,
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.context.tenant.id, "empresa-a");
    assert.equal(result.context.userId, "usuario-a");
  }
});

test("nega usuário autenticado sem membership na empresa solicitada", () => {
  const result = resolveTenantContext({
    userId: "usuario-a",
    requestedTenantId: "empresa-b",
    tenants,
    memberships,
  });
  assert.deepEqual(result, { ok: false, reason: "membership_not_found" });
});

test("nega tenant inexistente ou suspenso", () => {
  assert.deepEqual(
    resolveTenantContext({
      userId: "usuario-a",
      requestedTenantId: "empresa-inexistente",
      tenants,
      memberships,
    }),
    { ok: false, reason: "tenant_not_found" },
  );
  assert.deepEqual(
    resolveTenantContext({
      userId: "usuario-a",
      requestedTenantId: "empresa-a",
      tenants: [{ id: "empresa-a", status: "suspended" }],
      memberships,
    }),
    { ok: false, reason: "tenant_inactive" },
  );
});

test("nega membership convidado, suspenso ou removido", () => {
  for (const status of ["invited", "suspended", "removed"]) {
    const result = resolveTenantContext({
      userId: "usuario-a",
      requestedTenantId: "empresa-a",
      tenants,
      memberships: [{ ...memberships[0], status }],
    });
    assert.deepEqual(result, { ok: false, reason: "membership_inactive" });
  }
});

test("nega identidade ausente ou em branco", () => {
  for (const userId of [undefined, null, "", "  "]) {
    const result = resolveTenantContext({
      userId,
      requestedTenantId: "empresa-a",
      tenants,
      memberships,
    });
    assert.deepEqual(result, { ok: false, reason: "invalid_identity" });
  }
});

test("permissão exige contexto íntegro e regra explícita de módulo e ação", () => {
  const result = resolveTenantContext({
    userId: "usuario-a",
    requestedTenantId: "empresa-a",
    tenants,
    memberships,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const permissions = [{ module: "rotas", action: "view" }];
  assert.equal(hasTenantPermission(result.context, permissions, "rotas", "view"), true);
  assert.equal(hasTenantPermission(result.context, permissions, "rotas", "delete"), false);
  assert.equal(hasTenantPermission(null, permissions, "rotas", "view"), false);
});

test("não presume permissão pelo papel owner sem grant explícito", () => {
  const result = resolveTenantContext({
    userId: "usuario-a",
    requestedTenantId: "empresa-a",
    tenants,
    memberships,
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(hasTenantPermission(result.context, [], "configuracoes", "manage"), false);
  }
});
