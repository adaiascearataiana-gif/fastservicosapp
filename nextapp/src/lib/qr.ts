// Login por QR Code (estilo WhatsApp Web). Só roda no servidor.
// Usa a chave SECRETA do Supabase (SUPABASE_SERVICE_KEY), que nunca vai ao navegador.
import { createHash } from "node:crypto";
import { RAIZ, KEY } from "./supabase";

const SERVICO = process.env.SUPABASE_SERVICE_KEY ?? "";
export const qrAtivo = SERVICO.length > 10;

export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const ehUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export type LinhaQr = {
  id: string;
  segredo_hash: string;
  status: "pendente" | "aprovado" | "usado";
  email: string | null;
  token_hash: string | null;
  expira_em: string;
};

function hServico(extra?: Record<string, string>) {
  const h: Record<string, string> = { apikey: SERVICO, "Content-Type": "application/json", ...extra };
  if (SERVICO.startsWith("eyJ")) h.Authorization = `Bearer ${SERVICO}`; // chave antiga (JWT)
  return h;
}

const REST = `${RAIZ}/rest/v1/qr_logins`;

export async function criarLinha(segredoHash: string): Promise<string | null> {
  // limpeza de linhas velhas (melhor esforço)
  const limite = new Date(Date.now() - 3600_000).toISOString();
  fetch(`${REST}?expira_em=lt.${encodeURIComponent(limite)}`, { method: "DELETE", headers: hServico(), cache: "no-store" }).catch(() => {});
  const r = await fetch(REST, {
    method: "POST",
    headers: hServico({ Prefer: "return=representation" }),
    body: JSON.stringify({ segredo_hash: segredoHash }),
    cache: "no-store",
  });
  if (!r.ok) return null;
  const j = (await r.json()) as { id: string }[];
  return j[0]?.id ?? null;
}

export async function lerLinha(id: string): Promise<LinhaQr | null> {
  if (!ehUuid(id)) return null;
  const r = await fetch(`${REST}?id=eq.${id}&select=*`, { headers: hServico(), cache: "no-store" });
  if (!r.ok) return null;
  return ((await r.json()) as LinhaQr[])[0] ?? null;
}

// Atualiza só se o status atual for `de` (garante uso único). Devolve a linha nova ou null.
export async function atualizarSe(id: string, de: string, dados: Partial<LinhaQr>): Promise<LinhaQr | null> {
  if (!ehUuid(id)) return null;
  const r = await fetch(`${REST}?id=eq.${id}&status=eq.${de}`, {
    method: "PATCH",
    headers: hServico({ Prefer: "return=representation" }),
    body: JSON.stringify(dados),
    cache: "no-store",
  });
  if (!r.ok) return null;
  return ((await r.json()) as LinhaQr[])[0] ?? null;
}

export async function emailDoToken(token: string): Promise<string | null> {
  const r = await fetch(`${RAIZ}/auth/v1/user`, {
    headers: { apikey: KEY, Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!r.ok) return null;
  return ((await r.json()) as { email?: string }).email ?? null;
}

export async function gerarTokenHash(email: string): Promise<string | null> {
  const r = await fetch(`${RAIZ}/auth/v1/admin/generate_link`, {
    method: "POST",
    headers: hServico(),
    body: JSON.stringify({ type: "magiclink", email }),
    cache: "no-store",
  });
  if (!r.ok) return null;
  const j = (await r.json()) as { hashed_token?: string; properties?: { hashed_token?: string } };
  return j.hashed_token ?? j.properties?.hashed_token ?? null;
}

export async function trocarPorSessao(tokenHash: string) {
  const r = await fetch(`${RAIZ}/auth/v1/verify`, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "magiclink", token_hash: tokenHash }),
    cache: "no-store",
  });
  if (!r.ok) return null;
  const j = (await r.json()) as { access_token?: string; expires_in?: number };
  return j.access_token ? { token: j.access_token, expiraEm: j.expires_in ?? 3600 } : null;
}

export const opcoesCookieSessao = (maxAge: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: Math.max(60, maxAge - 60),
});
