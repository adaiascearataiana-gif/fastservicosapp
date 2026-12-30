import { resolveTenantContextForUser, type TenantRepository } from "./tenant-service.ts";

export interface TenantContextHandlerDependencies {
  getAccessToken: () => Promise<string | null | undefined>;
  supabaseUrl?: string;
  publishableKey?: string;
  fetchImpl?: typeof fetch;
  createRepository: (accessToken: string) => TenantRepository;
}

function validatedSupabaseOrigin(value: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }
  const localHttp =
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
  if (
    (parsed.protocol !== "https:" && !localHttp) ||
    !parsed.hostname ||
    parsed.username ||
    parsed.password ||
    (parsed.pathname !== "/" && parsed.pathname !== "") ||
    parsed.search ||
    parsed.hash
  ) {
    return null;
  }
  return parsed.origin;
}

function jsonNoStore(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

/**
 * HTTP handler independente do Next.js para permitir testes de comportamento.
 * Dependências de sessão, Auth e repositório são injetadas pelo Route Handler.
 */
export async function handleTenantContextRequest(
  request: Request,
  dependencies: TenantContextHandlerDependencies,
): Promise<Response> {
  if (request.method !== "GET") {
    const response = jsonNoStore({ ok: false, reason: "method_not_allowed" }, 405);
    response.headers.set("Allow", "GET");
    return response;
  }

  const tenantId = new URL(request.url).searchParams.get("tenantId")?.trim() ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tenantId)) {
    return jsonNoStore({ ok: false, reason: "invalid_tenant_id" }, 400);
  }

  let token: string | undefined;
  try {
    token = (await dependencies.getAccessToken())?.trim();
  } catch {
    return jsonNoStore({ ok: false, reason: "session_unavailable" }, 503);
  }
  if (!token) {
    return jsonNoStore({ ok: false, reason: "unauthenticated" }, 401);
  }

  const configuredUrl = dependencies.supabaseUrl?.trim();
  const publishableKey = dependencies.publishableKey?.trim();
  const supabaseOrigin = configuredUrl ? validatedSupabaseOrigin(configuredUrl) : null;
  if (!supabaseOrigin || !publishableKey) {
    return jsonNoStore({ ok: false, reason: "configuration_unavailable" }, 503);
  }

  let authResponse: Response;
  try {
    authResponse = await (dependencies.fetchImpl ?? fetch)(new URL("/auth/v1/user", supabaseOrigin), {
      method: "GET",
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return jsonNoStore({ ok: false, reason: "auth_unavailable" }, 503);
  }

  if (authResponse.status === 401) {
    return jsonNoStore({ ok: false, reason: "unauthenticated" }, 401);
  }
  if (!authResponse.ok) {
    return jsonNoStore({ ok: false, reason: "auth_unavailable" }, 503);
  }

  let userId: unknown;
  try {
    const user: unknown = await authResponse.json();
    userId =
      user && typeof user === "object" && "id" in user
        ? (user as { id?: unknown }).id
        : undefined;
  } catch {
    return jsonNoStore({ ok: false, reason: "invalid_auth_response" }, 503);
  }
  if (typeof userId !== "string" || !userId.trim()) {
    return jsonNoStore({ ok: false, reason: "invalid_auth_response" }, 503);
  }

  try {
    const result = await resolveTenantContextForUser({
      authenticatedUserId: userId,
      requestedTenantId: tenantId,
      repository: dependencies.createRepository(token),
    });

    if (!result.ok) {
      if (result.reason === "repository_error") {
        return jsonNoStore({ ok: false, reason: "tenant_service_unavailable" }, 503);
      }
      return jsonNoStore({ ok: false, reason: "tenant_access_denied" }, 403);
    }

    return jsonNoStore(
      { ok: true, tenantId: result.context.tenant.id, membership: "active" },
      200,
    );
  } catch {
    return jsonNoStore({ ok: false, reason: "tenant_service_unavailable" }, 503);
  }
}
