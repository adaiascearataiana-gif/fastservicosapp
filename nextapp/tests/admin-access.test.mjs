import test from "node:test";
import assert from "node:assert/strict";
import { isFastAdminEmail } from "../src/lib/admin-access.ts";

test("permits only an email explicitly listed in the server allowlist", () => {
  assert.equal(isFastAdminEmail("admin@example.com", "admin@example.com"), true);
  assert.equal(isFastAdminEmail("ADMIN@example.com", "admin@example.com"), true);
  assert.equal(isFastAdminEmail("user@example.com", "admin@example.com"), false);
  assert.equal(isFastAdminEmail("admin@example.com.attacker.test", "admin@example.com"), false);
  assert.equal(isFastAdminEmail("prefix-admin@example.com", "admin@example.com"), false);
  assert.equal(isFastAdminEmail("admin@example.com", "*.example.com"), false);
});

test("fails closed when the allowlist is absent, empty or malformed", () => {
  for (const configured of [undefined, "", " , ; \n "]) {
    assert.equal(isFastAdminEmail("admin@example.com", configured), false);
  }
  assert.equal(isFastAdminEmail("", "admin@example.com"), false);
  assert.equal(isFastAdminEmail(null, "admin@example.com"), false);
});

test("supports multiple explicitly configured administrators", () => {
  assert.equal(
    isFastAdminEmail("second@example.com", "first@example.com; second@example.com"),
    true,
  );
  assert.equal(
    isFastAdminEmail("third@example.com", "first@example.com,second@example.com"),
    false,
  );
});
