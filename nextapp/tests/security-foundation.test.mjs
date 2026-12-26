import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("../sql/fastlog4-security-foundation.draft.sql", import.meta.url),
  "utf8",
);

test("rascunho limita bypass administrativo à leitura", () => {
  assert.match(
    sql,
    /p_action\s*=\s*'view'\s+and\s+p\.role\s+in\s*\('owner','admin'\)/,
  );
  assert.match(
    sql,
    /ações de mutação exigem[\s\S]*?permissão explícita/,
  );
});

test("rascunho mantém negação por padrão quando não há override nem regra de papel", () => {
  assert.match(
    sql,
    /coalesce\([\s\S]*?select a\.allowed[\s\S]*?select rp\.allowed[\s\S]*?false\s*\)/,
  );
});

test("matriz padrão concede somente leitura", () => {
  const seed = sql.match(
    /insert into public\.fast_role_permissions[\s\S]*?on conflict/,
  )?.[0];
  assert.ok(seed, "seed de permissões por papel não encontrado");
  assert.match(seed, /'view',true/);
  assert.doesNotMatch(seed, /'(create|update|delete|approve|export)'/);
});

test("override individual tem precedência sobre a permissão padrão do papel", () => {
  const override = sql.indexOf("select a.allowed");
  const roleDefault = sql.indexOf("select rp.allowed");
  assert.ok(override >= 0 && roleDefault > override);
});

test("helper do banco exige usuário ativo e identidade Auth", () => {
  assert.match(sql, /p\.user_id\s*=\s*\(select auth\.uid\(\)\)/);
  assert.match(sql, /p\.active\s*=\s*true/);
});
