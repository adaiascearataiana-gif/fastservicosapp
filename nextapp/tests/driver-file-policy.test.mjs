import test from "node:test";
import assert from "node:assert/strict";
import { resolveDriverFilePolicy } from "../src/lib/driver-file-policy.ts";

const driverAuth = {
  scope: "driver",
  access: { ok: true, driverId: 42, tenantId: "empresa-a", authUserId: "auth-a" },
};
const itemAuth = {
  scope: "delivery_item",
  access: { ok: true, itemId: 501, tenantId: "empresa-a", routeId: 1001, driverId: 42, operation: "upload_photo" },
};
const document = {
  kind: "identity_document",
  mimeType: "image/jpeg",
  sizeBytes: 1024,
  originalName: "cnh-frente.jpg",
};
const proof = {
  kind: "delivery_photo",
  mimeType: "image/webp",
  sizeBytes: 2048,
  originalName: "entrega.webp",
};

test("autoriza documento pessoal somente com vínculo aprovado do motorista", () => {
  const result = resolveDriverFilePolicy({ authorization: driverAuth, metadata: document });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.objectKeyPrefix, "tenants/empresa-a/drivers/42/documents");
    assert.equal(result.signedUrlTtlSeconds, 600);
  }
});

test("autoriza comprovante somente com autorização do item de entrega", () => {
  const result = resolveDriverFilePolicy({ authorization: itemAuth, metadata: proof });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.objectKeyPrefix, "tenants/empresa-a/delivery-items/501/proofs");
  }
});

test("nega ausência de autorização e troca indevida de escopo", () => {
  assert.deepEqual(resolveDriverFilePolicy({ authorization: null, metadata: document }),
    { ok: false, reason: "authorization_required" });
  assert.deepEqual(resolveDriverFilePolicy({ authorization: itemAuth, metadata: document }),
    { ok: false, reason: "scope_mismatch" });
  assert.deepEqual(resolveDriverFilePolicy({ authorization: driverAuth, metadata: proof }),
    { ok: false, reason: "scope_mismatch" });
});

test("nega autorização negada", () => {
  assert.deepEqual(resolveDriverFilePolicy({
    authorization: { scope: "driver", access: { ok: false, reason: "driver_not_approved" } },
    metadata: document,
  }), { ok: false, reason: "authorization_required" });
});

test("restringe MIME e tamanho dos arquivos", () => {
  assert.deepEqual(resolveDriverFilePolicy({
    authorization: driverAuth, metadata: { ...document, mimeType: "text/html" },
  }), { ok: false, reason: "unsupported_mime" });
  assert.deepEqual(resolveDriverFilePolicy({
    authorization: driverAuth, metadata: { ...document, sizeBytes: 10 * 1024 * 1024 + 1 },
  }), { ok: false, reason: "file_too_large" });
  assert.deepEqual(resolveDriverFilePolicy({
    authorization: itemAuth, metadata: { ...proof, sizeBytes: 8 * 1024 * 1024 + 1 },
  }), { ok: false, reason: "file_too_large" });
  assert.deepEqual(resolveDriverFilePolicy({
    authorization: itemAuth, metadata: { ...proof, sizeBytes: 0 },
  }), { ok: false, reason: "invalid_size" });
});

test("rejeita nome de arquivo com caminho ou traversal", () => {
  for (const originalName of ["../segredo.pdf", "pasta\\arquivo.pdf", "", ".."]) {
    assert.deepEqual(resolveDriverFilePolicy({
      authorization: driverAuth, metadata: { ...document, originalName },
    }), { ok: false, reason: "invalid_filename" });
  }
});

test("nega envio de comprovante quando a autorização da rota é somente leitura", () => {
  assert.deepEqual(resolveDriverFilePolicy({
    authorization: {
      scope: "delivery_item",
      access: { ...itemAuth.access, operation: "view" },
    },
    metadata: proof,
  }), { ok: false, reason: "route_upload_permission_required" });
});

test("rejeita identificadores que poderiam alterar o prefixo do objeto", () => {
  assert.deepEqual(resolveDriverFilePolicy({
    authorization: {
      scope: "delivery_item",
      access: { ...itemAuth.access, itemId: "../outro-item" },
    },
    metadata: proof,
  }), { ok: false, reason: "invalid_scope_identifier" });
  assert.deepEqual(resolveDriverFilePolicy({
    authorization: {
      scope: "driver",
      access: { ...driverAuth.access, tenantId: "empresa/a" },
    },
    metadata: document,
  }), { ok: false, reason: "invalid_scope_identifier" });
});
