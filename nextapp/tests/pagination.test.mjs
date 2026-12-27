process.env.SUPABASE_URL ??= "https://unit-test.supabase.co";
process.env.SUPABASE_KEY ??= "unit-test-publishable-key";

import test from "node:test";
import assert from "node:assert/strict";
import {
  totais,
  listarPendentes,
  listarDespesas,
} from "../src/lib/supabase.ts";

test("totais percorre todas as páginas antes de somar", async () => {
  const originalFetch = globalThis.fetch;
  const offsets = [];
  globalThis.fetch = async (url) => {
    const parsed = new URL(String(url));
    offsets.push(parsed.searchParams.get("offset"));
    const rows = parsed.searchParams.get("offset") === "0"
      ? Array.from({ length: 1000 }, () => ({ valor: 2, status: "Recebido" }))
      : [{ valor: 5, status: "Pendente" }, { valor: 7, status: "Recebido" }];
    return new Response(JSON.stringify(rows), { status: 200 });
  };
  try {
    const resultado = await totais("token-teste", {
      cliente: "", status: "", exec: "", ini: "", fim: "",
    });
    assert.deepEqual(offsets, ["0", "1000"]);
    assert.deepEqual(resultado, { recebido: 2007, pendente: 5 });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("listarPendentes agrega registros além do limite de 1.000", async () => {
  const originalFetch = globalThis.fetch;
  const offsets = [];
  globalThis.fetch = async (url) => {
    const parsed = new URL(String(url));
    offsets.push(parsed.searchParams.get("offset"));
    const inicio = Number(parsed.searchParams.get("offset"));
    const quantidade = inicio === 0 ? 1000 : 1;
    const rows = Array.from({ length: quantidade }, (_, i) => ({
      id: inicio + i + 1,
      data: "2026-12-25",
      cliente: "Cliente",
      origem: "Origem",
      destino: "Destino",
      pagamento: "PIX",
      status: "Pendente",
      statusexecucao: "EM ROTA",
      valor: 10,
    }));
    return new Response(JSON.stringify(rows), { status: 200 });
  };
  try {
    const resultado = await listarPendentes("token-teste");
    assert.deepEqual(offsets, ["0", "1000"]);
    assert.equal(resultado.length, 1001);
    assert.equal(resultado.at(-1).id, 1001);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("listarDespesas calcula a soma filtrada em consulta paginada separada", async () => {
  const originalFetch = globalThis.fetch;
  const chamadas = [];
  globalThis.fetch = async (url) => {
    const parsed = new URL(String(url));
    chamadas.push(parsed.searchParams.toString());
    if (parsed.searchParams.get("select") === "id,descricao,local,categoria,data,valor") {
      return new Response(JSON.stringify(Array.from({ length: 30 }, (_, id) => ({
        id: id + 1, descricao: "Despesa", local: "Base",
        categoria: "Operação", data: "2026-12-25", valor: 1,
      }))), {
        status: 200,
        headers: { "Content-Range": "0-29/31" },
      });
    }
    return new Response(JSON.stringify(Array.from({ length: 31 }, () => ({ valor: 4 }))), {
      status: 200,
    });
  };
  try {
    const resultado = await listarDespesas("token-teste", {
      ini: "", fim: "", busca: "",
    }, 1);
    assert.equal(resultado.linhas.length, 30);
    assert.equal(resultado.total, 31);
    assert.equal(resultado.soma, 124);
    assert.equal(chamadas.length, 2);
    assert.ok(chamadas[1].includes("order=id.asc"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
