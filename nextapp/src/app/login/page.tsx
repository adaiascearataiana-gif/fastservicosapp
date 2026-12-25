import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { entrarSupabase } from "@/lib/supabase";

async function entrar(dados: FormData) {
  "use server";
  const email = String(dados.get("email") ?? "").trim();
  const senha = String(dados.get("senha") ?? "");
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
  redirect("/relatorio");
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
    nao_autorizado: "Esta conta não está autorizada a acessar o painel FAST. Solicite liberação ao administrador.",
    limite: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.",
    servidor: `O Supabase não respondeu direito (código ${s || "?"}). Pode ser a cota do plano gratuito ou instabilidade.`,
    rede: "Não foi possível falar com o Supabase.",
  };
  return <p className="erro">{msg[erro] ?? msg.cred}</p>;
}

export default function Login({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; s?: string }>;
}) {
  return (
    <main className="rel">
      <h1>Entrar <small>FAST Log</small></h1>
      <p>Acesse com seu e-mail e senha autorizados do FAST Log.</p>
      <form action={entrar} className="filtros">
        <input name="email" type="email" placeholder="E-mail" autoComplete="username" required />
        <input name="senha" type="password" placeholder="Senha" autoComplete="current-password" required />
        <button type="submit">Entrar</button>
      </form>
      <Suspense>
        <Erro searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
