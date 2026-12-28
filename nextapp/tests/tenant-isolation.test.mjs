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


// HTTP boundary tests for the tenant context endpoint.
import { handleTenantContextRequest } from "../src/lib/tenant-context-handler.ts";

const handlerTenantId = "11111111-1111-4111-8111-111111111111";
const handlerAuthUserId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const handlerToken = "user-access-token";

function handlerRequest(extra = "") {
  return new Request(`https://fastlog.test/api/tenant/context?tenantId=${handlerTenantId}${extra}`);
}

function handlerDependencies(overrides = {}) {
  return {
    getAccessToken: async () => handlerToken,
    supabaseUrl: "https://project.supabase.co",
    publishableKey: "publishable-key",
    fetchImpl: async () => Response.json({ id: handlerAuthUserId }),
    createRepository: () => ({
      findTenantById: async (id) => ({ id, status: "active" }),
      findMembership: async (userId, tenantId) => ({
        tenantId, userId, status: "active", role: "viewer",
      }),
    }),
    ...overrides,
  };
}

test("HTTP handler rejects invalid tenant id before reading the session", async () => {
  let sessionReads = 0;
  const response = await handleTenantContextRequest(
    new Request("https://fastlog.test/api/tenant/context?tenantId=not-a-uuid"),
    handlerDependencies({ getAccessToken: async () => { sessionReads += 1; return handlerToken; } }),
  );
  assert.equal(response.status, 400);
  assert.equal(sessionReads, 0);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
});

test("HTTP handler derives membership identity exclusively from Supabase Auth", async () => {
  let authUrl = "";
  let authHeader = "";
  let repositoryArgs = null;
  const response = await handleTenantContextRequest(
    handlerRequest("&userId=attacker-controlled-user"),
    handlerDependencies({
      fetchImpl: async (url, init) => {
        authUrl = String(url);
        authHeader = init.headers.Authorization;
        return Response.json({ id: handlerAuthUserId });
      },
      createRepository: (accessToken) => {
        assert.equal(accessToken, handlerToken);
        return {
          findTenantById: async (id) => ({ id, status: "active" }),
          findMembership: async (userId, tenantId) => {
            repositoryArgs = { userId, tenantId };
            return { tenantId, userId, status: "active", role: "viewer" };
          },
        };
      },
    }),
  );
  assert.equal(response.status, 200);
  assert.equal(authUrl, "https://project.supabase.co/auth/v1/user");
  assert.equal(authHeader, `Bearer ${handlerToken}`);
  assert.deepEqual(repositoryArgs, { userId: handlerAuthUserId, tenantId: handlerTenantId });
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.deepEqual(await response.json(), {
    ok: true, tenantId: handlerTenantId, membership: "active",
  });
});

test("HTTP handler rejects a missing session without calling Supabase Auth", async () => {
  let authCalls = 0;
  const response = await handleTenantContextRequest(
    handlerRequest(),
    handlerDependencies({
      getAccessToken: async () => null,
      fetchImpl: async () => { authCalls += 1; return Response.json({ id: handlerAuthUserId }); },
    }),
  );
  assert.equal(response.status, 401);
  assert.equal(authCalls, 0);
});

test("HTTP handler denies users without membership in the requested tenant", async () => {
  const response = await handleTenantContextRequest(
    handlerRequest(),
    handlerDependencies({
      createRepository: () => ({
        findTenantById: async (id) => ({ id, status: "active" }),
        findMembership: async () => null,
      }),
    }),
  );
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { ok: false, reason: "tenant_access_denied" });
});

test("HTTP handler fails closed when Supabase Auth is unavailable", async () => {
  const response = await handleTenantContextRequest(
    handlerRequest(),
    handlerDependencies({
      fetchImpl: async () => new Response("unavailable", { status: 503 }),
    }),
  );
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { ok: false, reason: "auth_unavailable" });
});

test("HTTP handler fails closed when the tenant repository throws", async () => {
  const response = await handleTenantContextRequest(
    handlerRequest(),
    handlerDependencies({
      createRepository: () => ({
        findTenantById: async () => { throw new Error("network failure"); },
        findMembership: async () => null,
      }),
    }),
  );
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { ok: false, reason: "tenant_service_unavailable" });
});
