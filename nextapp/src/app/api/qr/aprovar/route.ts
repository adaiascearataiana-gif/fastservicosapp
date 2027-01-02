import { cookies } from "next/headers";
import { isFastAdminEmail } from "@/lib/admin-access";
import {
  atualizarSe,
  ehUuid,
  emailDoToken,
  gerarTokenHash,
  lerLinha,
  qrAtivo,
} from "@/lib/qr";

const volta = (req: Request, caminho: string) =>
  new Response(null, { status: 303, headers: { Location: new URL(caminho, req.url).toString() } });

export async function POST(req: Request) {
  const dados = await req.formData();
  const id = String(dados.get("c") ?? "");
  if (!qrAtivo || !ehUuid(id)) return volta(req, "/login");

  const token = (await cookies()).get("fast_token")?.value;
  const email = token ? await emailDoToken(token) : null;
  if (!email) return volta(req, `/login?volta=${encodeURIComponent(`/aprovar?c=${id}`)}`);
  if (!isFastAdminEmail(email, process.env.FAST_ADMIN_EMAILS)) {
    return volta(req, `/aprovar?c=${id}&r=nao-autorizado`);
  }

  const linha = await lerLinha(id);
  if (!linha || linha.status !== "pendente" || Date.now() > Date.parse(linha.expira_em))
    return volta(req, `/aprovar?c=${id}&r=expirado`);

  const tokenHash = await gerarTokenHash(email);
  if (!tokenHash) return volta(req, `/aprovar?c=${id}&r=erro`);
  const ok = await atualizarSe(id, "pendente", { status: "aprovado", email, token_hash: tokenHash });
  return volta(req, `/aprovar?c=${id}&r=${ok ? "ok" : "expirado"}`);
}
