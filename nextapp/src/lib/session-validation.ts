export type FastSession = { token: string; email: string };

/**
 * Builds a session only from a token and a user payload already verified by
 * the authentication provider. This helper does not grant any application role.
 */
export function fastSessionFromVerifiedUser(token: unknown, user: unknown): FastSession | null {
  if (typeof token !== "string" || !token.trim()) return null;
  if (typeof user !== "object" || user === null) return null;
  const email = (user as { email?: unknown }).email;
  if (typeof email !== "string" || !email.trim()) return null;
  return { token, email };
}
