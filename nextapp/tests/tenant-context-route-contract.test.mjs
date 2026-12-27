import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(
  new URL("../src/app/api/tenant/context/route.ts", import.meta.url),
  "utf8",
);

test("rota de contexto exige cookie HttpOnly fast_token antes de consultar Auth", () => {
  const cookieRead = route.indexOf('get("fast_token")');
  const authFetch = route.indexOf('"/auth/v1/user"');
  assert.notEqual(cookieRead, -1);
  assert.notEqual(authFetch, -1);
  assert.ok(cookieRead < authFetch, "cookie deve ser obtido antes da chamada Auth");
  assert.match(route, /status:\s*401/);
});

test("identidade vem exclusivamente da resposta validada pelo Supabase Auth", () => {
  assert.match(route, /authResponse\.json\(\)/);
  assert.match(route, /userId\s*=\s*\n?\s*user\s*&&\s*typeof user === "object"/);
  assert.match(route, /authenticatedUserId:\s*userId/);
  assert.doesNotMatch(route, /searchParams\.get\(["']userId["']\)/);
  assert.doesNotMatch(route, /request\.json\(/);
});

test("tenantId é validado e falha fechado quando a configuração está ausente", () => {
  assert.match(route, /invalid_tenant_id/);
  assert.match(route, /configuration_unavailable/);
  assert.match(route, /status:\s*503/);
});

test("resposta não expõe dados operacionais nem permissões e não permite cache", () => {
  assert.match(route, /"Cache-Control":\s*"no-store"/);
  assert.match(route, /membership:\s*"active"/);
  assert.doesNotMatch(route, /select\(["']\*["']\)/);
  assert.doesNotMatch(route, /from\(["'](rotas|despesas|clientes|motoristas)["']\)/);
  assert.doesNotMatch(route, /permissions|grants/i);
});

test("falhas de Auth e tenant são convertidas em respostas controladas", () => {
  assert.match(route, /auth_unavailable/);
  assert.match(route, /invalid_auth_response/);
  assert.match(route, /tenant_access_denied/);
  assert.match(route, /tenant_service_unavailable/);
});
