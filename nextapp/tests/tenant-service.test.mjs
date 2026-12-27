import test from "node:test";
import assert from "node:assert/strict";
import { resolveTenantContextForUser } from "../src/lib/tenant-service.ts";

const tenant = { id: "empresa-a", status: "active" };
const membership = {
  tenantId: "empresa-a",
  userId: "usuario-a",
  status: "active",
  role: "owner",
};

function repository(overrides = {}) {
  return {
    findTenantById: async () => tenant,
    findMembership: async () => membership,
    ...overrides,
  };
}

test("carrega tenant e membership usando identidade autenticada", async () => {
  const calls = [];
  const result = await resolveTenantContextForUser({
    authenticatedUserId: "usuario-a",
    requestedTenantId: "empresa-a",
    repository: repository({
      findTenantById: async (id) => {
        calls.push(["tenant", id]);
        return tenant;
      },
      findMembership: async (userId, tenantId) => {
        calls.push(["membership", userId, tenantId]);
        return membership;
      },
    }),
  });

  assert.equal(result.ok, true);
  assert.deepEqual(calls, [
    ["tenant", "empresa-a"],
    ["membership", "usuario-a", "empresa-a"],
  ]);
});

test("nega usuário sem vínculo na empresa solicitada", async () => {
  const result = await resolveTenantContextForUser({
    authenticatedUserId: "usuario-a",
    requestedTenantId: "empresa-b",
    repository: repository({
      findTenantById: async () => ({ id: "empresa-b", status: "active" }),
      findMembership: async () => null,
    }),
  });
  assert.deepEqual(result, { ok: false, reason: "membership_not_found" });
});

test("não consulta membership quando tenant está suspenso", async () => {
  let membershipLookups = 0;
  const result = await resolveTenantContextForUser({
    authenticatedUserId: "usuario-a",
    requestedTenantId: "empresa-a",
    repository: repository({
      findTenantById: async () => ({ id: "empresa-a", status: "suspended" }),
      findMembership: async () => {
        membershipLookups += 1;
        return membership;
      },
    }),
  });
  assert.deepEqual(result, { ok: false, reason: "tenant_inactive" });
  assert.equal(membershipLookups, 0);
});

test("nega identidade vazia sem consultar repositório", async () => {
  let lookups = 0;
  const result = await resolveTenantContextForUser({
    authenticatedUserId: " ",
    requestedTenantId: "empresa-a",
    repository: repository({
      findTenantById: async () => {
        lookups += 1;
        return tenant;
      },
    }),
  });
  assert.deepEqual(result, { ok: false, reason: "invalid_identity" });
  assert.equal(lookups, 0);
});

test("falha de banco resulta em negação fechada", async () => {
  const result = await resolveTenantContextForUser({
    authenticatedUserId: "usuario-a",
    requestedTenantId: "empresa-a",
    repository: repository({
      findTenantById: async () => {
        throw new Error("database unavailable");
      },
    }),
  });
  assert.deepEqual(result, { ok: false, reason: "repository_error" });
});

test("membership devolvido para outro usuário ou tenant não cria contexto", async () => {
  const wrongUser = await resolveTenantContextForUser({
    authenticatedUserId: "usuario-a",
    requestedTenantId: "empresa-a",
    repository: repository({
      findMembership: async () => ({ ...membership, userId: "usuario-b" }),
    }),
  });
  assert.deepEqual(wrongUser, { ok: false, reason: "membership_not_found" });

  const wrongTenant = await resolveTenantContextForUser({
    authenticatedUserId: "usuario-a",
    requestedTenantId: "empresa-a",
    repository: repository({
      findMembership: async () => ({ ...membership, tenantId: "empresa-b" }),
    }),
  });
  assert.deepEqual(wrongTenant, { ok: false, reason: "membership_not_found" });
});

test("falha ao consultar membership também resulta em negação fechada", async () => {
  const result = await resolveTenantContextForUser({
    authenticatedUserId: "usuario-a",
    requestedTenantId: "empresa-a",
    repository: repository({
      findMembership: async () => {
        throw new Error("membership query failed");
      },
    }),
  });
  assert.deepEqual(result, { ok: false, reason: "repository_error" });
});
