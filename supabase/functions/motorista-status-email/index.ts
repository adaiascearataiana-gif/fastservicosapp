import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const allowedOrigins = (Deno.env.get("FAST_ALLOWED_ORIGINS") || "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
const corsHeaders = (origin: string | null): HeadersInit => {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (origin && allowedOrigins.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
};
const json = (body: Record<string, unknown>, status: number, headers: HeadersInit) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "content-type": "application/json; charset=utf-8" },
  });
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] || char);

serve(async (req) => {
  const origin = req.headers.get("origin");
  const cors = corsHeaders(origin);

  if (req.method === "OPTIONS") {
    if (!origin || !allowedOrigins.includes(origin)) {
      return new Response(null, { status: 403, headers: cors });
    }
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "POST") return json({ ok: false, error: "Método não permitido." }, 405, cors);
  if (origin && !allowedOrigins.includes(origin)) {
    return json({ ok: false, error: "Origem não autorizada." }, 403, cors);
  }

  try {
    const authorization = req.headers.get("authorization") || "";
    const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
    if (!tokenMatch) return json({ ok: false, error: "Autenticação obrigatória." }, 401, cors);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const brevoKey = Deno.env.get("BREVO_API_KEY");
    if (!supabaseUrl || !anonKey || !brevoKey) {
      return json({ ok: false, error: "Serviço temporariamente indisponível." }, 503, cors);
    }

    const token = tokenMatch[1];
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, authorization: `Bearer ${token}` },
    });
    if (!userResponse.ok) return json({ ok: false, error: "Sessão inválida." }, 401, cors);

    // A autorização é verificada no banco usando o JWT do próprio solicitante.
    const adminResponse = await fetch(`${supabaseUrl}/rest/v1/rpc/fast_eh_admin`, {
      method: "POST",
      headers: {
        apikey: anonKey,
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: "{}",
    });
    if (!adminResponse.ok) return json({ ok: false, error: "Acesso administrativo não autorizado." }, 403, cors);
    const isAdmin: unknown = await adminResponse.json();
    if (isAdmin !== true) return json({ ok: false, error: "Acesso administrativo não autorizado." }, 403, cors);

    const rawBody = await req.text();
    if (rawBody.length > 8192) return json({ ok: false, error: "Solicitação muito grande." }, 413, cors);
    const payload = JSON.parse(rawBody);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return json({ ok: false, error: "Dados inválidos." }, 400, cors);
    }

    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    const nome = typeof payload.nome === "string" ? payload.nome.trim().slice(0, 120) : "motorista";
    const status = typeof payload.status === "string" ? payload.status.trim() : "";
    const motivo = typeof payload.motivo === "string" ? payload.motivo.trim().slice(0, 1000) : "";
    const allowedStatuses = ["Cadastro novo", "Em processo de aprovação", "Motorista aprovado", "Motorista negado", "Aprovado", "Negado", "Ativo"];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
        !allowedStatuses.includes(status)) {
      return json({ ok: false, error: "E-mail ou status inválido." }, 400, cors);
    }

    const sender = Deno.env.get("FAST_EMAIL_SENDER") || "fastservicoslog@gmail.com";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender)) {
      return json({ ok: false, error: "Configuração de envio inválida." }, 503, cors);
    }

    const aprovado = /^(Motorista aprovado|Aprovado|Ativo)$/i.test(status);
    const assunto = aprovado
      ? "Cadastro aprovado — FAST Motorista"
      : /^(Motorista negado|Negado)$/i.test(status)
        ? "Cadastro precisa de atenção — FAST Motorista"
        : "Cadastro em análise — FAST Motorista";
    const detalhe = motivo
      ? `<p><b>Motivo informado:</b> ${escapeHtml(motivo)}</p>`
      : "";
    const html = `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto"><h2>Olá, ${escapeHtml(nome || "motorista")}.</h2><p>O status do seu cadastro no FAST Motorista foi atualizado para <b>${escapeHtml(status)}</b>.</p>${detalhe}<p>${aprovado ? "Seu acesso foi liberado. Abra o aplicativo e entre com seu e-mail e senha." : "Acompanhe seu e-mail e o aplicativo para as próximas orientações."}</p></div>`;

    const out = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": brevoKey, "content-type": "application/json" },
      body: JSON.stringify({
        sender: { email: sender, name: "FAST Log" },
        to: [{ email, name: nome || "Motorista" }],
        subject: assunto,
        htmlContent: html,
      }),
    });
    if (!out.ok) return json({ ok: false, error: "Não foi possível enviar a notificação." }, 502, cors);
    return json({ ok: true }, 200, cors);
  } catch {
    return json({ ok: false, error: "Solicitação inválida ou serviço indisponível." }, 400, cors);
  }
});
