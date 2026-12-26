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
