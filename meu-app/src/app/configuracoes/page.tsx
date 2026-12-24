import { AppShell } from "@/components/layout/AppShell";
import { Card, CardHeader } from "@/components/ui/Card";
import { Botao } from "@/components/ui/Botao";
import { Input } from "@/components/ui/Input";
import { Save, Palette, Bell, Shield, Truck } from "lucide-react";

const grupos = [
  { icone: Palette, titulo: "Aparência", subtitulo: "Cores e tema da interface" },
  { icone: Bell, titulo: "Notificações", subtitulo: "Alertas e lembretes" },
  { icone: Shield, titulo: "Segurança", subtitulo: "Senha e acessos" },
];

export default function ConfiguracoesPage() {
  return (
    <AppShell titulo="Configurações" subtitulo="Personalize o app">
      <div className="mb-6">
        <h2 className="font-display text-2xl font-extrabold text-neutral-900">Configurações</h2>
        <p className="mt-1 text-sm text-neutral-500">Gerencie as opções do seu app</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Formulário principal */}
        <Card className="lg:col-span-2">
          <CardHeader titulo="Dados da conta" subtitulo="Informações de acesso" />
          <div className="grid grid-cols-1 gap-4 px-5 pb-5 sm:grid-cols-2">
            <Input label="Nome" defaultValue="Adaías Araújo" />
            <Input label="E-mail" type="email" defaultValue="adaias@fast.com" />
            <Input label="Telefone" defaultValue="(85) 9 9999-0000" />
            <Input label="Empresa" defaultValue="FAST Serviços" />
          </div>
          <div className="flex justify-end border-t border-neutral-100 px-5 py-4">
            <Botao>
              <Save size={17} />
              Salvar alterações
            </Botao>
          </div>
        </Card>

        {/* Grupos de configuração */}
        <div className="flex flex-col gap-4">
          {grupos.map((g) => {
            const Icone = g.icone;
            return (
              <Card key={g.titulo} className="p-5">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-600">
                    <Icone size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-neutral-900">{g.titulo}</p>
                    <p className="text-xs text-neutral-400">{g.subtitulo}</p>
                  </div>
                  <Botao variante="ghost" tamanho="sm" className="ml-auto">
                    Abrir
                  </Botao>
                </div>
              </Card>
            );
          })}

          <Card className="bg-gradient-to-br from-brand-600 to-brand-800 p-5 text-white">
            <div className="flex items-center gap-2 text-brand-100">
              <Truck size={16} />
              <span className="text-sm font-semibold">Versão</span>
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold">2.0</p>
            <p className="text-sm text-brand-100">Nova interface — reformulação total</p>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
