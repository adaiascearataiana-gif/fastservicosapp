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

test("helper do banco exige usuário ativo e identidade Auth", () => {
  assert.match(sql, /p\.user_id\s*=\s*\(select auth\.uid\(\)\)/);
  assert.match(sql, /p\.active\s*=\s*true/);
});
