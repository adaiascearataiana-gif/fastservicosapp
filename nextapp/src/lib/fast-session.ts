import { cookies } from "next/headers";
import { isFastAdminEmail } from "./admin-access";
import { KEY, RAIZ } from "./supabase";

export type FastSession = { token: string; email: string };

export async function getFastSession(): Promise<FastSession | null> {
  const token = (await cookies()).get("fast_token")?.value;
  if (!token) return null;
  try {
    const response = await fetch(`${RAIZ}/auth/v1/user`, {
      headers: { apikey: KEY, Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const user = (await response.json()) as { email?: unknown };
    if (!isFastAdminEmail(user.email, process.env.FAST_ADMIN_EMAILS)) return null;
    return { token, email: user.email as string };
  } catch {
    return null;
  }
}

export function unauthorized() {
  return Response.json({ erro: "Sessão ausente, inválida ou sem autorização administrativa." }, { status: 401 });
}
