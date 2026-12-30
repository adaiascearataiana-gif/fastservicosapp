process.env.SUPABASE_URL ??= "https://unit-test.supabase.co";
process.env.SUPABASE_KEY ??= "unit-test-publishable-key";

import test from "node:test";
import assert from "node:assert/strict";
import { renovarSessaoSupabase } from "../src/lib/supabase.ts";

test("renovarSessaoSupabase usa refresh token e devolve os tokens rotacionados", async () => {
  const originalFetch = globalThis.fetch;
  let chamada;
  globalThis.fetch = async (url, init) => {
    chamada = { url: String(url), init };
    return new Response(JSON.stringify({
      access_token: "novo-access",
      refresh_token: "novo-refresh",
      expires_in: 3600,
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const resultado = await renovarSessaoSupabase("refresh-anterior");
    assert.deepEqual(resultado, {
      token: "novo-access",
      refreshToken: "novo-refresh",
      expiraEm: 3600,
    });
    assert.match(chamada.url, /\/auth\/v1\/token\?grant_type=refresh_token$/);
    assert.equal(chamada.init.method, "POST");
    assert.equal(chamada.init.cache, "no-store");
    assert.deepEqual(JSON.parse(chamada.init.body), { refresh_token: "refresh-anterior" });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("renovarSessaoSupabase classifica refresh revogado como inválido", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("{}", { status: 401 });
  try {
    assert.deepEqual(await renovarSessaoSupabase("refresh-revogado"), {
      erro: "invalido",
      status: 401,
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("renovarSessaoSupabase preserva a sessão em falhas temporárias", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("{}", { status: 503 });
    assert.deepEqual(await renovarSessaoSupabase("refresh-teste"), {
      erro: "temporario",
      status: 503,
    });
    globalThis.fetch = async () => {
      throw new TypeError("network unavailable");
    };
    assert.deepEqual(await renovarSessaoSupabase("refresh-teste"), {
      erro: "temporario",
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("renovarSessaoSupabase rejeita resposta sem refresh token rotacionado", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    access_token: "access-sem-refresh",
    expires_in: 3600,
  }), { status: 200 });
  try {
    assert.deepEqual(await renovarSessaoSupabase("refresh-teste"), {
      erro: "temporario",
      status: 502,
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});


import { readFileSync } from "node:fs";
const proxySource = readFileSync(new URL("../src/proxy.ts", import.meta.url), "utf8");

test("proxy limita renovação automática às páginas protegidas do painel", () => {
  for (const path of ["/relatorio/:path*", "/pendentes/:path*", "/despesas/:path*", "/clientes/:path*"]) {
    assert.ok(proxySource.includes(path), `matcher ausente: ${path}`);
  }
  assert.match(proxySource, /fast_refresh/);
  assert.match(proxySource, /fast_expira_em/);
});

test("proxy não limpa cookies quando o serviço de renovação falha temporariamente", () => {
  assert.match(proxySource, /renovada\.erro === "temporario"[\s\S]*?NextResponse\.next\(\)/);
  assert.match(proxySource, /renovada\.erro === "invalido"[\s\S]*?limparCookies\(login\)/);
});


test("proxy persiste o refresh token novo retornado pelo Auth", () => {
  assert.match(proxySource, /COOKIE\.refresh,[\s\S]*?renovada\.refreshToken/);
  assert.match(proxySource, /COOKIE\.access,[\s\S]*?renovada\.token/);
  assert.match(proxySource, /COOKIE\.expires,[\s\S]*?Date\.now\(\) \+ renovada\.expiraEm/);
});


import { readFileSync as readSource } from "node:fs";
const loginSource = readSource(new URL("../src/app/login/page.tsx", import.meta.url), "utf8");
const logoutSource = readSource(new URL("../src/app/sair/route.ts", import.meta.url), "utf8");

test("login grava os três cookies de sessão como HttpOnly e SameSite=Lax", () => {
  for (const cookie of ["fast_token", "fast_refresh", "fast_expira_em"]) {
    assert.ok(loginSource.includes(`jar.set("${cookie}"`), `login não grava ${cookie}`);
  }
  assert.match(loginSource, /httpOnly:\s*true/);
  assert.match(loginSource, /sameSite:\s*"lax"/);
  assert.match(loginSource, /secure:\s*process\.env\.NODE_ENV === "production"/);
});

test("logout valida a origem e remove todos os cookies de sessão", () => {
  assert.match(logoutSource, /if \(!origem \|\| origem !== origemEsperada\)/);
  for (const cookie of ["fast_token", "fast_refresh", "fast_expira_em"]) {
    assert.ok(logoutSource.includes(`jar.delete("${cookie}")`), `logout não remove ${cookie}`);
  }
});
