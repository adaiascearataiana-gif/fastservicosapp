import test from "node:test";
import assert from "node:assert/strict";
import { handleTenantContextRequest } from "../src/lib/tenant-context-handler.ts";

const tenantId = "123e4567-e89b-42d3-a456-426614174000";
const tenant = { id: tenantId, status: "active" };
const membership = {
  tenantId,
  userId: "auth-user-1",
  status: "active",
  role: "owner",
};

function makeDependencies(overrides = {}) {
  const calls = { auth: 0, tenant: [], membership: [], repositoryToken: null };
  const dependencies = {
    getAccessToken: async () => "valid-session-token",
    supabaseUrl: "https://example.supabase.co",
    publishableKey: "public-key",
    fetchImpl: async (url, init) => {
      calls.auth += 1;
      assert.equal(String(url), "https://example.supabase.co/auth/v1/user");
      assert.equal(init.headers.Authorization, "Bearer valid-session-token");
      assert.equal(init.headers.apikey, "public-key");
      return Response.json({ id: "auth-user-1" });
    },
    createRepository: (token) => {
      calls.repositoryToken = token;
      return {
        findTenantById: async (id) => {
          calls.tenant.push(id);
          return tenant;
        },
        findMembership: async (userId, id) => {
          calls.membership.push([userId, id]);
          return membership;
        },
      };
    },
    ...overrides,
  };
  return { dependencies, calls };
}

function request(id = tenantId) {
  return new Request(`https://fastlog.example/api/tenant/context?tenantId=${id}`);
}

async function body(response) {
  return response.json();
}

test("retorna 401 sem sessão e não chama Auth", async () => {
  const { dependencies, calls } = makeDependencies({
    getAccessToken: async () => null,
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 401);
  assert.deepEqual(await body(response), { ok: false, reason: "unauthenticated" });
  assert.equal(calls.auth, 0);
});

test("retorna 400 para tenantId inválido antes de chamar Auth", async () => {
  const { dependencies, calls } = makeDependencies();
  const response = await handleTenantContextRequest(request("nao-e-uuid"), dependencies);
  assert.equal(response.status, 400);
  assert.deepEqual(await body(response), { ok: false, reason: "invalid_tenant_id" });
  assert.equal(calls.auth, 0);
});

test("retorna 503 quando configuração Auth está ausente", async () => {
  const { dependencies } = makeDependencies({ supabaseUrl: "" });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 503);
  assert.deepEqual(await body(response), { ok: false, reason: "configuration_unavailable" });
});

test("converte sessão rejeitada pelo Auth em 401", async () => {
  const { dependencies } = makeDependencies({
    fetchImpl: async () => new Response(null, { status: 401 }),
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 401);
  assert.deepEqual(await body(response), { ok: false, reason: "unauthenticated" });
});

test("converte indisponibilidade do Auth em 503", async () => {
  const { dependencies } = makeDependencies({
    fetchImpl: async () => { throw new Error("network down"); },
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 503);
  assert.deepEqual(await body(response), { ok: false, reason: "auth_unavailable" });
});

test("não aceita resposta Auth sem identidade válida", async () => {
  const { dependencies } = makeDependencies({
    fetchImpl: async () => Response.json({ id: 42 }),
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 503);
  assert.deepEqual(await body(response), { ok: false, reason: "invalid_auth_response" });
});

test("nega associação ausente ou cruzada entre usuários", async () => {
  const { dependencies, calls } = makeDependencies({
    createRepository: () => ({
      findTenantById: async () => tenant,
      findMembership: async () => ({ ...membership, userId: "outro-usuario" }),
    }),
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 403);
  assert.deepEqual(await body(response), { ok: false, reason: "tenant_access_denied" });
  assert.equal(calls.auth, 1);
});

test("retorna apenas contexto mínimo para associação ativa", async () => {
  const { dependencies, calls } = makeDependencies();
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 200);
  assert.deepEqual(await body(response), { ok: true, tenantId, membership: "active" });
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.equal(calls.repositoryToken, "valid-session-token");
  assert.deepEqual(calls.tenant, [tenantId]);
  assert.deepEqual(calls.membership, [["auth-user-1", tenantId]]);
});

test("converte falha do repositório em 503 sem liberar acesso", async () => {
  const { dependencies } = makeDependencies({
    createRepository: () => ({
      findTenantById: async () => { throw new Error("database unavailable"); },
      findMembership: async () => membership,
    }),
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 503);
  assert.deepEqual(await body(response), { ok: false, reason: "tenant_service_unavailable" });
});
