import { connection } from "next/server";
import { cookies } from "next/headers";
import {
  atualizarSe,
  ehUuid,
  lerLinha,
  opcoesCookieSessao,
  qrAtivo,
  sha,
  trocarPorSessao,
} from "@/lib/qr";

export async function GET(req: Request) {
  await connection(); // sempre dinâmico (nunca em cache)
  if (!qrAtivo) return Response.json({ estado: "invalido" });
  const id = new URL(req.url).searchParams.get("c") ?? "";
  const jar = await cookies();
  const seg = jar.get("qr_seg")?.value ?? "";
  if (!ehUuid(id) || !seg) return Response.json({ estado: "invalido" });

  const linha = await lerLinha(id);
  // só o navegador que criou o QR (dono do segredo) pode consumir o login
  if (!linha || sha(seg) !== linha.segredo_hash) return Response.json({ estado: "invalido" });
  if (Date.now() > Date.parse(linha.expira_em)) return Response.json({ estado: "expirado" });
  if (linha.status === "pendente") return Response.json({ estado: "aguardando" });
  if (linha.status === "usado" || !linha.token_hash) return Response.json({ estado: "usado" });

  // aprovado: consome (uso único) e cria a sessão neste navegador
  const consumida = await atualizarSe(id, "aprovado", { status: "usado", token_hash: null });
  if (!consumida) return Response.json({ estado: "usado" });
  const sessao = await trocarPorSessao(linha.token_hash);
  if (!sessao) return Response.json({ estado: "erro" });

  jar.set("fast_token", sessao.token, opcoesCookieSessao(sessao.expiraEm));
  jar.delete({ name: "qr_seg", path: "/api/qr" });
  return Response.json({ estado: "ok" });
}
