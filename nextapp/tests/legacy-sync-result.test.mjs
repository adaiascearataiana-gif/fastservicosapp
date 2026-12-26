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

test("falha HTTP ao excluir na nuvem não é contabilizada como sincronizada", () => {
  const deletion = syncSource.match(/async function apagar\(tabela, ids\) \{([\s\S]*?)\n  \}\n  \/\/ Só apaga da nuvem/);
  assert.ok(deletion, "rotina de exclusão remota precisa existir");
  assert.match(deletion[1], /if \(!resposta\.ok\)/);
  assert.match(deletion[1], /throw new Error\('DELETE '/);
  assert.ok(deletion[1].indexOf("if (!resposta.ok)") < deletion[1].indexOf("marcarRecente(tabela, lote)"));
});

test("pedido local não apaga a origem remota já enfileirada", () => {
  const request = syncSource.match(/function pedir\(tipo, remota\) \{([\s\S]*?)\n  \}/);
  assert.ok(request, "fila precisa expor a função de enfileiramento");
  assert.match(request[1], /syncRemota = syncRemota \|\| remota === true;/);
  assert.doesNotMatch(request[1], /if \(remota\) syncRemota = true; else syncRemota = false;/);
});
