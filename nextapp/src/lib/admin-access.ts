/**
 * Verifica autorização administrativa usando uma allowlist configurada somente
 * no servidor. Sem configuração, o acesso é negado por padrão.
 */
export function isFastAdminEmail(email: unknown, configuredEmails: string | undefined): boolean {
  if (typeof email !== "string" || !email.trim() || typeof configuredEmails !== "string") {
    return false;
  }
  const allowed = configuredEmails
    .split(/[;,\n]/)
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return allowed.length > 0 && allowed.includes(email.trim().toLowerCase());
}
