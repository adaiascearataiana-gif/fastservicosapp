import test from "node:test";
import assert from "node:assert/strict";
import { dataOk, paginaSegura } from "../src/lib/supabase.ts";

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
