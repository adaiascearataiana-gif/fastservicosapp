process.env.SUPABASE_URL ??= "https://unit-test.supabase.co";
process.env.SUPABASE_KEY ??= "unit-test-publishable-key";

import test from "node:test";
import assert from "node:assert/strict";
import {
  validarPermissaoSupabase,
  AcessoNegado,
  FalhaValidacaoAcesso,
  NaoAutorizado,
} from "../src/lib/supabase.ts";

const chamada = (resposta) => async () => resposta;

test("permissão FAST aceita somente resposta booleana true", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = chamada(new Response("true", { status: 200 }));
  try {
    await assert.doesNotReject(
      validarPermissaoSupabase("token-teste", "financeiro", "view"),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("permissão FAST nega acesso quando RPC retorna false", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = chamada(new Response("false", { status: 200 }));
  try {
    await assert.rejects(
      validarPermissaoSupabase("token-teste", "financeiro", "view"),
      AcessoNegado,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("permissão FAST falha fechada para resposta que não seja boolean true", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = chamada(new Response('"true"', { status: 200 }));
  try {
    await assert.rejects(
      validarPermissaoSupabase("token-teste", "financeiro", "view"),
      AcessoNegado,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("permissão FAST trata HTTP 401 como sessão inválida", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = chamada(new Response("{}", { status: 401 }));
  try {
    await assert.rejects(
      validarPermissaoSupabase("token-teste", "financeiro", "view"),
      NaoAutorizado,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("permissão FAST falha fechada para JSON malformado", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = chamada(new Response("não-json", { status: 200 }));
  try {
    await assert.rejects(
      validarPermissaoSupabase("token-teste", "financeiro", "view"),
      FalhaValidacaoAcesso,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("permissão FAST trata HTTP 5xx como falha de validação", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = chamada(new Response("{}", { status: 503 }));
  try {
    await assert.rejects(
      validarPermissaoSupabase("token-teste", "financeiro", "view"),
      FalhaValidacaoAcesso,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("permissão FAST preserva sessão em HTTP 403", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = chamada(new Response("{}", { status: 403 }));
  try {
    await assert.rejects(
      validarPermissaoSupabase("token-teste", "financeiro", "view"),
      FalhaValidacaoAcesso,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("permissão FAST não libera acesso se RPC estiver indisponível", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("rede indisponível");
  };
  try {
    await assert.rejects(
      validarPermissaoSupabase("token-teste", "financeiro", "view"),
      FalhaValidacaoAcesso,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("permissão FAST envia módulo e ação ao RPC server-side", async () => {
  const originalFetch = globalThis.fetch;
  let requisicao;
  globalThis.fetch = async (url, init) => {
    requisicao = { url: String(url), init };
    return new Response("true", { status: 200 });
  };
  try {
    await validarPermissaoSupabase("token-teste", "logistica", "view");
    assert.ok(requisicao.url.endsWith("/rpc/fast_has_permission"));
    assert.equal(requisicao.init.method, "POST");
    assert.equal(requisicao.init.headers.Authorization, "Bearer token-teste");
    assert.deepEqual(JSON.parse(requisicao.init.body), {
      p_module: "logistica",
      p_action: "view",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
