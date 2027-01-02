import test from "node:test";
import assert from "node:assert/strict";
import { validateDocumentUpload } from "../src/lib/upload-validation.ts";

const bytes = (...values) => Uint8Array.from(values);

test("accepts valid signatures for supported document formats", () => {
  assert.equal(validateDocumentUpload("application/pdf", 5, bytes(0x25,0x50,0x44,0x46,0x2d)), null);
  assert.equal(validateDocumentUpload("image/jpeg", 3, bytes(0xff,0xd8,0xff)), null);
  assert.equal(validateDocumentUpload("image/png", 8, bytes(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a)), null);
  assert.equal(validateDocumentUpload("image/webp", 12, bytes(0x52,0x49,0x46,0x46,0,0,0,0,0x57,0x45,0x42,0x50)), null);
});

test("rejects spoofed content types, unsupported types and invalid sizes", () => {
  assert.match(validateDocumentUpload("image/png", 3, bytes(0xff,0xd8,0xff)), /não corresponde/);
  assert.match(validateDocumentUpload("text/html", 3, bytes(1,2,3)), /não permitido/);
  assert.match(validateDocumentUpload("application/pdf", 0, bytes()), /Arquivo vazio/);
  assert.match(validateDocumentUpload("application/pdf", 10 * 1024 * 1024 + 1, bytes(1)), /limite/);
  assert.match(validateDocumentUpload("application/pdf", 5, bytes(0x25,0x50,0x44)), /não corresponde/);
});
