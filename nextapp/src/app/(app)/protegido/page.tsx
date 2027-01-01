import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Download, FileText, ShieldCheck, Lock } from "lucide-react";
import { isFastAdminEmail } from "@/lib/admin-access";
import { KEY, RAIZ } from "@/lib/supabase";

type SupabaseUser = { email?: string };

const itensProtegidos = [
  { icone: Download, titulo: "Central de Downloads", subtitulo: "Documentos e comprovantes no Drive" },
  { icone: FileText, titulo: "Backups do App", subtitulo: "Exportação de dados e cópias de segurança" },
  { icone: ShieldCheck, titulo: "Configurações de Segurança", subtitulo: "Senhas, permissões e acessos" },
];

async function ConteudoProtegido() {
  const token = (await cookies()).get("fast_token")?.value;
  if (!token) redirect("/login?volta=%2Fprotegido");

  let usuario: SupabaseUser | null = null;
  let statusValidacao = 0;
  try {
    const resposta = await fetch(`${RAIZ}/auth/v1/user`, {
      method: "GET",
      headers: { apikey: KEY, Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    statusValidacao = resposta.status;
    if (resposta.ok) usuario = (await resposta.json()) as SupabaseUser;
  } catch {
    statusValidacao = 0;
  }

  if (statusValidacao === 401 || statusValidacao === 403) {
    redirect("/login?volta=%2Fprotegido");
  }

  const emailAdmin = isFastAdminEmail(usuario?.email, process.env.FAST_ADMIN_EMAILS);
  const falhaValidacao = statusValidacao === 0 || statusValidacao >= 500;

  return (
    <AppShell titulo="Área Protegida" subtitulo="Acesso administrativo validado no servidor">
      <div className="mx-auto max-w-xl space-y-6">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-neutral-900">Área Protegida</h2>
          <p className="mt-1 text-sm text-neutral-500">
            Acesso restrito a contas administrativas autorizadas no servidor.
          </p>
        </div>

        {falhaValidacao ? (
          <Card className="p-6">
            <div className="flex items-center gap-3">
              <Lock size={20} />
              <div>
                <p className="font-semibold text-neutral-900">Não foi possível validar a sessão</p>
                <p className="text-sm text-neutral-500">Tente novamente quando o serviço de autenticação estiver disponível.</p>
              </div>
            </div>
          </Card>
        ) : !emailAdmin ? (
          <Card className="p-6">
            <div className="flex items-center gap-3">
              <Lock size={20} />
              <div>
                <p className="font-semibold text-neutral-900">Acesso administrativo não autorizado</p>
                <p className="text-sm text-neutral-500">
                  A conta autenticada não está na lista administrativa configurada no servidor.
                  Se a lista ainda não foi configurada, o acesso permanece bloqueado por padrão.
                </p>
              </div>
            </div>
            <Badge tom="warning" className="mt-4">Acesso negado</Badge>
          </Card>
        ) : (
          <>
            <Card className="border-success/30 bg-success-soft/30">
              <div className="flex items-center gap-3 p-5">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-success text-white">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <p className="font-semibold text-neutral-900">Acesso administrativo validado</p>
                  <p className="text-sm text-neutral-500">Sessão verificada pelo Supabase e e-mail autorizado no servidor.</p>
                </div>
                <Badge tom="success" className="ml-auto">
                  <Lock size={11} />
                  Autorizado
                </Badge>
              </div>
            </Card>

            <div className="grid grid-cols-1 gap-4">
              {itensProtegidos.map((item) => {
                const Icone = item.icone;
                return (
                  <Card key={item.titulo} className="p-5">
                    <div className="flex items-center gap-3">
                      <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
                        <Icone size={22} strokeWidth={2.2} />
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-neutral-900">{item.titulo}</p>
                        <p className="text-sm text-neutral-500">{item.subtitulo}</p>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

export default function ProtegidoPage() {
  return (
    <Suspense fallback={<AppShell titulo="Área Protegida" subtitulo="Validando acesso"><div className="mx-auto max-w-xl"><Card className="p-6">Validando sessão e autorização administrativa...</Card></div></AppShell>}>
      <ConteudoProtegido />
    </Suspense>
  );
}
