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

test("resumoRelatorios calculates totals, received amount and pending balance", () => {
  const rotas = [
    data.normalizeRota({ id: 1, valor: 100, status: "Recebido", statusexecucao: "CONCLUÍDA" }),
    data.normalizeRota({ id: 2, valor: 50, status: "Pendente", statusexecucao: "EM ROTA" })
  ];
  const despesas = [data.normalizeDespesa({ id: 1, valor: 20 }), data.normalizeDespesa({ id: 2, valor: 5 })];
  const resumo = data.resumoRelatorios(rotas, despesas);
  assert.equal(resumo.total, 2);
  assert.equal(resumo.concluidas, 1);
  assert.equal(resumo.pendentes, 1);
  assert.equal(resumo.valorTotal, 150);
  assert.equal(resumo.valorRecebido, 100);
  assert.equal(resumo.valorPendente, 50);
  assert.equal(resumo.despesasTotal, 25);
  assert.equal(resumo.lucro, 75);
});

test("normalizeRecibo maps receipt metadata and nested route lines", () => {
  const recibo = data.normalizeRecibo({
    id: "12", cliente_nome: "Cliente B", cliente_email: "b@example.test",
    valor: "180.50", status: "confirmado", recibo_numero: "REC-12",
    rotas: [{ id: "4", cliente: "Cliente B", valor: "180.50" }]
  });
  assert.equal(recibo.id, 12);
  assert.equal(recibo.valor, 180.5);
  assert.equal(recibo.numero, "REC-12");
  assert.equal(recibo.rotas[0].id, 4);
  assert.equal(recibo.rotas[0].valor, 180.5);
});

test("normalizePix converts route identifiers and preserves payment status", () => {
  const pix = data.normalizePix({
    id: 8, cliente: "Cliente C", valor: "90", status: "pendente",
    mp_status: "pending", qr_code: "payload", rota_ids: ["3", 4, "invalid"]
  });
  assert.equal(pix.id, 8);
  assert.equal(pix.mpStatus, "pending");
  assert.deepEqual(pix.rotaIds, [3, 4]);
});

test("normalizeRastreamento and normalizeDestino map tracking and destination fields", () => {
  const rastreio = data.normalizeRastreamento({
    motorista_id: "5", motorista_nome: "Adaías", lat: "-3.73", lng: "-38.52",
    precisao: "12", velocidade: "30", updated_at: "2026-12-31T08:00:00Z"
  });
  assert.equal(rastreio.motoristaId, 5);
  assert.equal(rastreio.lat, -3.73);
  assert.equal(rastreio.lng, -38.52);

  const destino = data.normalizeDestino({
    id: "6", nome: "Cliente D", destino: "Aldeota", endereco: "Rua A",
    bairro: "Aldeota", ultima_uso: "2026-12-30"
  });
  assert.equal(destino.id, 6);
  assert.equal(destino.destino, "Aldeota");
  assert.equal(destino.ultimaUso, "2026-12-30");
});

test("normalizers tolerate malformed nested collections without throwing", () => {
  assert.deepEqual(data.normalizeCliente({ id: 1, dados: { documentos: {}, fotos: "bad" } }).documentos, []);
  assert.deepEqual(data.normalizeMotorista({ id: 2, dados: { documentos: null, fotos: [] } }).fotos, []);
  assert.deepEqual(data.normalizeRecibo({ id: 3, rotas: "bad" }).rotas, []);
  assert.deepEqual(data.normalizePix({ id: 4, rota_ids: "bad" }).rotaIds, []);
});

test("formatarBRL uses Brazilian currency formatting", () => {
  assert.equal(data.formatarBRL(1234.5), "R$ 1.234,50");
});

test("normalizePix discards invalid, zero, negative and fractional route identifiers", () => {
  const pix = data.normalizePix({
    id: 9,
    rota_ids: ["2", "invalid", 0, -1, 3.5, "4"],
  });
  assert.deepEqual(pix.rotaIds, [2, 4]);
});

test("normalizeCliente filters malformed entries in nested document and photo lists", () => {
  const cliente = data.normalizeCliente({
    id: 10,
    dados: {
      nome: "Cliente E",
      documentos: [{ nome: "Contrato", link: "/contrato.pdf" }, null, "inválido", 7],
      fotos: [{ nome: "Comprovante", url: "/foto.jpg" }, false, {}],
    },
  });
  assert.equal(cliente.documentos.length, 1);
  assert.equal(cliente.documentos[0].nome, "Contrato");
  assert.equal(cliente.fotos.length, 2);
  assert.equal(cliente.fotos[0].nome, "Comprovante");
});


test("normalizePix rejects coerced booleans, objects, unsafe and non-integer route IDs", () => {
  const pix = data.normalizePix({
    id: 10,
    rota_ids: [true, false, {}, null, "5.2", "1e2", " 6 ", Number.MAX_SAFE_INTEGER + 1, 7],
  });
  assert.deepEqual(pix.rotaIds, [6, 7]);
});


test("normalizeStatus ignores accents and gives completion precedence", () => {
  assert.equal(data.normalizeStatus("Pendente", "CONCLUIDA"), "concluída");
  assert.equal(data.normalizeStatus("Em rota", "FINALIZADA"), "concluída");
  assert.equal(data.normalizeStatus("Pendente", "EM RÓTA"), "em rota");
});

test("normalizeDadosEmpresa maps company registration and contact fields", () => {
  const empresa = data.normalizeDadosEmpresa({
    emp_razaosocial: "FAST Serviços Logística Ltda.",
    emp_nomefantasia: "FAST Log",
    emp_cnpj: "00.000.000/0001-00",
    emp_endereco: "Rua A",
    emp_numero: "100",
    emp_bairro: "Centro",
    emp_cep: "60000-000",
    emp_cidade: "Fortaleza",
    emp_uf: "CE",
    emp_telefone: "8530000000",
    emp_whatsapp: "85999990000",
    emp_email: "contato@example.test",
    emp_logourl: "/logo.png",
  });

  assert.equal(empresa.razaoSocial, "FAST Serviços Logística Ltda.");
  assert.equal(empresa.nomeFantasia, "FAST Log");
  assert.equal(empresa.cnpj, "00.000.000/0001-00");
  assert.equal(empresa.endereco, "Rua A");
  assert.equal(empresa.numero, "100");
  assert.equal(empresa.bairro, "Centro");
  assert.equal(empresa.cep, "60000-000");
  assert.equal(empresa.cidade, "Fortaleza");
  assert.equal(empresa.uf, "CE");
  assert.equal(empresa.telefone, "8530000000");
  assert.equal(empresa.whatsapp, "85999990000");
  assert.equal(empresa.email, "contato@example.test");
  assert.equal(empresa.logoUrl, "/logo.png");
});


test("numeric normalizers reject non-finite and coerced non-numeric values", () => {
  const rota = data.normalizeRota({
    id: true,
    valor: "Infinity",
    status: "Recebido",
    statusexecucao: "CONCLUÍDA",
  });
  assert.equal(rota.id, 0);
  assert.equal(rota.valor, 0);

  const rastreamento = data.normalizeRastreamento({
    motorista_id: {},
    lat: "NaN",
    lng: "-Infinity",
    precisao: true,
    velocidade: "  ",
  });
  assert.equal(rastreamento.motoristaId, 0);
  assert.equal(rastreamento.lat, 0);
  assert.equal(rastreamento.lng, 0);
  assert.equal(rastreamento.precisao, 0);
  assert.equal(rastreamento.velocidade, 0);
});
