import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const syncSource = readFileSync(
  new URL("../../fast-4067.js", import.meta.url),
  "utf8",
);
const indexSource = readFileSync(new URL("../../index.html", import.meta.url), "utf8");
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

test("envio rápido aguarda confirmação das exclusões pendentes", () => {
  const push = syncSource.match(/async function empurrar\(\) \{([\s\S]*?)\n  \}\n  async function completa/);
  assert.ok(push, "envio rápido precisa existir");
  assert.match(push[1], /await subirLapides\(novas\)/);
  assert.match(push[1], /Não foi possível confirmar o envio das exclusões pendentes/);
});

test("falha ao enviar exclusões não é marcada como sincronizada", () => {
  const tombstones = syncSource.match(/async function subirLapides\(novas\) \{([\s\S]*?)\n  \}\n\n  \/\* ---------------- fila única/);
  assert.ok(tombstones, "rotina de envio das exclusões precisa existir");
  assert.match(tombstones[1], /return false/);
  assert.match(tombstones[1], /return true/);
  assert.match(tombstones[1], /catch \(e\).*return false/);
  const complete = syncSource.match(/async function completa\(remota\) \{([\s\S]*?)\n  \}\n  function sincronizar/);
  assert.ok(complete, "sincronização completa precisa existir");
  assert.match(complete[1], /await subirLapides\(novas\)/);
  assert.match(complete[1], /okSync = okSync && lapidesOk/);
});


test("sincronizarAgora retorna sucesso somente após envio confirmado", () => {
  const sync = indexSource.match(/async function sincronizarAgora\(\) \{([\s\S]*?)\n    \}\n\n    \/\//);
  assert.ok(sync, "sincronizarAgora precisa existir");
  assert.match(sync[1], /return ok === true;/);
  assert.match(sync[1], /return false;/);
  assert.match(sync[1], /if \(syncEmAndamento\) return false;/);
});

test("restauração de backup retorna confirmação real do envio à nuvem", () => {
  const restore = indexSource.match(/if \(restaurandoBackup\) \{([\\s\\S]*?)\n        \} else \{/);
  assert.ok(restore, "ramo de restauração de backup precisa existir");
  assert.match(restore[1], /const ok = await enviarParaNuvem\(\)/);
  assert.match(restore[1], /return ok === true;/);
  assert.doesNotMatch(restore[1], /return true;/);
});
