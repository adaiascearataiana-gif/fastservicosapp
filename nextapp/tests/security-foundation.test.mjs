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


test("funções privilegiadas usam SECURITY DEFINER com search_path vazio", () => {
  for (const nome of ["fast_is_admin", "fast_is_owner", "fast_has_permission"]) {
    const inicio = sql.indexOf(`create or replace function public.${nome}`);
    assert.ok(inicio >= 0, `função ausente: ${nome}`);
    const trecho = sql.slice(inicio, sql.indexOf("$$;", inicio) + 3);
    assert.match(trecho, /security definer/i, `${nome} sem SECURITY DEFINER`);
    assert.match(trecho, /set search_path = ''/i, `${nome} sem search_path fixo`);
  }
});

test("cliente não recebe escrita direta nas tabelas da fundação", () => {
  for (const tabela of ["fast_profiles", "fast_permissions", "fast_role_permissions", "fast_audit_logs"]) {
    assert.match(
      sql,
      new RegExp(`revoke all on public\\.${tabela} from anon, authenticated`),
      `revogação ausente: ${tabela}`,
    );
    assert.match(
      sql,
      new RegExp(`grant select on public\\.${tabela} to authenticated`),
      `leitura autenticada ausente: ${tabela}`,
    );
    assert.doesNotMatch(
      sql,
      new RegExp(`grant (insert|update|delete|all) on public\\.${tabela} to (anon|authenticated)`, "i"),
      `escrita direta concedida: ${tabela}`,
    );
  }
});

test("script pode ser reaplicado sem duplicar a policy do proprietário", () => {
  assert.match(sql, /drop policy if exists fast_profiles_owner_manage on public\\.fast_profiles;[\\s\\S]*?create policy fast_profiles_owner_manage/);
});

test("políticas de auditoria e permissões mantêm escopo administrativo", () => {
  assert.ok(sql.includes("create policy fast_audit_read_admin"));
  assert.ok(sql.includes("create policy fast_permissions_admin_manage"));
  assert.ok(sql.includes("create policy fast_profiles_owner_manage"));
  assert.ok(sql.includes("using ((select public.fast_is_admin()));"));
  assert.ok(sql.includes("using ((select public.fast_is_owner()))"));
});


test("papel padrão do perfil existe na restrição CHECK", () => {
  const defaultRole = sql.match(/role text not null default '([^']+)'/)?.[1];
  assert.ok(defaultRole, "papel padrão não encontrado");
  const allowedRoles = sql.match(/check \(role in \(([^)]+)\)\)/)?.[1] ?? "";
  assert.ok(allowedRoles.includes(`'${defaultRole}'`), `papel padrão fora da restrição CHECK: ${defaultRole}`);
});
