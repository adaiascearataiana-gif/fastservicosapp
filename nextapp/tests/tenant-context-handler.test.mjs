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


test("rejeita métodos diferentes de GET antes de consultar sessão ou Auth", async () => {
  const { dependencies, calls } = makeDependencies();
  const response = await handleTenantContextRequest(
    new Request(`https://fastlog.example/api/tenant/context?tenantId=${tenantId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId }),
    }),
    dependencies,
  );
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET");
  assert.deepEqual(await body(response), { ok: false, reason: "method_not_allowed" });
  assert.equal(calls.auth, 0);
  assert.deepEqual(calls.tenant, []);
  assert.deepEqual(calls.membership, []);
});

test("retorna 401 sem sessão e não chama Auth", async () => {
  const { dependencies, calls } = makeDependencies({
    getAccessToken: async () => null,
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 401);
  assert.deepEqual(await body(response), { ok: false, reason: "unauthenticated" });
  assert.equal(calls.auth, 0);
});

test("retorna 503 quando a leitura do cookie de sessão falha", async () => {
  const { dependencies, calls } = makeDependencies({
    getAccessToken: async () => { throw new Error("cookie store unavailable"); },
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 503);
  assert.deepEqual(await body(response), { ok: false, reason: "session_unavailable" });
  assert.equal(calls.auth, 0);
  assert.deepEqual(calls.tenant, []);
  assert.deepEqual(calls.membership, []);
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


test("converte HTTP 5xx do Supabase Auth em indisponibilidade", async () => {
  const { dependencies } = makeDependencies({
    fetchImpl: async () => new Response("temporarily unavailable", { status: 500 }),
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 503);
  assert.deepEqual(await body(response), { ok: false, reason: "auth_unavailable" });
});

test("nega resposta JSON malformada do Supabase Auth", async () => {
  const { dependencies } = makeDependencies({
    fetchImpl: async () => new Response("{invalid-json", {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 503);
  assert.deepEqual(await body(response), { ok: false, reason: "invalid_auth_response" });
});

test("nega tenant inexistente ou suspenso sem consultar membership", async () => {
  for (const candidate of [null, { id: tenantId, status: "suspended" }]) {
    let membershipLookups = 0;
    const { dependencies } = makeDependencies({
      createRepository: () => ({
        findTenantById: async () => candidate,
        findMembership: async () => {
          membershipLookups += 1;
          return membership;
        },
      }),
    });
    const response = await handleTenantContextRequest(request(), dependencies);
    assert.equal(response.status, 403);
    assert.deepEqual(await body(response), { ok: false, reason: "tenant_access_denied" });
    assert.equal(membershipLookups, 0);
  }
});

test("nega membership ausente", async () => {
  const { dependencies } = makeDependencies({
    createRepository: () => ({
      findTenantById: async () => tenant,
      findMembership: async () => null,
    }),
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 403);
  assert.deepEqual(await body(response), { ok: false, reason: "tenant_access_denied" });
});

test("ignora userId forjado na query e usa somente a identidade Auth", async () => {
  let resolvedUserId = null;
  const { dependencies } = makeDependencies({
    createRepository: () => ({
      findTenantById: async () => tenant,
      findMembership: async (userId) => {
        resolvedUserId = userId;
        return membership;
      },
    }),
  });
  const forgedRequest = new Request(
    `https://fastlog.example/api/tenant/context?tenantId=${tenantId}&userId=attacker-user`,
    { method: "GET" },
  );
  const response = await handleTenantContextRequest(forgedRequest, dependencies);
  assert.equal(response.status, 200);
  assert.equal(resolvedUserId, "auth-user-1");
});

test("todas as respostas de erro impedem cache compartilhado", async () => {
  const { dependencies } = makeDependencies({
    getAccessToken: async () => null,
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.match(response.headers.get("content-type") ?? "", /application\/json/);
});


test("rejeita URL Supabase insegura antes de enviar token de sessão", async () => {
  for (const supabaseUrl of [
    "http://remote.example",
    "https://user:pass@example.supabase.co",
    "https://example.supabase.co/attacker-path",
    "https://example.supabase.co?redirect=attacker",
    "not-a-url",
  ]) {
    let authCalls = 0;
    const { dependencies } = makeDependencies({
      supabaseUrl,
      fetchImpl: async () => {
        authCalls += 1;
        return Response.json({ id: "auth-user-1" });
      },
    });
    const response = await handleTenantContextRequest(request(), dependencies);
    assert.equal(response.status, 503, supabaseUrl);
    assert.deepEqual(await body(response), {
      ok: false,
      reason: "configuration_unavailable",
    });
    assert.equal(authCalls, 0, supabaseUrl);
  }
});

test("aceita HTTP somente em localhost para ambiente de desenvolvimento", async () => {
  const { dependencies } = makeDependencies({
    supabaseUrl: "http://localhost:54321/",
    fetchImpl: async (url) => {
      assert.equal(String(url), "http://localhost:54321/auth/v1/user");
      return Response.json({ id: "auth-user-1" });
    },
  });
  const response = await handleTenantContextRequest(request(), dependencies);
  assert.equal(response.status, 200);
});
