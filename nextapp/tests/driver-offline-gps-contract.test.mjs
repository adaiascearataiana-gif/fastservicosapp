import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../../app-motorista/index.html", import.meta.url), "utf8");

test("preserva as chaves de cache e filas offline legadas", () => {
  for (const key of ["mot_fila_fotos_v1", "mot_acoes_pendentes_v1", "mot_cache_rotas_v1"]) {
    assert.ok(source.includes(key), `chave legada ausente: ${key}`);
  }
  assert.match(source, /function restaurarCache\(\)/);
  assert.match(source, /function tentarEnvios\(\)/);
  assert.match(source, /function tentarEnviosFotos\(\)/);
});

test("CHEGUEI e conclusão mantêm timestamps e campos operacionais", () => {
  assert.match(source, /chegada_em:agora/);
  assert.match(source, /status:'CONCLUÍDA',data_conclusao:agora,updated_at:agora/);
  assert.match(source, /function acaoPendenteAdd\(tipo,item\)/);
  assert.match(source, /fila\.push\(\{tipo:tipo,item:/);
});

test("fila de ações reenvia em série e conserva ações que falharam", () => {
  const match = source.match(/function tentarEnvios\(\)\s*\{([\s\S]*?)\n\}\s*\/\* ---------- CÂMERA/);
  assert.ok(match, "fila de ações offline precisa existir");
  assert.match(match[1], /chain=chain\.then/);
  assert.match(match[1], /catch\(function\(\)\{restantes\.push\(a\)\}\)/);
  assert.match(match[1], /jset\(K_ACOES,restantes\)/);
});

test("fotos ficam persistidas e só saem da fila após resposta HTTP bem-sucedida", () => {
  const match = source.match(/function enviarFotoPendente\(rec\)\s*\{([\s\S]*?)\n\}\s*function tentarEnviosFotos/);
  assert.ok(match, "rotina de envio de foto precisa existir");
  assert.match(match[1], /fila\[ix\]\.status='enviando';jset\(K_FILA,fila\)/);
  assert.match(match[1], /if\(!r\.ok\)/);
  assert.match(match[1], /fila\[ix\]\.status='ok'/);
  assert.match(match[1], /fila\[ix\]\.status='pendente'/);
});

test("GPS respeita a preferência, interrompe watch e limita frequência de envio", () => {
  assert.match(source, /window\.motGpsPermitido=function\(\)\{return pref\(\)\.gps!==false\}/);
  assert.match(source, /if\(!window\.motGpsPermitido\|\|window\.motGpsPermitido\(\)\)iniciarGPS\(\)/);
  assert.match(source, /function pararGPS\(\)\{if\(ESTADO\.gps\.watch!=null\)/);
  assert.match(source, /if\(\(agora-\(ESTADO\.gps\.ultima\|\|0\)\)<8000\)return/);
});

test("contrato deixa explícitos os limites do legado que não podem ser copiados", () => {
  const patch = source.match(/function patchRota\(item,patchObj\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(patch);
  assert.match(patch[1], /sequencias_itens\?id=eq\./);
  assert.match(patch[1], /data_seq=eq\./);
  assert.doesNotMatch(patch[1], /tenant_id|motorista_id|auth\.uid/);
  const index = source.match(/function baixarIndiceRede\(\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(index);
  assert.match(index[1], /sequencias_itens\?select=id,data_seq,motorista,motorista_id,status/);
  assert.doesNotMatch(index[1], /tenant_id=eq|motorista_id=eq/);
});
