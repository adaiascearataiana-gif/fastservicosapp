import test from "node:test";
import assert from "node:assert/strict";
import {
  listarClientes,
  SupabaseConfigurationError,
} from "../src/lib/supabase.ts";

test("operações Supabase falham explicitamente sem URL ou chave", async () => {
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_KEY;
  const originalFetch = globalThis.fetch;
  let chamadas = 0;
  globalThis.fetch = async () => {
    chamadas += 1;
    return new Response("[]", { status: 200 });
  };
  try {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_KEY;
    await assert.rejects(
      listarClientes("token-sintetico", "", 1),
      SupabaseConfigurationError,
    );

    process.env.SUPABASE_URL = "https://unit-test.supabase.co";
    delete process.env.SUPABASE_KEY;
    await assert.rejects(
      listarClientes("token-sintetico", "", 1),
      SupabaseConfigurationError,
    );
    assert.equal(chamadas, 0, "nenhuma chamada HTTP deve ocorrer sem configuração");
  } finally {
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_KEY;
    else process.env.SUPABASE_KEY = originalKey;
    globalThis.fetch = originalFetch;
  }
});

test("rejeita URL Supabase inválida ou não HTTPS", async () => {
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_KEY;
  process.env.SUPABASE_KEY = "unit-test-publishable-key";
  try {
    for (const url of ["not-a-url", "http://supabase.example.com", "https://example.com/path"]) {
      process.env.SUPABASE_URL = url;
      await assert.rejects(
        listarClientes("token-sintetico", "", 1),
        SupabaseConfigurationError,
      );
    }
  } finally {
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_KEY;
    else process.env.SUPABASE_KEY = originalKey;
  }
});
