import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const schemaUrl = new URL("../sql/fastlog4-tenant-schema.draft.sql", import.meta.url);
const sql = await readFile(schemaUrl, "utf8");

function tableDefinition(name) {
  const start = sql.indexOf(`create table if not exists public.${name}`);
  assert.notEqual(start, -1, `tabela ${name} deve existir no draft`);
  const next = sql.indexOf("\n);", start);
  assert.notEqual(next, -1, `definição de ${name} deve terminar corretamente`);
  return sql.slice(start, next + 3);
}

test("driver_profiles usa identidade Auth e membership composta do mesmo tenant", () => {
  const definition = tableDefinition("driver_profiles");
  assert.match(definition, /user_id uuid not null/i);
  assert.match(definition, /foreign key\s*\(tenant_id, user_id\)\s*references public\.tenant_memberships\s*\(tenant_id, user_id\)/i);
  assert.match(definition, /unique\s*\(tenant_id, user_id\)/i);
  assert.match(definition, /approved_by uuid references auth\.users\(id\)/i);
});

test("perfil preserva IDs legados como referências opcionais, sem credenciais", () => {
  const definition = tableDefinition("driver_profiles");
  assert.match(definition, /legacy_motorista_id bigint/i);
  assert.match(definition, /legacy_access_id bigint/i);
  assert.doesNotMatch(definition, /\b(password|salt|hash|username)\b/i);
  assert.match(sql, /driver_profiles_legacy_motorista_uidx[\s\S]*?where legacy_motorista_id is not null/i);
  assert.match(sql, /driver_profiles_legacy_access_uidx[\s\S]*?where legacy_access_id is not null/i);
});

test("RLS e grants não permitem escrita direta do navegador em driver_profiles", () => {
  assert.match(sql, /alter table public\.driver_profiles enable row level security/i);
  assert.match(sql, /revoke all on public\.driver_profiles from anon, authenticated/i);
  assert.match(sql, /grant select on public\.driver_profiles to authenticated/i);
  assert.match(sql, /create policy driver_profiles_select_self[\s\S]*?for select to authenticated[\s\S]*?using\s*\(user_id = \(select auth\.uid\(\)\)\)/i);
  assert.doesNotMatch(sql, /create policy\s+\w+\s+on public\.driver_profiles\s+for\s+(insert|update|delete|all)/i);
});

test("aprovação exige aprovador e data em conjunto", () => {
  const definition = tableDefinition("driver_profiles");
  assert.match(definition, /check\s*\(\(approved_by is null\) = \(approved_at is null\)\)/i);
});
