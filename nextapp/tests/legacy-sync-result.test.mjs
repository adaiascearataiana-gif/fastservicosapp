import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const syncSource = readFileSync(
  new URL("../../fast-4067.js", import.meta.url),
  "utf8",
);
const queue = syncSource.match(/async function bomba\(\) \{([\s\S]*?)\n  \}\n  async function empurrar/);

test("falha do envio rápido permanece falha após fallback completo bem-sucedido", () => {
  assert.ok(queue, "fila de sincronização precisa existir");
  assert.match(queue[1], /if \(!\(await completa\(remota\)\)\) resultado = false;/);
  assert.doesNotMatch(queue[1], /resultado = await completa\(remota\)/);
});
