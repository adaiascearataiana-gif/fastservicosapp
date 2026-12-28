import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(
  new URL("../src/app/api/tenant/context/route.ts", import.meta.url),
  "utf8",
);
const handler = await readFile(
  new URL("../src/lib/tenant-context-handler.ts", import.meta.url),
  "utf8",
);

test("rota obtém cookie HttpOnly fast_token e injeta leitura da sessão no handler", () => {
  assert.match(route, /cookies\(\)/);
  assert.match(route, /get\("fast_token"\)/);
  assert.match(route, /getAccessToken:\s*async\s*\(\)/);
  assert.match(route, /handleTenantContextRequest\(request/);
  assert.doesNotMatch(route, /request\.json\(/);
});

test("identidade vem exclusivamente da resposta validada pelo Supabase Auth", () => {
  assert.match(handler, /authResponse\.json\(\)/);
  assert.match(handler, /authenticatedUserId:\s*userId/);
  assert.match(handler, /\/auth\/v1\/user/);
  assert.doesNotMatch(handler, /searchParams\.get\(["']userId["']\)/);
  assert.doesNotMatch(handler, /request\.json\(/);
});

test("tenantId é validado e configuração ausente falha fechado", () => {
  assert.match(handler, /invalid_tenant_id/);
  assert.match(handler, /configuration_unavailable/);
  assert.match(handler, /jsonNoStore\(\{ ok: false, reason: "configuration_unavailable" \}, 503\)/);
});

test("resposta mínima não expõe dados operacionais nem permissões e não permite cache", () => {
  assert.match(handler, /"Cache-Control":\s*"no-store, max-age=0"/);
  assert.match(handler, /membership:\s*"active"/);
  assert.doesNotMatch(handler, /from\(["'](rotas|despesas|clientes|motoristas)["']\)/);
  assert.match(handler, /tenantId:\s*result\.context\.tenant\.id/);
});

test("todas as respostas HTTP do handler usam resposta sem cache", () => {
  assert.match(handler, /function jsonNoStore\([\s\S]*?Cache-Control.*no-store, max-age=0/);
  assert.equal((handler.match(/new Response\(/g) ?? []).length, 1, "a construção de Response deve ficar centralizada no helper");
  assert.ok((handler.match(/jsonNoStore\(/g) ?? []).length >= 8, "respostas de sucesso e erro devem usar o helper");
});

test("falhas de Auth e tenant são convertidas em respostas controladas", () => {
  assert.match(handler, /auth_unavailable/);
  assert.match(handler, /invalid_auth_response/);
  assert.match(handler, /tenant_access_denied/);
  assert.match(handler, /tenant_service_unavailable/);
});
