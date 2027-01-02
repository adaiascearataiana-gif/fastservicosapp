import { cookies } from "next/headers";
import { isFastAdminEmail } from "./admin-access";
import { fastSessionFromVerifiedUser, type FastSession } from "./session-validation";
import { KEY, RAIZ } from "./supabase";

/** Validates only that the cookie token belongs to a real authenticated user. */
export async function getFastAuthenticatedSession(): Promise<FastSession | null> {
  const token = (await cookies()).get("fast_token")?.value;
  if (!token) return null;
  try {
    const response = await fetch(`${RAIZ}/auth/v1/user`, {
      headers: { apikey: KEY, Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const user: unknown = await response.json();
    return fastSessionFromVerifiedUser(token, user);
  } catch {
    return null;
  }
}

/** Authenticated administrator session; preserves the existing fail-closed gate. */
export async function getFastSession(): Promise<FastSession | null> {
  const session = await getFastAuthenticatedSession();
  if (!session || !isFastAdminEmail(session.email, process.env.FAST_ADMIN_EMAILS)) return null;
  return session;
}

export function unauthorized() {
  return Response.json({ erro: "Sessão ausente, inválida ou sem autorização administrativa." }, { status: 401 });
}
