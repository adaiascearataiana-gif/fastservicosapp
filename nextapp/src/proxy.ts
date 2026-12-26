import { NextRequest, NextResponse } from "next/server";
import { renovarSessaoSupabase } from "@/lib/supabase";

const COOKIE = {
  access: "fast_token",
  refresh: "fast_refresh",
  expires: "fast_expira_em",
} as const;

function limparCookies(response: NextResponse) {
  for (const name of Object.values(COOKIE)) {
    response.cookies.set(name, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
  }
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export async function proxy(request: NextRequest) {
  const access = request.cookies.get(COOKIE.access)?.value;
  const refresh = request.cookies.get(COOKIE.refresh)?.value;
  const expiresAt = Number(request.cookies.get(COOKIE.expires)?.value ?? 0);

  // Compatibilidade: sessões antigas sem refresh continuam válidas até expirar.
  if (!refresh) return NextResponse.next();

  // Evita renovar a cada navegação; renova com 60 segundos de margem.
  if (access && Number.isFinite(expiresAt) && expiresAt > Date.now() + 60_000) {
    return NextResponse.next();
  }

  const renovada = await renovarSessaoSupabase(refresh);

  if ("erro" in renovada) {
    // Indisponibilidade do Auth não deve apagar uma sessão potencialmente válida.
    if (renovada.erro === "temporario") return NextResponse.next();

    if (renovada.erro === "invalido") {
      const login = NextResponse.redirect(new URL("/login?erro=cred", request.url));
      limparCookies(login);
      return login;
    }

    return NextResponse.next();
  }

  const response = NextResponse.next();
  response.cookies.set(
    COOKIE.access,
    renovada.token,
    cookieOptions(Math.max(1, renovada.expiraEm - 60)),
  );
  response.cookies.set(
    COOKIE.refresh,
    renovada.refreshToken,
    cookieOptions(60 * 60 * 24 * 30),
  );
  response.cookies.set(
    COOKIE.expires,
    String(Date.now() + renovada.expiraEm * 1000),
    cookieOptions(Math.max(1, renovada.expiraEm - 60)),
  );
  return response;
}

export const config = {
  matcher: ["/relatorio/:path*", "/pendentes/:path*", "/despesas/:path*", "/clientes/:path*"],
};
