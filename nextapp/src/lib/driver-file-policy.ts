import type { DriverAccessResult } from "./driver-access.ts";
import type { DriverRouteAccessResult } from "./driver-route-access.ts";

export type DriverFileKind = "identity_document" | "vehicle_document" | "delivery_photo" | "delivery_receipt";
export type DriverFileMime = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

export interface DriverFileMetadata {
  readonly kind: DriverFileKind;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly originalName: string;
}

export type DriverFileAuthorization =
  | { readonly scope: "driver"; readonly access: DriverAccessResult }
  | { readonly scope: "route"; readonly access: DriverRouteAccessResult };

export type DriverFilePolicyResult =
  | { readonly ok: true; readonly objectKeyPrefix: string; readonly maxBytes: number; readonly signedUrlTtlSeconds: 600 }
  | { readonly ok: false; readonly reason:
      | "authorization_required"
      | "scope_mismatch"
      | "unsupported_mime"
      | "invalid_size"
      | "file_too_large"
      | "invalid_filename"
    };

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MAX_DELIVERY_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME = new Set<DriverFileMime>([
  "image/jpeg", "image/png", "image/webp", "application/pdf",
]);

function safeName(value: string): string | null {
  const name = value.trim().normalize("NFKC");
  if (!name || name.length > 160 || /[\\/\\\\\u0000-\u001f]/.test(name) ||
      name === "." || name === "..") return null;
  return name;
}

/**
 * Política pura para o futuro endpoint server-side de upload.
 * A autorização deve ser obtida da sessão autenticada e dos repositórios
 * tenant-scoped; o navegador nunca escolhe tenant, driver ou object key.
 * Persistir somente o object key, nunca URL assinada de longa duração.
 */
export function resolveDriverFilePolicy(input: {
  readonly authorization: DriverFileAuthorization | null | undefined;
  readonly metadata: DriverFileMetadata;
}): DriverFilePolicyResult {
  const auth = input.authorization;
  if (!auth) return { ok: false, reason: "authorization_required" };
  const kind = input.metadata.kind;
  const isDocument = kind === "identity_document" || kind === "vehicle_document";
  if (isDocument) {
    if (auth.scope !== "driver" || !auth.access.ok) {
      return { ok: false, reason: auth.scope === "driver" ? "authorization_required" : "scope_mismatch" };
    }
  } else if (auth.scope !== "route" || !auth.access.ok) {
    return { ok: false, reason: auth.scope === "route" ? "authorization_required" : "scope_mismatch" };
  }
  if (!ALLOWED_MIME.has(input.metadata.mimeType as DriverFileMime)) {
    return { ok: false, reason: "unsupported_mime" };
  }
  const maxBytes = isDocument ? MAX_DOCUMENT_BYTES : MAX_DELIVERY_BYTES;
  if (!Number.isSafeInteger(input.metadata.sizeBytes) || input.metadata.sizeBytes <= 0) {
    return { ok: false, reason: "invalid_size" };
  }
  if (input.metadata.sizeBytes > maxBytes) return { ok: false, reason: "file_too_large" };
  if (!safeName(input.metadata.originalName)) return { ok: false, reason: "invalid_filename" };

  const prefix = isDocument
    ? `tenants/${auth.scope === "driver" && auth.access.ok ? auth.access.tenantId : ""}/drivers/${auth.scope === "driver" && auth.access.ok ? auth.access.driverId : ""}/documents`
    : `tenants/${auth.scope === "route" && auth.access.ok ? auth.access.tenantId : ""}/routes/${auth.scope === "route" && auth.access.ok ? auth.access.routeId : ""}/proofs`;
  return { ok: true, objectKeyPrefix: prefix, maxBytes, signedUrlTtlSeconds: 600 };
}
