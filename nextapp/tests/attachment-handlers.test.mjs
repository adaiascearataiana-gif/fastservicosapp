import test from "node:test";
import assert from "node:assert/strict";
import { createAttachmentDeleteHandler, createDownloadRenewHandler, storageObjectName } from "../src/lib/attachment-handlers.ts";

const ROOT = "https://project.example";
const KEY = "public-test-key";
const TOKEN = "synthetic-session-token";
const fileUrl = `${ROOT}/storage/v1/object/sign/documentos/doc-123e4567-e89b-12d3-a456-426614174000.pdf?token=expired`;
const session = async () => ({ token: TOKEN, email: "admin@example.invalid" });

test("DELETE denies unauthenticated requests without calling Storage", async () => {
  let calls = 0;
  const handler = createAttachmentDeleteHandler({ getSession: async () => null, fetcher: async () => { calls++; return new Response(null); }, root: ROOT, key: KEY });
  const response = await handler(new Request("https://app.example/api/upload", { method: "DELETE", body: JSON.stringify({ url: fileUrl }) }));
  assert.equal(response.status, 401);
  assert.equal(calls, 0);
});

test("DELETE rejects foreign origins and malformed object paths before Storage", async () => {
  let calls = 0;
  const handler = createAttachmentDeleteHandler({ getSession: session, fetcher: async () => { calls++; return new Response(null); }, root: ROOT, key: KEY });
  for (const url of ["https://evil.example/storage/v1/object/sign/documentos/doc-123e4567-e89b-12d3-a456-426614174000.pdf", `${ROOT}/storage/v1/object/sign/documentos/../private.pdf`]) {
    const response = await handler(new Request("https://app.example/api/upload", { method: "DELETE", body: JSON.stringify({ url }) }));
    assert.equal(response.status, 400);
  }
  assert.equal(calls, 0);
});

test("DELETE sends only the validated object name with the session token", async () => {
  let request;
  const handler = createAttachmentDeleteHandler({ getSession: session, fetcher: async (url, init) => { request = { url, init }; return new Response(null, { status: 200 }); }, root: ROOT, key: KEY });
  const response = await handler(new Request("https://app.example/api/upload", { method: "DELETE", body: JSON.stringify({ url: fileUrl }) }));
  assert.equal(response.status, 200);
  assert.match(request.url, /\/documentos\/doc-123e4567-e89b-12d3-a456-426614174000\.pdf$/);
  assert.equal(request.init.method, "DELETE");
  assert.equal(request.init.headers.Authorization, `Bearer ${TOKEN}`);
});

test("DELETE reports forbidden and treats already-absent object idempotently", async () => {
  const forbidden = createAttachmentDeleteHandler({ getSession: session, fetcher: async () => new Response(null, { status: 403 }), root: ROOT, key: KEY });
  const absent = createAttachmentDeleteHandler({ getSession: session, fetcher: async () => new Response(null, { status: 404 }), root: ROOT, key: KEY });
  assert.equal((await forbidden(new Request("https://app.example", { method: "DELETE", body: JSON.stringify({ url: fileUrl }) }))).status, 403);
  const response = await absent(new Request("https://app.example", { method: "DELETE", body: JSON.stringify({ url: fileUrl }) }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).jaAusente, true);
});

test("download renewal denies unauthenticated and rejects foreign origins without fetch", async () => {
  let calls = 0;
  const handler = createDownloadRenewHandler({ getSession: async () => null, fetcher: async () => { calls++; return new Response(null); }, root: ROOT, key: KEY });
  assert.equal((await handler(new Request(`https://app.example/api/downloads?url=${encodeURIComponent(fileUrl)}`))).status, 401);
  const authenticated = createDownloadRenewHandler({ getSession: session, fetcher: async () => { calls++; return new Response(null); }, root: ROOT, key: KEY });
  assert.equal((await authenticated(new Request("https://app.example/api/downloads?url=" + encodeURIComponent("https://evil.example/a")))).status, 400);
  assert.equal(calls, 0);
});

test("download renewal requests a fresh signed URL and redirects", async () => {
  let request;
  const handler = createDownloadRenewHandler({ getSession: session, fetcher: async (url, init) => { request = { url, init }; return Response.json({ signedURL: "/object/sign/documentos/new-token" }); }, root: ROOT, key: KEY });
  const response = await handler(new Request(`https://app.example/api/downloads?url=${encodeURIComponent(fileUrl)}`));
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("location"), `${ROOT}/storage/v1/object/sign/documentos/new-token`);
  assert.equal(request.init.method, "POST");
  assert.equal(request.init.headers.Authorization, `Bearer ${TOKEN}`);
  assert.equal(JSON.parse(request.init.body).expiresIn, 3600);
});

test("object-name parser rejects arbitrary names and accepts UUID-prefixed documents", () => {
  assert.equal(storageObjectName(fileUrl, ROOT), "doc-123e4567-e89b-12d3-a456-426614174000.pdf");
  assert.equal(storageObjectName(`${ROOT}/storage/v1/object/sign/documentos/secret.pdf`, ROOT), null);
});

test("DELETE returns 502 on Storage transport failure and 400 on malformed JSON", async () => {
  const network = createAttachmentDeleteHandler({ getSession: session, fetcher: async () => { throw new Error("synthetic network failure"); }, root: ROOT, key: KEY });
  const transport = await network(new Request("https://app.example/api/upload", { method: "DELETE", body: JSON.stringify({ url: fileUrl }) }));
  assert.equal(transport.status, 502);
  const malformed = createAttachmentDeleteHandler({ getSession: session, fetcher: async () => { throw new Error("must not run"); }, root: ROOT, key: KEY });
  const badJson = await malformed(new Request("https://app.example/api/upload", { method: "DELETE", body: "{" }));
  assert.equal(badJson.status, 400);
});

test("session provider failures fail closed for DELETE and download renewal", async () => {
  const getSession = async () => { throw new Error("synthetic auth provider outage"); };
  const del = createAttachmentDeleteHandler({ getSession, fetcher: async () => { throw new Error("must not run"); }, root: ROOT, key: KEY });
  const download = createDownloadRenewHandler({ getSession, fetcher: async () => { throw new Error("must not run"); }, root: ROOT, key: KEY });
  assert.equal((await del(new Request("https://app.example/api/upload", { method: "DELETE", body: JSON.stringify({ url: fileUrl }) }))).status, 503);
  assert.equal((await download(new Request(`https://app.example/api/downloads?url=${encodeURIComponent(fileUrl)}`))).status, 503);
});

test("download renewal rejects Storage redirects to foreign origins", async () => {
  const handler = createDownloadRenewHandler({ getSession: session, fetcher: async () => Response.json({ signedURL: "https://evil.example/collect" }), root: ROOT, key: KEY });
  const response = await handler(new Request(`https://app.example/api/downloads?url=${encodeURIComponent(fileUrl)}`));
  assert.equal(response.status, 502);
  assert.equal(response.headers.get("location"), null);
});

test("download renewal maps upstream authorization and service errors", async () => {
  const forbidden = createDownloadRenewHandler({ getSession: session, fetcher: async () => new Response(null, { status: 403 }), root: ROOT, key: KEY });
  const unavailable = createDownloadRenewHandler({ getSession: session, fetcher: async () => new Response(null, { status: 503 }), root: ROOT, key: KEY });
  assert.equal((await forbidden(new Request(`https://app.example/api/downloads?url=${encodeURIComponent(fileUrl)}`))).status, 403);
  assert.equal((await unavailable(new Request(`https://app.example/api/downloads?url=${encodeURIComponent(fileUrl)}`))).status, 502);
});
