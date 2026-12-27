process.env.SUPABASE_URL ??= "https://unit-test.supabase.co";
process.env.SUPABASE_KEY ??= "unit-test-publishable-key";

import test from "node:test";
import assert from "node:assert/strict";
import {
  listarRotas,
  totais,
  listarPendentes,
  listarDespesas,
  listarClientes,
  NaoAutorizado,
  FalhaValidacaoAcesso,
} from "../src/lib/supabase.ts";

const consultas = [
  ["listarRotas", () => listarRotas("token-teste", {
    cliente: "", status: "", exec: "", ini: "", fim: "",
  }, 1)],
  ["totais", () => totais("token-teste", {
    cliente: "", status: "", exec: "", ini: "", fim: "",
  })],
  ["listarPendentes", () => listarPendentes("token-teste")],
  ["listarDespesas", () => listarDespesas("token-teste", {
    ini: "", fim: "", busca: "",
  }, 1)],
  ["listarClientes", () => listarClientes("token-teste", "", 1)],
];

for (const [nome, executar] of consultas) {
  test(`${nome} trata HTTP 401 como sessão não autorizada`, async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response("{}", { status: 401 });
    try {
      await assert.rejects(executar(), NaoAutorizado);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test(`${nome} preserva a sessão em HTTP 403 de privilégio/configuração`, async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response("{}", { status: 403 });
    try {
      await assert.rejects(executar(), FalhaValidacaoAcesso);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
}


test("listarClientes aplica busca, paginação e autorização no servidor", async () => {
  const originalFetch = globalThis.fetch;
  let chamada;
  globalThis.fetch = async (url, init) => {
    chamada = { url: String(url), init };
    return new Response(JSON.stringify([{ id: 7, nome: "Cliente teste", telefone: "85999990000" }]), {
      status: 200,
      headers: { "content-range": "0-29/1" },
    });
  };
  try {
    const resultado = await listarClientes("token-teste", "Cliente teste", 2);
    assert.equal(resultado.total, 1);
    assert.equal(resultado.linhas[0].nome, "Cliente teste");
    assert.match(chamada.url, /nome=ilike\.\*Cliente%20teste\*/);
    assert.match(chamada.url, /offset=30/);
    assert.equal(new Headers(chamada.init.headers).get("authorization"), "Bearer token-teste");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("listarDespesas preserva busca e intervalo de datas na consulta autenticada", async () => {
  const originalFetch = globalThis.fetch;
  const chamadas = [];
  globalThis.fetch = async (url, init) => {
    chamadas.push({ url: String(url), init });
    if (chamadas.length === 1) {
      return new Response(JSON.stringify([{ id: 1, descricao: "Combustível", local: "Fortaleza", categoria: "Veículo", data: "2026-12-01", valor: 50 }]), {
        status: 200,
        headers: { "content-range": "0-29/1" },
      });
    }
    return new Response(JSON.stringify([{ valor: 50 }]), { status: 200 });
  };
  try {
    const resultado = await listarDespesas("token-teste", {
      busca: "Combustível", ini: "2026-12-01", fim: "2026-12-31",
    }, 1);
    assert.equal(resultado.total, 1);
    assert.equal(resultado.soma, 50);
    assert.match(chamadas[0].url, /descricao\.ilike/);
    assert.match(chamadas[0].url, /data=gte\.2026-12-01/);
    assert.match(chamadas[0].url, /data=lte\.2026-12-31/);
    assert.equal(new Headers(chamadas[0].init.headers).get("authorization"), "Bearer token-teste");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
