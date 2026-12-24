import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { entrarSupabase } from "@/lib/supabase";

async function entrar(dados: FormData) {
  "use server";
  const email = String(dados.get("email") ?? "").trim();
  const senha = String(dados.get("senha") ?? "");
  const r = email && senha ? await entrarSupabase(email, senha) : null;
  if (!r) redirect("/login?erro=1");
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
  searchParams: Promise<{ erro?: string }>;
}) {
  const { erro } = await searchParams;
  return erro ? <p className="erro">E-mail ou senha incorretos.</p> : null;
}

export default function Login({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  return (
    <main className="rel">
      <h1>Entrar <small>FAST Serviços</small></h1>
      <p>Use o mesmo e-mail e senha do app FAST.</p>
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
