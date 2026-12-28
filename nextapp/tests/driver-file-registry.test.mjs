import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync(
  new URL("../sql/driver-file-registry.draft.sql", import.meta.url),
  "utf8",
);

test("registro usa chaves legadas bigint para motorista, rota e item", () => {
  assert.match(sql, /driver_id bigint not null/);
  assert.match(sql, /route_id bigint null/);
  assert.match(sql, /delivery_item_id bigint null/);
});

test("comprovante de entrega exige vínculo ao item e limite de 8 MiB", () => {
  assert.match(sql, /delivery_photo','delivery_receipt'\) and delivery_item_id is not null/);
  assert.match(sql, /size_bytes <= 8388608/);
});

test("metadados aceitam apenas MIME permitido e tamanho geral limitado", () => {
  assert.match(sql, /image\/jpeg','image\/png','image\/webp','application\/pdf/);
  assert.match(sql, /size_bytes > 0 and size_bytes <= 10485760/);
});

test("object key rejeita caminho absoluto, barra invertida e traversal", () => {
  assert.match(sql, /left\(object_key, 1\) <> '\/'/);
  assert.match(sql, /position\(chr\(92\) in object_key\) = 0/);
  assert.match(sql, /position\('\/\.\.\/' in '\/' \|\| object_key \|\| '\/'\) = 0/);
  assert.match(sql, /position\('\/\.\/' in '\/' \|\| object_key \|\| '\/'\) = 0/);
});

test("Data API não recebe privilégios diretos e RLS fica ativado", () => {
  assert.match(sql, /alter table public\.fast_driver_files enable row level security/);
  assert.match(sql, /revoke all on public\.fast_driver_files from public, anon, authenticated/);
  assert.doesNotMatch(sql, /grant (select|insert|update|delete|all).*fast_driver_files.*(anon|authenticated)/i);
});

test("URLs assinadas não são persistidas na tabela", () => {
  assert.doesNotMatch(sql, /signed_url|public_url|document_url/i);
  assert.match(sql, /object_key text not null/);
});
