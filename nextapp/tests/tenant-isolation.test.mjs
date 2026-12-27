import test from "node:test";
import assert from "node:assert/strict";
import {
  hasTenantPermission,
  resolveTenantContext,
} from "../src/lib/tenant-context.ts";

const tenants = [
  { id: "tenant-a", status: "active" },
  { id: "tenant-b", status: "active" },
];
const memberships = [
  { tenantId: "tenant-a", userId: "user-a", status: "active", role: "owner" },
  { tenantId: "tenant-b", userId: "user-b", status: "active", role: "admin" },
];

test("IDOR: user A cannot switch the requested tenant to tenant B", () => {
  const result = resolveTenantContext({
    userId: "user-a",
    requestedTenantId: "tenant-b",
    tenants,
    memberships,
  });
  assert.deepEqual(result, { ok: false, reason: "membership_not_found" });
});

test("IDOR: a membership for another tenant cannot authorize the requested tenant", () => {
  const result = resolveTenantContext({
    userId: "user-a",
    requestedTenantId: "tenant-b",
    tenants,
    memberships: [
      { tenantId: "tenant-a", userId: "user-a", status: "active", role: "owner" },
    ],
  });
  assert.equal(result.ok, false);
});

test("an administrator role does not grant write access without an explicit grant", () => {
  const result = resolveTenantContext({
    userId: "user-b",
    requestedTenantId: "tenant-b",
    tenants,
    memberships,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(hasTenantPermission(result.context, [], "rotas", "create"), false);
  assert.equal(hasTenantPermission(result.context, [], "despesas", "delete"), false);
});

test("a grant for one module and action cannot authorize another module or action", () => {
  const result = resolveTenantContext({
    userId: "user-a",
    requestedTenantId: "tenant-a",
    tenants,
    memberships,
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;

  const grants = [{ module: "rotas", action: "view" }];
  assert.equal(hasTenantPermission(result.context, grants, "rotas", "view"), true);
  assert.equal(hasTenantPermission(result.context, grants, "rotas", "update"), false);
  assert.equal(hasTenantPermission(result.context, grants, "despesas", "view"), false);
});

test("suspended membership cannot regain access through a valid tenant and stale grant", () => {
  const result = resolveTenantContext({
    userId: "user-a",
    requestedTenantId: "tenant-a",
    tenants,
    memberships: [
      { tenantId: "tenant-a", userId: "user-a", status: "suspended", role: "owner" },
    ],
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "membership_inactive");
});
