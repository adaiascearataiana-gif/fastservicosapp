import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { tenantRepositoryForSession } from "@/lib/tenant-repository.server";
import { resolveTenantContextForUser } from "@/lib/tenant-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Rota piloto somente de leitura.
 * Valida o access token no Supabase Auth antes de resolver tenant/membership.
 * Não consulta nem altera tabelas operacionais e não concede permissões de módulo.
 */
export async function GET(request: Request) {
  const token = (await cookies()).get("fast_token")?.value?.trim();
  if (!token) {
    return NextResponse.json({ ok: false, reason: "unauthenticated" }, { status: 401 });
  }

  const tenantId = new URL(request.url).searchParams.get("tenantId")?.trim() ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tenantId)) {
    return NextResponse.json({ ok: false, reason: "invalid_tenant_id" }, { status: 400 });
  }

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const publishableKey = process.env.SUPABASE_KEY?.trim();
  if (!supabaseUrl || !publishableKey) {
    return NextResponse.json({ ok: false, reason: "configuration_unavailable" }, { status: 503 });
  }

  let authResponse: Response;
  try {
    authResponse = await fetch(new URL("/auth/v1/user", supabaseUrl), {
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
    return NextResponse.json({ ok: false, reason: "auth_unavailable" }, { status: 503 });
  }

  if (authResponse.status === 401) {
    return NextResponse.json({ ok: false, reason: "unauthenticated" }, { status: 401 });
  }
  if (!authResponse.ok) {
    return NextResponse.json({ ok: false, reason: "auth_unavailable" }, { status: 503 });
  }

  let userId: unknown;
  try {
    const user: unknown = await authResponse.json();
    userId =
      user && typeof user === "object" && "id" in user
        ? (user as { id?: unknown }).id
        : undefined;
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid_auth_response" }, { status: 503 });
  }
  if (typeof userId !== "string" || !userId.trim()) {
    return NextResponse.json({ ok: false, reason: "invalid_auth_response" }, { status: 503 });
  }

  try {
    const result = await resolveTenantContextForUser({
      authenticatedUserId: userId,
      requestedTenantId: tenantId,
      repository: tenantRepositoryForSession(token),
    });

    if (!result.ok) {
      if (result.reason === "repository_error") {
        return NextResponse.json({ ok: false, reason: "tenant_service_unavailable" }, { status: 503 });
      }
      return NextResponse.json({ ok: false, reason: "tenant_access_denied" }, { status: 403 });
    }

    // Resposta mínima: não expõe dados do tenant nem grants de outros módulos.
    return NextResponse.json(
      { ok: true, tenantId: result.context.tenant.id, membership: "active" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ ok: false, reason: "tenant_service_unavailable" }, { status: 503 });
  }
}
