import test from "node:test";
import assert from "node:assert/strict";
import { fastSessionFromVerifiedUser } from "../src/lib/session-validation.ts";

test("builds a generic session only from a verified user payload", () => {
  assert.deepEqual(
    fastSessionFromVerifiedUser("verified-token", { email: "driver@example.invalid" }),
    { token: "verified-token", email: "driver@example.invalid" },
  );
});

test("rejects missing tokens and untrusted or incomplete user payloads", () => {
  for (const token of [null, undefined, "", "   "]) {
    assert.equal(fastSessionFromVerifiedUser(token, { email: "user@example.invalid" }), null);
  }
  for (const user of [null, undefined, {}, { email: "" }, { email: "   " }, { email: 42 }]) {
    assert.equal(fastSessionFromVerifiedUser("verified-token", user), null);
  }
});

test("does not infer an administrator role from a verified session", () => {
  const session = fastSessionFromVerifiedUser("verified-token", {
    email: "operator@example.invalid",
    role: "admin",
  });
  assert.deepEqual(session, { token: "verified-token", email: "operator@example.invalid" });
  assert.equal("role" in session, false);
});
