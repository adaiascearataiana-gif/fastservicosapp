import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeStatus,
  normalizeRota,
  normalizeCliente,
  normalizeMotorista,
  normalizeDespesa,
  normalizeRecibo,
  normalizePix,
  normalizeRastreamento,
  resumoRelatorios,
} from "../src/lib/data.ts";

test("normalizes route states without losing source status", () => {
  assert.equal(normalizeStatus("CONCLUÍDA", ""), "concluída");
  assert.equal(normalizeStatus("PENDENTE", ""), "pendente");
  assert.equal(normalizeStatus("AGUARDANDO", "EM ROTA"), "em rota");
  const route = normalizeRota({ id: "12", cliente: "Cliente A", status: "PENDENTE", valor: "25.50" });
  assert.equal(route.id, 12);
  assert.equal(route.valor, 25.5);
  assert.equal(route.status, "pendente");
  assert.equal(route.statusBruto, "PENDENTE");
});

test("normalizes client and driver JSON safely, ignoring malformed attachment entries", () => {
  const client = normalizeCliente({
    id: 4,
    nome: "Nome legado",
    dados: {
      nome: "Cliente B",
      documentos: [{ nome: "RG", url: "https://example.test/rg" }, null, "invalid"],
    },
  });
  assert.equal(client.nome, "Cliente B");
  assert.equal(client.documentos.length, 1);
  assert.equal(client.documentos[0].nome, "RG");

  const driver = normalizeMotorista({
    id: 7,
    dados: { nome: "Motorista C", ativo: false, fotos: [{ link: "https://example.test/foto" }] },
  });
  assert.equal(driver.ativo, false);
  assert.equal(driver.fotos[0].url, "https://example.test/foto");
});

test("normalizes expenses, receipts and PIX without trusting malformed arrays", () => {
  const expense = normalizeDespesa({ id: 2, valor: "18.75", forma_pgto: "PIX" });
  assert.equal(expense.valor, 18.75);
  assert.equal(expense.formaPgto, "PIX");

  const receipt = normalizeRecibo({ id: 9, recibo: { numero: "R-9" }, rotas: [null, { id: "3", valor: "10" }] });
  assert.equal(receipt.numero, "R-9");
  assert.deepEqual(receipt.rotas, [{ id: 3, cliente: "—", valor: 10 }]);

  const pix = normalizePix({ id: 5, rota_ids: "3,4" });
  assert.deepEqual(pix.rotaIds, []);
});

test("normalizes tracking and calculates report totals deterministically", () => {
  const tracking = normalizeRastreamento({
    motorista_id: "8", motorista_nome: "Motorista D", lat: "-3.7", lng: "-38.5", velocidade: "22",
  });
  assert.equal(tracking.motoristaId, 8);
  assert.equal(tracking.velocidade, 22);

  const routes = [
    normalizeRota({ id: 1, status: "CONCLUÍDA", valor: 100 }),
    normalizeRota({ id: 2, status: "PENDENTE", valor: 50 }),
  ];
  const expenses = [normalizeDespesa({ id: 1, valor: 20 })];
  assert.deepEqual(resumoRelatorios(routes, expenses), {
    total: 2,
    concluidas: 1,
    pendentes: 1,
    valorTotal: 150,
    valorRecebido: 100,
    valorPendente: 50,
    despesasTotal: 20,
    lucro: 80,
  });
});
