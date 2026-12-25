import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

async function RedirecionarInicio() {
  const token = (await cookies()).get("fast_token")?.value;
  redirect(token ? "/relatorio" : "/login");
  return null;
}

export default function Home() {
  return (
    <Suspense fallback={<main className="rel"><p className="carregando">Abrindo FAST Log…</p></main>}>
      <RedirecionarInicio />
    </Suspense>
  );
}
