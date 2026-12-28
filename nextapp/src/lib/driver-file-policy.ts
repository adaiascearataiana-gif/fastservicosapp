import type { DriverAccessResult } from "./driver-access.ts";
import type { DriverRouteAccessResult } from "./driver-route-access.ts";
import type { DriverDeliveryItemAccessResult } from "./driver-delivery-item-access.ts";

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
  | { readonly scope: "route"; readonly access: DriverRouteAccessResult }
  | { readonly scope: "delivery_item"; readonly access: DriverDeliveryItemAccessResult };

export type DriverFilePolicyResult =
  | { readonly ok: true; readonly objectKeyPrefix: string; readonly maxBytes: number; readonly signedUrlTtlSeconds: 600 }
  | { readonly ok: false; readonly reason:
      | "authorization_required"
      | "scope_mismatch"
      | "route_upload_permission_required"
      | "unsupported_mime"
      | "invalid_size"
      | "file_too_large"
      | "invalid_filename"
      | "invalid_scope_identifier"
    };

const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MAX_DELIVERY_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME = new Set<DriverFileMime>([
  "image/jpeg", "image/png", "image/webp", "application/pdf",
]);

function safeName(value: string): boolean {
  const name = value.trim().normalize("NFKC");
  return Boolean(name) && name.length <= 160 &&
    !/[\\/\\\\\u0000-\u001f]/.test(name) && name !== "." && name !== "..";
}

function safePathSegment(value: string): boolean {
  return /^[a-zA-Z0-9_-]{1,80}$/.test(value);
}

/**
 * Política pura para o futuro endpoint server-side de upload.
 * A autorização deve ser obtida da sessão autenticada e de repositórios
 * tenant-scoped; o navegador nunca escolhe tenant, motorista ou object key.
 * Persistir somente object key, nunca URL assinada de longa duração.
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
    if (auth.scope !== "driver") return { ok: false, reason: "scope_mismatch" };
    if (!auth.access.ok) return { ok: false, reason: "authorization_required" };
  } else {
    if (auth.scope !== "delivery_item") return { ok: false, reason: "scope_mismatch" };
    if (!auth.access.ok) return { ok: false, reason: "authorization_required" };
    if (auth.access.operation !== "upload_photo") {
      return { ok: false, reason: "route_upload_permission_required" };
    }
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

  const tenantId = auth.access.tenantId;
  const resourceId = isDocument
    ? String(auth.scope === "driver" && auth.access.ok ? auth.access.driverId : "")
    : String(auth.scope === "delivery_item" && auth.access.ok ? auth.access.itemId : "");
  if (!safePathSegment(tenantId) || !safePathSegment(resourceId)) {
    return { ok: false, reason: "invalid_scope_identifier" };
  }

  const prefix = isDocument
    ? `tenants/${tenantId}/drivers/${resourceId}/documents`
    : `tenants/${tenantId}/delivery-items/${resourceId}/proofs`;
  return { ok: true, objectKeyPrefix: prefix, maxBytes, signedUrlTtlSeconds: 600 };
}
