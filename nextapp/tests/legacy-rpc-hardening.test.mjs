import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("../sql/fastlog4-legacy-rpc-hardening.draft.sql", import.meta.url),
  "utf8",
);

test("rascunho remove execução anônima de RPCs que exigem identidade", () => {
  assert.match(sql, /cliente_atualizar_dados\([\s\S]*?\) from public, anon/);
  assert.match(sql, /fast_eh_admin\(\) from public, anon/);
  assert.match(sql, /to authenticated, service_role/);
});

test("rascunho restringe execução direta da função usada apenas por triggers", () => {
  assert.match(sql, /fast_registrar_apagado\(\)[\s\S]*?from public, anon, authenticated/);
  assert.match(sql, /fast_registrar_apagado\(\) to service_role/);
  assert.match(sql, /AFTER DELETE em clientes e/);
});

test("rascunho preserva RPCs públicas de rastreamento e suporte", () => {
  for (const rpc of [
    "rastrear(text)",
    "suporte_abrir(...)",
    "suporte_enviar(text,text)",
    "suporte_lidas(text)",
    "suporte_meus(text[])",
  ]) {
    assert.ok(sql.includes(rpc), `RPC pública sem justificativa: ${rpc}`);
  }
});
