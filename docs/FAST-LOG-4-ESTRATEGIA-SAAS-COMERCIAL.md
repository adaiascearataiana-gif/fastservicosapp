# FAST Log 4.0 — estratégia de produto SaaS comercial

**Estado:** especificação inicial aprovada como direção do produto; implementação gradual, ainda não habilitada em produção.  
**Branch:** `fast-log-4/migration-foundation`  
**Objetivo:** transformar o FAST Log em uma plataforma SaaS multiempresa, comercializável e operacional, preservando a operação FAST existente.

## 1. Decisão de produto

O FAST Log 4.0 deixa de ser apenas a modernização do sistema interno e passa a ter dois contextos de operação:

- **FAST Log interno (empresa proprietária):** tenant inicial, com os dados e a operação já existentes.
- **FAST Log SaaS (clientes comerciais):** empresas independentes que criam sua conta, configuram a operação, convidam usuários, escolhem plano e administram suas próprias informações.

A empresa proprietária da plataforma também terá um **painel de administração SaaS** separado dos painéis operacionais dos clientes.

Princípio inegociável: os dados atuais da FAST serão associados ao tenant interno sem trocar IDs, perder histórico, expor registros a outras empresas ou interromper os cinco aplicativos.

## 2. O que significa “pronto para comercializar”

O produto só poderá ser considerado operacional para venda quando todos os grupos abaixo estiverem implementados e testados:

1. **Produto:** experiência profissional, responsiva, acessível e consistente nos cinco módulos.
2. **Multiempresa:** isolamento de dados, arquivos, usuários, configurações e integrações entre tenants.
3. **Onboarding:** cadastro de empresa, proprietário, validação de e-mail, configuração inicial e convite de equipe.
4. **Planos e limites:** catálogo de planos, recursos incluídos, limites mensuráveis e bloqueios graduais.
5. **Assinaturas e cobrança:** checkout, confirmação por webhook, renovação, inadimplência, cancelamento, reativação e histórico financeiro.
6. **Administração SaaS:** gestão de empresas, planos, assinaturas, suporte, uso, incidentes e auditoria.
7. **Operação logística:** FAST, ROTAS, DESPESAS, CLIENTE e MOTORISTA com fluxos reais, sem botões cenográficos.
8. **Segurança e LGPD:** RLS, autorização por tenant e papel, auditoria, privacidade, exportação e retenção.
9. **Confiabilidade:** testes automatizados, backup restaurável, monitoramento, suporte e rollback.
10. **Comercial:** site público, apresentação do produto, termos, política de privacidade, canais de suporte e processo de venda.

## 3. Modelo multi-tenant recomendado

Começar com **banco compartilhado e isolamento lógico forte por `tenant_id`**, sem criar um banco separado por cliente na primeira versão. Esse modelo reduz custo operacional e simplifica atualizações. Deve ser reavaliado se clientes corporativos exigirem isolamento físico ou residência de dados específica.

Entidades SaaS propostas (nomes conceituais; não criar tabelas de produção nesta fase):

| Entidade | Responsabilidade |
|---|---|
| `saas_tenants` | Empresa, slug, estado, plano e configurações básicas |
| `saas_memberships` | Vínculo entre usuário Auth e empresa |
| `saas_roles` / `saas_permissions` | Papéis e permissões por tenant |
| `saas_plans` | Catálogo de planos e versões |
| `saas_plan_features` | Recursos e limites de cada plano |
| `saas_subscriptions` | Assinatura, ciclo, estado e provedor |
| `saas_invoices` | Cobranças e referências do provedor |
| `saas_usage` | Consumo de limites e métricas por período |
| `saas_webhook_events` | Eventos externos idempotentes |
| `saas_audit_logs` | Ações administrativas e de segurança |
| `saas_support_tickets` | Solicitações e atendimento |

Cada usuário poderá pertencer a uma ou mais empresas. A sessão precisa selecionar explicitamente o tenant ativo; nenhuma consulta deve inferir o tenant apenas de um parâmetro enviado pelo navegador.

### Regras obrigatórias de isolamento

- Toda entidade operacional pertencente a uma empresa deve carregar `tenant_id`, diretamente ou por relação inequívoca.
- RLS em todas as tabelas expostas, com verificação de membership ativo e escopo da empresa.
- Índices e constraints compostos por tenant, por exemplo unicidade de CNPJ, slug de cliente ou número de rota dentro da empresa, conforme regra de negócio.
- Operações de escrita verificam o tenant no servidor e no banco; não confiar em `tenant_id` recebido do cliente.
- Chaves de cache, filas, realtime, exportações e jobs sempre incluem tenant.
- Arquivos armazenados em caminhos com tenant e entidade; documentos privados por padrão e URLs assinadas de curta duração.
- Integrações, tokens, credenciais e pastas do Drive isolados por empresa.
- O suporte da plataforma não ganha acesso irrestrito aos dados operacionais; acesso excepcional deve ser justificado, temporário, auditado e limitado.
- Testes de isolamento A/B em todas as tabelas, RPCs, Storage, relatórios, exportações e notificações.

Não utilizar apenas o papel `authenticated` como autorização: autenticação não prova vínculo nem permissão dentro de um tenant. Dados de autorização não podem depender de metadados editáveis pelo próprio usuário.

## 4. Papéis e hierarquia

**Plataforma (operadora do SaaS):**
- Superadministrador da plataforma: catálogo, tenants, planos, cobrança, suporte e auditoria.
- Atendimento SaaS: suporte limitado, sem acesso automático a dados privados dos clientes.
- Financeiro SaaS: faturas, pagamentos, inadimplência e conciliação, sem acesso operacional.

**Dentro de cada empresa cliente:**
- Proprietário: titular da conta, assinatura e administração da empresa.
- Administrador: usuários, configurações e operação conforme permissões.
- Operação/Logística.
- Financeiro.
- RH.
- Motorista.
- Cliente final.

Papéis são atribuídos por empresa, não globalmente. Uma mesma pessoa pode ser motorista em uma empresa e administrador em outra, sem compartilhar dados entre elas.

## 5. Planos e monetização

Criar um catálogo configurável, sem fixar preços antes de validar custos reais de infraestrutura, suporte, meios de pagamento e perfil dos clientes.

Estrutura comercial inicial a testar:

- **Essencial:** pequenas operações, núcleo de rotas, clientes, motoristas e despesas, limites menores de usuários/volume.
- **Profissional:** mais usuários, automações, relatórios, integrações e maior capacidade operacional.
- **Empresarial:** limites ampliados, controles avançados, suporte prioritário e recursos administrativos.
- **Demonstração/avaliação:** acesso temporário ou ambiente de demonstração, com dados fictícios claramente identificados e sem acesso a dados reais.

Cada plano terá:
- preço mensal e anual, moeda BRL e regras de reajuste;
- quantidade de usuários, motoristas, rotas/ordens, armazenamento e unidades/filiais;
- recursos habilitados por feature flag;
- franquia, excedente e política de bloqueio;
- período de avaliação, se houver;
- política de suporte e SLA, quando aplicável.

Não hardcode limites no frontend. O backend deve ser a fonte de verdade para entitlements e consumo. Avisar antes do limite; não apagar dados quando a empresa exceder franquia. Suspensão deve preservar acesso de leitura/exportação pelo prazo definido na política comercial.

## 6. Cobrança e ciclo de assinatura

Implementar uma camada de abstração de provedor para permitir integração com um gateway adequado ao Brasil (por exemplo, Mercado Pago ou outro escolhido após comparar tarifas, recorrência, split quando necessário, Pix/cartão, chargebacks e webhooks).

Fluxo esperado:

1. Proprietário cria empresa e escolhe plano.
2. Backend cria a intenção/checkout no provedor.
3. Provedor confirma pagamento por webhook assinado.
4. Backend valida assinatura, idempotência, valor, moeda, tenant e referência da cobrança.
5. Assinatura é ativada/renovada e os entitlements são atualizados.
6. Painel exibe status, próxima cobrança, histórico e recibos.
7. Falha de pagamento inicia período de tolerância configurável e avisos.
8. Após tolerância, limitar novas operações de acordo com política, preservando acesso aos dados, exportação e regularização.
9. Cancelamento interrompe renovação conforme regras e mantém dados pelo prazo contratual.
10. Reativação restaura os recursos após confirmação do pagamento.

Nunca ativar assinatura apenas pelo retorno do navegador. Nunca confiar em webhook sem validar origem/assinatura e idempotência. Não armazenar dados de cartão; usar checkout/tokenização do provedor.

## 7. Onboarding comercial e ativação

- Site público com proposta de valor, módulos, benefícios, perguntas frequentes, contato e demonstração.
- Cadastro com e-mail, senha segura e verificação.
- Criação do tenant com CNPJ/CPF conforme perfil comercial e dados mínimos necessários.
- Aceite versionado de termos e política de privacidade.
- Assistente de configuração: empresa, unidades, logo, endereço, fuso horário, moeda, usuários, categorias e preferências.
- Importação guiada de clientes/destinos e dados básicos por CSV, com prévia, validação e relatório de erros.
- Convite de equipe por e-mail com papéis explícitos.
- Checklist de primeira operação: cadastrar cliente, criar rota, atribuir motorista, concluir entrega e registrar despesa.
- Ambiente de demonstração separado e sem dados reais.

## 8. Experiência visual e marca comercial

O FAST Log deve parecer um produto SaaS premium e confiável, não um conjunto de páginas antigas:

- Identidade consistente, layout responsivo, tipografia legível e sistema de componentes único.
- Dashboard com indicadores reais, filtros claros, estados vazios úteis e alertas acionáveis.
- Navegação desktop por sidebar e experiência mobile otimizada para operação em campo.
- Cinco experiências integradas: FAST, ROTAS, DESPESAS, CLIENTE e MOTORISTA.
- Personalização por tenant limitada a nome/logo/cores secundárias sem quebrar identidade nem contraste.
- Site público e páginas de autenticação/onboarding com a mesma qualidade visual.
- Acessibilidade WCAG AA, foco visível, labels, feedback de salvamento e mensagens de erro úteis.
- Nenhum botão sem ação funcional, dado fictício misturado a dado real ou tela de demonstração apresentada como produto pronto.

A logo original fornecida deve ser preservada sem distorção ou redesenho quando reutilizada.

## 9. Arquitetura técnica e ambientes

O repositório já possui uma fundação Next.js/React/TypeScript, mas a área Next atual é uma fundação de leitura/autenticação interna e **ainda não é um SaaS**. A autenticação atual chama `fast_autorizado` e a autorização por módulo está documentada como preparada, não implantada. Isso precisa ser substituído gradualmente por identidade, membership e tenant ativo.

Direção técnica:
- Next.js App Router e React/TypeScript como camada web principal.
- Supabase Auth/Postgres/Storage com RLS como base de identidade e dados, após desenho e homologação.
- Camada server-side para operações privilegiadas; nunca expor service-role/secret no navegador.
- Vercel para deploy com ambientes separados, observabilidade e previews; revisar custos/limites antes de abrir comercialmente.
- GitHub Actions para typecheck, testes, lint, build e testes de segurança.
- Feature flags para liberar módulos e planos gradualmente.
- Integrações por adaptadores: e-mail, cobrança, Drive, mapas e notificações.
- Migrações versionadas, idempotentes e reversíveis quando possível.

Ambientes obrigatórios: desenvolvimento, homologação/staging e produção. Produção deve ter projeto e segredos separados. Nenhum teste comercial deve usar o banco ou arquivos reais da empresa interna.

## 10. Migração sem perda de dados

A migração deve seguir esta ordem:

1. Inventário e backup restaurável do sistema atual.
2. Criar tenant interno que representará a operação FAST existente.
3. Mapear cada tabela e relacionamento legado para o tenant interno, mantendo IDs originais.
4. Adicionar `tenant_id` inicialmente de forma aditiva, com backfill controlado e relatório de registros sem vínculo.
5. Criar memberships e mapear usuários/perfis existentes.
6. Ativar RLS em homologação e executar testes A/B de isolamento.
7. Migrar módulo por módulo, mantendo compatibilidade de leitura enquanto necessário.
8. Reconciliar contagens, IDs, totais, arquivos e histórico antes/depois.
9. Fazer piloto com empresa de teste isolada.
10. Liberar comercialmente só após aceite funcional, segurança, cobrança, suporte e rollback.

Não renumerar IDs, apagar duplicidades automaticamente, mover arquivos em massa ou alterar policies produtivas nesta fase documental.

## 11. Segurança, privacidade e requisitos comerciais

Antes da venda:
- inventariar dados pessoais e bases legais/finalidades;
- definir controlador/operador e responsabilidades contratuais;
- publicar Termos de Uso e Política de Privacidade revisados juridicamente;
- definir retenção, exportação, correção e eliminação de dados, respeitando obrigações legais;
- registrar aceite e versão dos documentos;
- proteger documentos, dados financeiros e dados de RH;
- oferecer gestão de sessões, MFA para perfis privilegiados e trilha de auditoria;
- definir canal de privacidade/incidentes e processo de resposta;
- manter backups, teste de restauração e política de continuidade.

Este documento é orientação de produto/engenharia, não parecer jurídico nem garantia de conformidade legal.

## 12. Roadmap de execução e critérios de aceite

### Etapa A — Fundação SaaS
- Inventário de dados, autenticação e permissões.
- Modelo de tenant, membership, roles e entitlements.
- Estratégia de isolamento de Storage, cache, realtime e integrações.
- Testes de isolamento entre duas empresas.
**Aceite:** nenhuma consulta, arquivo, relatório ou operação de uma empresa pode ser acessada por outra.

### Etapa B — Conta e onboarding
- Site comercial, cadastro, verificação e criação de tenant.
- Assistente de configuração e convites.
- Gestão de usuários e papéis.
**Aceite:** empresa de teste consegue criar conta e concluir uma primeira rota sem intervenção técnica.

### Etapa C — Produto operacional
- Migrar os cinco módulos para contexto tenant.
- Fluxos ponta a ponta, sincronização e offline.
- Importação/exportação e suporte.
**Aceite:** empresa piloto opera um ciclo real sem depender da conta interna FAST.

### Etapa D — Planos e faturamento
- Catálogo, entitlements, checkout e webhooks.
- Renovação, inadimplência, cancelamento, reativação e conciliação.
**Aceite:** ciclo de cobrança testado em sandbox, com webhooks duplicados/atrasados e falhas simuladas.

### Etapa E — Administração SaaS
- Painel de tenants, assinaturas, uso, tickets, eventos e auditoria.
- Acesso de suporte temporário e auditado.
**Aceite:** equipe da plataforma administra clientes sem compartilhar credenciais nem acessar dados indevidos.

### Etapa F — Lançamento comercial
- Site, demonstração, termos, privacidade, suporte e documentação.
- Teste de carga, segurança, backup/restore, monitoramento e rollback.
- Piloto com clientes convidados antes de abrir aquisição pública.
**Aceite:** operação, suporte, cobrança e recuperação de incidentes testados; custos unitários conhecidos.

## 13. Indicadores operacionais do SaaS

Painel interno da plataforma deve acompanhar:
- empresas cadastradas, ativas, em avaliação, inadimplentes e canceladas;
- conversão de avaliação para plano pago e churn;
- receita recorrente mensal/anual e inadimplência;
- usuários ativos, rotas processadas, armazenamento e uso por tenant;
- falhas de login, webhooks, e-mail, integrações e sincronização;
- disponibilidade, latência, erros, custo por tenant e tickets de suporte.

Não exibir dados operacionais de uma empresa a outra. Métricas agregadas devem evitar exposição de dados pessoais ou comerciais.

## 14. Pendências de decisão comercial

Não fixar preço, franquias ou provedor de cobrança antes de:
- estimar custo real por empresa (banco, storage, egress, e-mail, mapas, deploy e suporte);
- entrevistar empresas-alvo e medir volume de rotas/usuários/arquivos;
- comparar provedores e tarifas atuais;
- definir suporte, horário, SLA e política de cancelamento.

## 15. Limites desta etapa

Este commit documenta a direção SaaS e os critérios de aceite. Não cria tabelas, não ativa multi-tenancy, não altera policies, usuários, dados ou buckets, não conecta gateway de pagamento e não publica o produto. A fundação atual continua isolada na branch de migração até testes e homologação.
