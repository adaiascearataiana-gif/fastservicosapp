import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { entrarSupabase } from "@/lib/supabase";
import QrLogin from "./QrLogin";

async function entrar(dados: FormData) {
  "use server";
  const email = String(dados.get("email") ?? "").trim();
  const senha = String(dados.get("senha") ?? "");
  const v = String(dados.get("volta") ?? "");
  const destino = v.startsWith("/") && !v.startsWith("//") && !v.includes("\\") ? v : "/relatorio";
  if (!email || !senha) redirect("/login?erro=cred");
  const r = await entrarSupabase(email, senha);
  if ("erro" in r) redirect(`/login?erro=${r.erro}&s=${r.status ?? ""}`);
  (await cookies()).set("fast_token", r.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.max(60, r.expiraEm - 60),
  });
  redirect(destino);
}

async function Erro({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; s?: string }>;
}) {
  const { erro, s } = await searchParams;
  if (!erro) return null;
  const msg: Record<string, string> = {
    cred: "E-mail ou senha incorretos.",
    limite: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
    servidor: `O Supabase não respondeu direito (código ${s || "?"}). Pode ser a cota do plano gratuito ou instabilidade.`,
    rede: "Não foi possível falar com o Supabase.",
  };
  return <p className="erro">{msg[erro] ?? msg.cred}</p>;
}

async function Formulario({
  searchParams,
}: {
  searchParams: Promise<{ volta?: string }>;
}) {
  const { volta } = await searchParams;
  return (
    <form action={entrar} className="filtros">
      <input type="hidden" name="volta" value={volta ?? ""} />
      <input name="email" type="email" placeholder="E-mail" autoComplete="username" required />
      <input name="senha" type="password" placeholder="Senha" autoComplete="current-password" required />
      <button type="submit">Entrar</button>
    </form>
  );
}

export default function Login({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; s?: string; volta?: string }>;
}) {
  return (
    <main className="rel">
      <h1>Entrar <small>FAST Serviços</small></h1>
      <p>Use o mesmo e-mail e senha do app FAST.</p>
      <Suspense>
        <Formulario searchParams={searchParams} />
      </Suspense>
      <Suspense>
        <Erro searchParams={searchParams} />
      </Suspense>
      <QrLogin />
    </main>
  );
}
