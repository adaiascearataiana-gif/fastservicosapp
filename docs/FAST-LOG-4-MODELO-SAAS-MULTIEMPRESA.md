# FAST Log 4.0 — modelo SaaS multiempresa (proposta, não executada)

**Status:** desenho lógico para revisão. Não é migration SQL e não foi aplicado ao Supabase.  
**Branch:** `fast-log-4/migration-foundation`  
**Objetivo:** permitir que várias transportadoras usem o FAST Log sem compartilhar dados, usuários operacionais ou arquivos.

## 1. Evidências que condicionam o desenho

- O fluxo Next.js atual autentica no Supabase Auth e consulta a autorização global legada `fast_autorizado()`; isso não representa uma associação a empresa.
- Os contratos `tenant-context.ts` e `tenant-service.ts` são puros e testáveis, mas ainda não consultam Auth, banco ou cookies.
- O schema operacional auditado tem identificadores heterogêneos: `rotas.id`, `clientes.id` e `motoristas.id` são bigint; `funcionarios.id` é UUID.
- Não foi identificada uma tabela canônica `tenants` ou `tenant_memberships` no inventário consultado.
- Há tabelas legadas sem FK formal e políticas RLS públicas permissivas. Ativar `tenant_id` sem reconciliar ownership pode expor dados ou bloquear operações existentes.

## 2. Modelo lógico proposto

### `tenants`

Uma empresa/conta contratante.

- `id`: UUID gerado no servidor.
- `slug`: identificador único para URL, não usado como autorização.
- `name`: nome empresarial exibido.
- `status`: `pending`, `active`, `suspended`, `closed`.
- `created_at`, `updated_at`.

### `tenant_memberships`

Associa uma identidade Supabase Auth a uma empresa. Um usuário pode pertencer a mais de uma empresa.

- `id`: UUID.
- `tenant_id`: FK para `tenants.id`.
- `user_id`: FK para `auth.users.id`.
- `role`: papel-base empresarial, sem conceder acesso por si só.
- `status`: `invited`, `active`, `suspended`, `removed`.
- `created_at`, `updated_at`.
- Restrição única: `(tenant_id, user_id)`.

### `tenant_invitations`

Convite de usuário para empresa, com token armazenado apenas como hash, validade, estado e autor. Aceitar convite exige sessão Auth verificada e confirmação de posse do endereço convidado. Tokens expirados, usados ou revogados não podem ser reutilizados.

### `tenant_permissions`

Permissões explícitas por membership, módulo e ação. O papel-base serve para agrupar/administrar pessoas; não deve criar bypass implícito de escrita. Ações são avaliadas no servidor e novamente no banco via RLS.

Módulos iniciais alinhados ao produto: `fast`, `rotas`, `despesas`, `clientes`, `motoristas`, `equipe`, `relatorios`, `configuracoes`. A matriz final precisa ser validada contra os cinco aplicativos legados e seus fluxos reais.

### `tenant_subscriptions` e catálogo de planos

Separar catálogo comercial, assinatura da empresa, limites/entitlements e estado de cobrança. Não codificar preço ou provedor de pagamento neste estágio. A empresa pode existir em estado de avaliação/pending sem ganhar automaticamente privilégios de produção.

### `tenant_audit_logs`

Registrar ator, tenant, ação, entidade, resultado, data e request-id. Evitar guardar tokens, senhas, documentos completos ou payloads sensíveis desnecessários. A leitura deve ser restrita a papéis autorizados.

### Perfis operacionais

- Perfil de motorista deve ser separado de membership e de identidade Auth.
- Uma identidade pode estar associada a empresas distintas; a unicidade de perfil deve ser por tenant e usuário, não global.
- A ligação com o legado deve preservar o ID numérico original em campo explícito `legacy_driver_id bigint`, sem conversão de nome/telefone.
- Perfis de funcionário também precisam de associação explícita e auditável; `funcionarios.id` UUID não deve ser confundido com `motoristas.id` bigint.
- Papéis legados `entregador` e `motorista` continuam distintos até a matriz funcional confirmar equivalência.

## 3. Isolamento de dados

Cada registro de negócio pertencente a uma empresa terá `tenant_id` UUID obrigatório somente depois de ownership ser reconciliado e validado. O tenant nunca será aceito como autoridade a partir do body, query string ou localStorage: o servidor resolve a identidade Auth e confirma membership ativo para o tenant solicitado.

Regras mínimas:

1. Sem usuário Auth válido: negar.
2. Sem tenant ativo: negar.
3. Sem membership ativo para o par usuário/tenant: negar.
4. Membership suspenso/removido ou convite pendente: negar.
5. Sem permissão explícita para módulo/ação: negar.
6. Falha de banco, RPC ou serviço de autorização: negar.
7. A mesma regra vale para páginas, Route Handlers, Server Actions, RPCs, Storage, Realtime, exportações, tarefas agendadas e sincronização offline.
8. Service-role fica somente em código server-side estritamente necessário; nunca no navegador.

RLS deve ser fail-closed e comparar o tenant do registro com o tenant autorizado da sessão/membership. Não criar policies permissivas como `USING (true)`, nem confiar apenas no proxy de navegação.

## 4. Estratégia de migração sem quebrar o FAST atual

1. **Inventário:** mapear todas as tabelas, RPCs, triggers, buckets, filas offline e integrações que leem ou escrevem dados legados.
2. **Definir ownership:** identificar a empresa proprietária de cada conjunto de dados por evidência administrativa confiável. Não deduzir por nome, telefone, endereço ou sequência de IDs.
3. **Ambiente isolado:** criar tenant de teste e usuários Auth sintéticos, sem copiar dados pessoais de produção.
4. **Schema aditivo:** criar tabelas de tenant/membership/permissões e colunas auxiliares em staging; não tornar `tenant_id` obrigatório antes do backfill reconciliado.
5. **Backfill auditável:** preencher tenant_id em lotes com relatório de linhas mapeadas, ambíguas e sem proprietário; manter IDs, referências e tombstones.
6. **RLS paralela:** testar tenant A contra tenant B em SELECT/INSERT/UPDATE/DELETE, Storage, RPC, Realtime e exportações.
7. **Módulo piloto:** migrar um fluxo de leitura e depois uma mutação, comparando resultados com o legado.
8. **Rollout gradual:** habilitar por empresa/módulo com feature flag, métricas e rollback testado.
9. **Legado:** manter compatibilidade até confirmar que todos os clientes e aplicativos foram migrados; só então planejar desativação, nunca apagar dados como parte automática do rollout.

## 5. Testes de aceitação obrigatórios

- Usuário A acessa tenant A e não acessa tenant B, mesmo adulterando URL, body, cookie ou parâmetro.
- Usuário com membership em A e B só acessa o tenant selecionado e autorizado.
- Membership ausente, convidado, suspenso ou removido nega acesso.
- Tenant pending, suspenso ou fechado nega operações conforme política aprovada.
- Papel sem grant não consegue executar ação; owner/admin não ganha bypass implícito de mutação.
- Atribuição de motorista a rota de outra empresa é negada.
- Arquivos e URLs assinadas não podem ser reutilizados entre tenants; URLs curtas e geradas após autorização.
- IDs legados e registros excluídos/tombstones permanecem reconciliáveis.
- Falha de Auth/RPC/banco resulta em negação, sem fallback público.
- FAST interno atual continua funcionando em paralelo durante homologação, sem ser confundido com uma membership SaaS.

## 6. Decisões ainda abertas — não presumir

- Tipos finais e nomes das tabelas/colunas após revisão completa do schema e convenções existentes.
- Se cada empresa terá múltiplas filiais/unidades e como isso limita dados.
- Matriz definitiva de papéis e permissões para cada módulo/ação.
- Política de convites, domínio de e-mail, recuperação e transferência de propriedade.
- Planos, limites, período de avaliação, cobrança, inadimplência e provedor.
- Regras de retenção, exportação, exclusão e atendimento aos direitos LGPD.
- Estratégia de ownership para dados legados que hoje não possuem tenant explícito.

## 7. Critério de avanço

Este documento não habilita o modo SaaS. O próximo artefato técnico só deve ser um SQL draft depois de fechar os itens de ownership, tipos, nomes canônicos e estratégia de RLS. Até lá, o trabalho permanece em contratos puros, documentação e testes sintéticos. Nenhuma alteração no Supabase, merge ou deploy de produção está autorizada por este documento.
