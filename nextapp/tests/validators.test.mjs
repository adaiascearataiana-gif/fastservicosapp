process.env.SUPABASE_URL ??= "https://unit-test.supabase.co";
process.env.SUPABASE_KEY ??= "unit-test-publishable-key";

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  dataOk,
  paginaSegura,
  NaoAutorizado,
  FalhaValidacaoAcesso,
  AcessoNegado,
  validarAcessoSupabase,
  validarPermissaoSupabase,
  listarClientes,
  filtroQuery,
} from "../src/lib/supabase.ts";

test("paginaSegura normaliza entradas ausentes ou inválidas", () => {
  for (const valor of ["", " ", "abc", "Infinity", "-2", "0", "0x10", "1e3"]) {
    assert.equal(paginaSegura(valor), 1, `valor: ${JSON.stringify(valor)}`);
  }
});

test("paginaSegura preserva inteiros positivos e trunca frações", () => {
  assert.equal(paginaSegura("1"), 1);
  assert.equal(paginaSegura("2.9"), 2);
  assert.equal(paginaSegura("0007"), 7);
});

test("paginaSegura limita offsets extremos", () => {
  assert.equal(paginaSegura("999999999999999999999"), 100_000);
});

test("dataOk aceita datas reais em formato ISO", () => {
  assert.equal(dataOk("2026-12-25"), true);
  assert.equal(dataOk("2024-02-29"), true);
});

test("dataOk rejeita datas impossíveis e formatos inválidos", () => {
  for (const valor of ["2025-02-29", "2026-13-01", "2026-04-31", "25/12/2026", "", "2026-2-05"]) {
    assert.equal(dataOk(valor), false, `data: ${JSON.stringify(valor)}`);
  }
});


test("validarAcessoSupabase confirma usuário e autorização FAST", async () => {
  const originalFetch = globalThis.fetch;
  const chamadas = [];
  globalThis.fetch = async (url, init) => {
    chamadas.push({ url: String(url), init });
    return new Response(chamadas.length === 1 ? JSON.stringify({ id: "usuario-teste" }) : "true", {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  try {
    await validarAcessoSupabase("token-de-teste");
    assert.equal(chamadas.length, 2);
    assert.match(chamadas[0].url, /\/auth\/v1\/user$/);
    assert.match(chamadas[1].url, /\/rpc\/fast_autorizado$/);
    assert.equal(new Headers(chamadas[0].init.headers).get("Authorization"), "Bearer token-de-teste");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarAcessoSupabase rejeita sessão inválida sem consultar permissões", async () => {
  const originalFetch = globalThis.fetch;
  let chamadas = 0;
  globalThis.fetch = async () => {
    chamadas += 1;
    return new Response("{}", { status: 401 });
  };
  try {
    await assert.rejects(validarAcessoSupabase("token-expirado"), NaoAutorizado);
    assert.equal(chamadas, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarAcessoSupabase rejeita usuário sem autorização FAST", async () => {
  const originalFetch = globalThis.fetch;
  let chamadas = 0;
  globalThis.fetch = async () => {
    chamadas += 1;
    return new Response(chamadas === 1 ? "{}" : "false", { status: 200 });
  };
  try {
    await assert.rejects(validarAcessoSupabase("token-sem-acesso"), NaoAutorizado);
    assert.equal(chamadas, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarAcessoSupabase preserva sessão quando há falha de rede", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new TypeError("network unavailable");
  };
  try {
    await assert.rejects(validarAcessoSupabase("token-teste"), FalhaValidacaoAcesso);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarAcessoSupabase não transforma erro do RPC em logout", async () => {
  const originalFetch = globalThis.fetch;
  let chamadas = 0;
  globalThis.fetch = async () => {
    chamadas += 1;
    return new Response("{}", { status: chamadas === 1 ? 200 : 503 });
  };
  try {
    await assert.rejects(validarAcessoSupabase("token-teste"), FalhaValidacaoAcesso);
    assert.equal(chamadas, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarAcessoSupabase trata RPC 401 como sessão não autorizada", async () => {
  const originalFetch = globalThis.fetch;
  let chamadas = 0;
  globalThis.fetch = async () => {
    chamadas += 1;
    return new Response(chamadas === 1 ? "{}" : "{}", { status: chamadas === 1 ? 200 : 401 });
  };
  try {
    await assert.rejects(validarAcessoSupabase("token-revogado"), NaoAutorizado);
    assert.equal(chamadas, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarAcessoSupabase não trata RPC 403 como sessão revogada", async () => {
  const originalFetch = globalThis.fetch;
  let chamadas = 0;
  globalThis.fetch = async () => {
    chamadas += 1;
    return new Response("{}", { status: chamadas === 1 ? 200 : 403 });
  };
  try {
    await assert.rejects(validarAcessoSupabase("token-teste"), FalhaValidacaoAcesso);
    assert.equal(chamadas, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarAcessoSupabase não trata Auth 403 como sessão revogada", async () => {
  const originalFetch = globalThis.fetch;
  let chamadas = 0;
  globalThis.fetch = async () => {
    chamadas += 1;
    return new Response("{}", { status: 403 });
  };
  try {
    await assert.rejects(validarAcessoSupabase("token-teste"), FalhaValidacaoAcesso);
    assert.equal(chamadas, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarAcessoSupabase trata resposta malformada do RPC como falha temporária", async () => {
  const originalFetch = globalThis.fetch;
  let chamadas = 0;
  globalThis.fetch = async () => {
    chamadas += 1;
    return new Response(chamadas === 1 ? "{}" : "not-json", { status: 200 });
  };
  try {
    await assert.rejects(validarAcessoSupabase("token-teste"), FalhaValidacaoAcesso);
    assert.equal(chamadas, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarAcessoSupabase não confunde erro 5xx do Auth com sessão revogada", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 503 });
  try {
    await assert.rejects(validarAcessoSupabase("token-teste"), FalhaValidacaoAcesso);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarAcessoSupabase usa GET sem cache no Auth e POST sem cache no RPC", async () => {
  const originalFetch = globalThis.fetch;
  const chamadas = [];
  globalThis.fetch = async (url, init) => {
    chamadas.push({ url: String(url), init });
    return new Response(chamadas.length === 1 ? "{}" : "true", { status: 200 });
  };
  try {
    await validarAcessoSupabase("token-teste");
    assert.equal(chamadas[0].init.method, "GET");
    assert.equal(chamadas[0].init.cache, "no-store");
    assert.equal(chamadas[1].init.method, "POST");
    assert.equal(chamadas[1].init.cache, "no-store");
    assert.equal(chamadas[1].init.body, "{}");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("filtroQuery ignora datas impossíveis e mantém datas válidas", () => {
  const filtros = {
    cliente: "",
    status: "",
    exec: "",
    ini: "2026-02-30",
    fim: "2026-12-25",
  };
  const query = filtroQuery(filtros).join("&");
  assert.equal(query.includes("data=gte."), false);
  assert.equal(query.includes("data=lte.2026-12-25"), true);
});


const sqlPermissoes = readFileSync(new URL("../sql/fastlog4-security-foundation.draft.sql", import.meta.url), "utf8");

test("matriz SQL preserva os cinco papéis legados como valores distintos", () => {
  for (const role of ["administrador", "financeiro", "atendimento", "entregador", "motorista"]) {
    assert.match(sqlPermissoes, new RegExp("'" + role + "'"));
  }
  assert.match(sqlPermissoes, /legacy_role text null/);
  assert.match(sqlPermissoes, /legacy_role in \('administrador','financeiro','atendimento','entregador','motorista'\)/);
});

test("permissões individuais explícitas prevalecem sobre o padrão do papel", () => {
  assert.match(sqlPermissoes, /select a\.allowed[\s\S]*?from public\.fast_permissions a[\s\S]*?select rp\.allowed[\s\S]*?from public\.fast_role_permissions rp[\s\S]*?false/s);
  assert.match(sqlPermissoes, /on conflict \(legacy_role, module, action\) do nothing/);
});

test("catálogo de permissões por papel tem RLS e não concede escrita", () => {
  assert.match(sqlPermissoes, /alter table public\.fast_role_permissions enable row level security/);
  assert.match(sqlPermissoes, /create policy fast_role_permissions_read_admin[\s\S]*?for select to authenticated/);
  assert.match(sqlPermissoes, /revoke all on public\.fast_role_permissions from anon, authenticated/);
  assert.match(sqlPermissoes, /grant select on public\.fast_role_permissions to authenticated/);
  assert.doesNotMatch(sqlPermissoes, /grant (insert|update|delete|all) on public\.fast_role_permissions to authenticated/i);
});


test("validarPermissaoSupabase consulta módulo e ação no servidor", async () => {
  const originalFetch = globalThis.fetch;
  let chamada;
  globalThis.fetch = async (url, init) => {
    chamada = { url: String(url), init };
    return new Response("true", { status: 200 });
  };
  try {
    await validarPermissaoSupabase("token-teste", "logistica", "view");
    assert.match(chamada.url, /\/rpc\/fast_has_permission$/);
    assert.equal(chamada.init.method, "POST");
    assert.equal(chamada.init.cache, "no-store");
    assert.deepEqual(JSON.parse(chamada.init.body), { p_module: "logistica", p_action: "view" });
    assert.equal(new Headers(chamada.init.headers).get("Authorization"), "Bearer token-teste");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarPermissaoSupabase nega por padrão quando RPC retorna false", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("false", { status: 200 });
  try {
    await assert.rejects(validarPermissaoSupabase("token-teste", "financeiro", "view"), AcessoNegado);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarPermissaoSupabase não encerra sessão em falha 403 ou 5xx", async () => {
  const originalFetch = globalThis.fetch;
  try {
    for (const status of [403, 500, 503]) {
      globalThis.fetch = async () => new Response("{}", { status });
      await assert.rejects(
        validarPermissaoSupabase("token-teste", "rh", "view"),
        FalhaValidacaoAcesso,
      );
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("validarPermissaoSupabase trata 401 como sessão inválida", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 401 });
  try {
    await assert.rejects(validarPermissaoSupabase("token-expirado", "rh", "view"), NaoAutorizado);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("consultas de dados não confundem HTTP 403 com sessão expirada", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("{}", { status: 403 });
    await assert.rejects(
      listarClientes("token-teste", "", 1),
      FalhaValidacaoAcesso,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("consultas de dados tratam HTTP 401 como sessão inválida", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("{}", { status: 401 });
    await assert.rejects(
      listarClientes("token-expirado", "", 1),
      NaoAutorizado,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("vínculos de perfil usam chaves e tipos confirmados no Supabase", () => {
  assert.match(sqlPermissoes, /employee_id uuid null references public\.funcionarios\(id\) on delete set null/);
  assert.match(sqlPermissoes, /driver_id bigint null references public\.motoristas\(id\) on delete set null/);
  assert.match(sqlPermissoes, /customer_id bigint null references public\.clientes\(id\) on delete set null/);
});
