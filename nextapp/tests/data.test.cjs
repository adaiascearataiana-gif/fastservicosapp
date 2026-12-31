/* eslint-disable @typescript-eslint/no-require-imports -- Node's test runner executes this CommonJS test file. */
const test = require("node:test");
const assert = require("node:assert/strict");
const data = require("../.test-dist/data.js");

test("normalizeStatus maps completed, in-route and unknown values", () => {
  assert.equal(data.normalizeStatus("Recebido", "CONCLUÍDA"), "concluída");
  assert.equal(data.normalizeStatus("Pendente", "EM ROTA"), "em rota");
  assert.equal(data.normalizeStatus("", ""), "pendente");
});

test("normalizeRota preserves raw status and normalizes numeric fields", () => {
  const rota = data.normalizeRota({
    id: "42", cliente: "Cliente A", origem: "Centro", destino: "Aldeota",
    data: "2026-12-30", status: "Recebido", statusexecucao: "CONCLUÍDA",
    pagamento: "Pix", valor: "125.50"
  });
  assert.equal(rota.id, 42);
  assert.equal(rota.status, "concluída");
  assert.equal(rota.statusBruto, "Recebido");
  assert.equal(rota.valor, 125.5);
});

test("normalizeCliente reads JSON data and legacy top-level fallbacks", () => {
  const cliente = data.normalizeCliente({
    id: 7, nome: "Nome legado", telefone: "85999990000",
    dados: { nome: "Cliente JSON", doc: "123", documentos: [{ nome: "Contrato", link: "/contrato.pdf" }] }
  });
  assert.equal(cliente.nome, "Cliente JSON");
  assert.equal(cliente.telefone, "85999990000");
  assert.equal(cliente.documentos[0].url, "/contrato.pdf");
});

test("normalizeMotorista defaults active unless explicitly false", () => {
  assert.equal(data.normalizeMotorista({ id: 3, dados: { nome: "Motorista" } }).ativo, true);
  assert.equal(data.normalizeMotorista({ id: 4, dados: { ativo: false } }).ativo, false);
});

test("normalizeDespesa supports snake_case payment fields and document links", () => {
  const despesa = data.normalizeDespesa({
    id: "9", descricao: "Combustível", valor: "80.25", forma_pgto: "Cartão",
    documentos: [{ nome: "Nota", link: "/nota.jpg" }]
  });
  assert.equal(despesa.id, 9);
  assert.equal(despesa.formaPgto, "Cartão");
  assert.equal(despesa.documentos[0].url, "/nota.jpg");
});

test("resumoRelatorios calculates totals and received amount", () => {
  const rotas = [
    data.normalizeRota({ id: 1, valor: 100, status: "Recebido", statusexecucao: "CONCLUÍDA" }),
    data.normalizeRota({ id: 2, valor: 50, status: "Pendente", statusexecucao: "EM ROTA" })
  ];
  const despesas = [data.normalizeDespesa({ id: 1, valor: 20 }), data.normalizeDespesa({ id: 2, valor: 5 })];
  const resumo = data.resumoRelatorios(rotas, despesas);
  assert.equal(resumo.total, 2);
  assert.equal(resumo.concluidas, 1);
  assert.equal(resumo.valorTotal, 150);
  assert.equal(resumo.valorRecebido, 100);
  assert.equal(resumo.despesasTotal, 25);
  assert.equal(resumo.lucro, 75);
});

test("formatarBRL uses Brazilian currency formatting", () => {
  assert.equal(data.formatarBRL(1234.5), "R$ 1.234,50");
});
