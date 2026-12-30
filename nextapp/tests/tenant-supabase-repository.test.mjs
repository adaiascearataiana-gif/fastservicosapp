import test from "node:test";
import assert from "node:assert/strict";
import { createSupabaseTenantRepository } from "../src/lib/tenant-supabase-repository.ts";

function response(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function setup(routes) {
  const calls = [];
  const repository = createSupabaseTenantRepository({
    supabaseUrl: "https://example.supabase.co",
    publishableKey: "sb_publishable_test",
    accessToken: "user-access-token",
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      const parsed = new URL(String(url));
      const table = parsed.pathname.split("/").pop();
      return routes[table] ?? response([]);
    },
  });
  return { repository, calls };
}

test("consulta tenant pelo ID exato usando somente o token do usuário", async () => {
  const { repository, calls } = setup({
    tenants: response([{ id: "tenant-a", status: "active" }]),
  });
  assert.deepEqual(await repository.findTenantById("tenant-a"), {
    id: "tenant-a",
    status: "active",
  });
  const call = calls[0];
  const url = new URL(call.url);
  assert.equal(url.searchParams.get("id"), "eq.tenant-a");
  assert.equal(url.searchParams.get("select"), "id,status");
  assert.equal(call.init.headers.Authorization, "Bearer user-access-token");
  assert.equal(call.init.headers.apikey, "sb_publishable_test");
  assert.equal(call.init.method, "GET");
});

test("consulta membership sempre pelo par user_id e tenant_id", async () => {
  const { repository, calls } = setup({
    tenant_memberships: response([{
      user_id: "user-a",
      tenant_id: "tenant-a",
      status: "active",
      role: "owner",
    }]),
  });
  assert.deepEqual(await repository.findMembership("user-a", "tenant-a"), {
    userId: "user-a",
    tenantId: "tenant-a",
    status: "active",
    role: "owner",
  });
  const url = new URL(calls[0].url);
  assert.equal(url.searchParams.get("user_id"), "eq.user-a");
  assert.equal(url.searchParams.get("tenant_id"), "eq.tenant-a");
  assert.equal(url.searchParams.get("limit"), "2");
});

test("retorna null quando tenant ou membership não existe", async () => {
  const { repository } = setup({});
  assert.equal(await repository.findTenantById("missing"), null);
  assert.equal(await repository.findMembership("user-a", "tenant-a"), null);
});

test("rejeita respostas ambíguas para tenant e membership", async () => {
  const { repository } = setup({
    tenants: response([
      { id: "tenant-a", status: "active" },
      { id: "tenant-a", status: "active" },
    ]),
  });
  await assert.rejects(repository.findTenantById("tenant-a"), /Resultado ambíguo/);
});

test("rejeita status e papéis desconhecidos em vez de normalizar permissões", async () => {
  const tenantSetup = setup({
    tenants: response([{ id: "tenant-a", status: "pending" }]),
  });
  await assert.rejects(tenantSetup.repository.findTenantById("tenant-a"), /tenant inválido/);

  const membershipSetup = setup({
    tenant_memberships: response([{
      user_id: "user-a",
      tenant_id: "tenant-a",
      status: "active",
      role: "superadmin",
    }]),
  });
  await assert.rejects(
    membershipSetup.repository.findMembership("user-a", "tenant-a"),
    /membership inválido/,
  );
});

test("falha HTTP e JSON não-array são erros fechados", async () => {
  const httpFailure = createSupabaseTenantRepository({
    supabaseUrl: "https://example.supabase.co",
    publishableKey: "sb_publishable_test",
    accessToken: "user-token",
    fetchImpl: async () => response({ message: "forbidden" }, 403),
  });
  await assert.rejects(httpFailure.findTenantById("tenant-a"), /HTTP 403/);

  const malformed = createSupabaseTenantRepository({
    supabaseUrl: "https://example.supabase.co",
    publishableKey: "sb_publishable_test",
    accessToken: "user-token",
    fetchImpl: async () => response({ id: "tenant-a", status: "active" }),
  });
  await assert.rejects(malformed.findTenantById("tenant-a"), /Resposta inválida/);
});

test("não constrói repositório sem token, URL ou chave", () => {
  assert.throws(() => createSupabaseTenantRepository({
    supabaseUrl: "https://example.supabase.co",
    publishableKey: "sb_publishable_test",
    accessToken: " ",
  }), /incompleta/);
});


test("rejeita membership ambígua com mais de um registro", async () => {
  const { repository } = setup({
    tenant_memberships: response([
      { user_id: "user-a", tenant_id: "tenant-a", status: "active", role: "owner" },
      { user_id: "user-a", tenant_id: "tenant-a", status: "active", role: "viewer" },
    ]),
  });
  await assert.rejects(
    repository.findMembership("user-a", "tenant-a"),
    /Resultado ambíguo/,
  );
});

test("rejeita linha de membership retornada para outro usuário ou tenant", async () => {
  const wrongUser = setup({
    tenant_memberships: response([{
      user_id: "user-b",
      tenant_id: "tenant-a",
      status: "active",
      role: "owner",
    }]),
  });
  await assert.rejects(
    wrongUser.repository.findMembership("user-a", "tenant-a"),
    /membership inválido/,
  );

  const wrongTenant = setup({
    tenant_memberships: response([{
      user_id: "user-a",
      tenant_id: "tenant-b",
      status: "active",
      role: "owner",
    }]),
  });
  await assert.rejects(
    wrongTenant.repository.findMembership("user-a", "tenant-a"),
    /membership inválido/,
  );
});

test("não envia token de sessão em URL nem usa chave privilegiada", async () => {
  const { repository, calls } = setup({
    tenants: response([{ id: "tenant-a", status: "active" }]),
  });
  await repository.findTenantById("tenant-a");
  const call = calls[0];
  assert.equal(new URL(call.url).searchParams.has("access_token"), false);
  assert.equal(call.init.headers.Authorization, "Bearer user-access-token");
  assert.equal(call.init.headers.apikey, "sb_publishable_test");
  assert.equal(call.init.method, "GET");
  assert.equal(call.init.cache, "no-store");
});


test("rejeita tenant retornado com ID diferente do solicitado", async () => {
  const { repository } = setup({
    tenants: response([{ id: "tenant-b", status: "active" }]),
  });
  await assert.rejects(
    repository.findTenantById("tenant-a"),
    /tenant inválido ou inconsistente/,
  );
});


test("falha de rede e JSON malformado não são tratados como ausência de tenant", async () => {
  const networkFailure = createSupabaseTenantRepository({
    supabaseUrl: "https://example.supabase.co",
    publishableKey: "sb_publishable_test",
    accessToken: "user-token",
    fetchImpl: async () => { throw new TypeError("network unavailable"); },
  });
  await assert.rejects(
    networkFailure.findTenantById("tenant-a"),
    /network unavailable/,
  );

  const malformedJson = createSupabaseTenantRepository({
    supabaseUrl: "https://example.supabase.co",
    publishableKey: "sb_publishable_test",
    accessToken: "user-token",
    fetchImpl: async () => new Response("not-json", {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  });
  await assert.rejects(malformedJson.findTenantById("tenant-a"));
});

test("consulta PostgREST usa cache no-store e sinal de timeout", async () => {
  const { repository, calls } = setup({
    tenants: response([{ id: "tenant-a", status: "active" }]),
  });
  await repository.findTenantById("tenant-a");
  assert.equal(calls[0].init.cache, "no-store");
  assert.ok(calls[0].init.signal instanceof AbortSignal);
});


test("aceita somente URL HTTPS de projeto (ou localhost HTTP em desenvolvimento)", () => {
  const valid = (supabaseUrl) => createSupabaseTenantRepository({
    supabaseUrl,
    publishableKey: "sb_publishable_test",
    accessToken: "user-token",
    fetchImpl: async () => response([]),
  });

  assert.doesNotThrow(() => valid("https://project.supabase.co"));
  assert.doesNotThrow(() => valid("https://project.supabase.co/"));
  assert.doesNotThrow(() => valid("http://localhost:54321"));
  assert.doesNotThrow(() => valid("http://127.0.0.1:54321"));

  for (const url of [
    "http://project.supabase.co",
    "https://user:password@project.supabase.co",
    "https://project.supabase.co/custom-path",
    "https://project.supabase.co?redirect=attacker",
    "not-a-url",
  ]) {
    assert.throws(() => valid(url), /URL do Supabase/);
  }
});

test("normaliza a origem e não envia token para caminho arbitrário", async () => {
  const calls = [];
  const repository = createSupabaseTenantRepository({
    supabaseUrl: "https://project.supabase.co/",
    publishableKey: "sb_publishable_test",
    accessToken: "user-token",
    fetchImpl: async (url) => {
      calls.push(String(url));
      return response([]);
    },
  });
  await repository.findTenantById("tenant-a");
  assert.equal(new URL(calls[0]).origin, "https://project.supabase.co");
  assert.equal(new URL(calls[0]).pathname, "/rest/v1/tenants");
});
