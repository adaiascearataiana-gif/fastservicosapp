import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ehUuid, emailDoToken, qrAtivo } from "@/lib/qr";

type SP = Promise<{ c?: string; r?: string }>;

async function Conteudo({ searchParams }: { searchParams: SP }) {
  const { c = "", r } = await searchParams;
  if (!qrAtivo || !ehUuid(c)) return <p className="erro">QR Code inválido.</p>;

  const token = (await cookies()).get("fast_token")?.value;
  const email = token ? await emailDoToken(token) : null;
  if (!email) redirect(`/login?volta=${encodeURIComponent(`/aprovar?c=${c}`)}`);

  if (r === "ok")
    return <p>✅ Pronto! O computador vai entrar sozinho em alguns segundos. Pode fechar esta página.</p>;
  if (r === "expirado")
    return <p className="erro">Este QR Code expirou ou já foi usado. Gere outro no computador.</p>;
  if (r === "erro")
    return <p className="erro">Não foi possível autorizar agora. Tente de novo.</p>;

  return (
    <>
      <p>Autorizar o login <b>no computador</b> com a conta <b>{email}</b>?</p>
      <p className="vazio">Só autorize se foi você que abriu esse QR Code agora, na sua tela.</p>
      <form method="post" action="/api/qr/aprovar" className="filtros">
        <input type="hidden" name="c" value={c} />
        <button type="submit">Autorizar</button>
      </form>
    </>
  );
}

export default function Page({ searchParams }: { searchParams: SP }) {
  return (
    <main className="rel">
      <h1>Entrar no computador <small>FAST Serviços</small></h1>
      <Suspense fallback={<p className="carregando">Carregando…</p>}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
