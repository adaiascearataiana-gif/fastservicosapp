import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync(new URL("../src/components/StatusState.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

test("estados compartilhados cobrem carregamento, vazio, erro, offline e sucesso", () => {
  for (const name of ["LoadingState", "EmptyState", "ErrorState", "OfflineState", "SuccessState"]) {
    assert.match(component, new RegExp(`export function ${name}\\b`));
  }
});

test("erros são anunciados como alerta e demais estados como status", () => {
  assert.match(component, /role === "alert" \? "assertive" : "polite"/);
  assert.match(component, /role="alert"/);
  assert.match(component, /aria-live=/);
});

test("estados possuem apresentação responsiva e respeitam movimento reduzido", () => {
  assert.match(styles, /\.fast-state\{/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
});
