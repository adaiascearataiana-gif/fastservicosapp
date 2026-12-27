# FAST Log 4.0 — auditoria de integração Auth, permissões e multiempresa

Data da inspeção: 27/12/2026  
Escopo: leitura do código na branch `fast-log-4/migration-foundation`. Nenhuma chamada de escrita ao Supabase, nenhuma migration aplicada e nenhuma alteração em produção.

## Evidências verificadas

### 1. Autenticação atual do painel

- `nextapp/src/lib/supabase.ts` autentica por Supabase Auth e valida o usuário por `/auth/v1/user` e pelo RPC legado `fast_autorizado`.
- As páginas `relatorio`, `pendentes`, `despesas` e `clientes` chamam `validarAcessoSupabase(token)` antes das consultas.
- O login grava três cookies HttpOnly: `fast_token`, `fast_refresh` e `fast_expira_em`.
- `nextapp/src/proxy.ts` renova o refresh token, mas seu matcher cobre somente `/relatorio`, `/pendentes`, `/despesas` e `/clientes`. A página inicial apenas verifica a existência de `fast_token` antes de redirecionar; isso não equivale à validação remota da sessão.

### 2. Permissão por módulo ainda não está ativa nas páginas

- `validarPermissaoSupabase(token, modulo, acao)` existe em `nextapp/src/lib/supabase.ts` e falha de forma fechada para resposta diferente de boolean `true`, 401, 403, JSON inválido, erro de rede e 5xx.
- `nextapp/tests/permission-auth.test.mjs` testa esses comportamentos.
- Nas páginas verificadas, os imports e chamadas continuam usando `validarAcessoSupabase`; não foi encontrada chamada de `validarPermissaoSupabase` nas páginas de negócio inspecionadas.
- Portanto, o helper e seus testes são uma preparação técnica, não evidência de autorização efetiva por módulo em produção.

### 3. Multiempresa ainda é contrato, não isolamento executável

- `tenant-context.ts` contém tipos e resolução pura de tenant/membership.
- `tenant-service.ts` recebe uma interface `TenantRepository`, mas não implementa um repositório Supabase concreto.
- O serviço depende de `authenticatedUserId` confiável obtido no servidor; o contrato alerta para não aceitar userId do body/query.
- As páginas de negócio inspecionadas não resolvem tenant/membership nem aplicam tenant_id nas consultas.
- O código operacional de leitura em `supabase.ts` consulta tabelas legadas como `rotas`, `despesas` e `clientes` sem filtro de tenant.

### 4. Fundação SQL permanece em rascunho

- `nextapp/sql/fastlog4-security-foundation.draft.sql` está explicitamente identificado como rascunho, aditivo e não aplicado.
- O SQL cria perfis/permissões/auditoria, mas não conclui a camada multi-tenant operacional nem a migração das linhas legadas para tenant_id.
- As policies e funções propostas ainda dependem de revisão e homologação isolada. Não aplicar em produção como etapa automática.

## Bloqueios para declarar SaaS multiempresa operacional

1. Definir e implementar o repositório Supabase server-only para tenant, membership e grants, derivando user_id da sessão Auth validada.
2. Definir a tabela canônica de tenants e as chaves/constraints definitivas antes de FKs em tabelas operacionais.
3. Implementar resolução de tenant por requisição e filtros tenant-scoped em todas as consultas e mutações.
4. Desenhar e testar RLS fail-closed com usuários de duas empresas, incluindo tentativas de acesso cruzado.
5. Integrar autorização por módulo/ação em cada rota e Server Action, mantendo a negação por padrão.
6. Cobrir páginas e endpoints protegidos no fluxo de renovação de sessão; validar sessão antes de usar apenas a presença de cookie como sinal de login.
7. Executar testes de integração em projeto Supabase isolado, com dados sintéticos, antes de qualquer rollout.
8. Planejar backfill tenant_id preservando IDs, histórico, tombstones, fotos e referências legadas; reconciliar órfãos antes de impor NOT NULL/FKs.

## Próxima etapa segura

Implementar primeiro o repositório Supabase server-only e testes unitários com cliente HTTP/repositório simulado, sem executar SQL. Em seguida, integrar a resolução de tenant em uma rota piloto isolada e testar negação de acesso cruzado. Só depois ampliar para os cinco módulos.

## Limites desta auditoria

- Leitura de arquivos da branch; não é teste end-to-end.
- Não comprova estado de deploy nem comportamento do ambiente Vercel.
- Não houve conexão ou alteração no Supabase nesta etapa.
- Não houve merge, deploy de produção, alteração de secrets ou migração de dados.


## Atualização — adaptador e contrato de schema (27/12/2026)

- O repositório Supabase concreto foi adicionado em `tenant-supabase-repository.ts`; o wrapper server-only está em `tenant-repository.server.ts`. O adaptador usa access token do usuário e consulta tenant/membership via PostgREST.
- Testes unitários sintéticos do adaptador foram adicionados. CI #232 aprovou TypeScript, testes, ESLint e build para o commit `8a4b472`.
- Foi criado o draft `nextapp/sql/fastlog4-tenant-schema.draft.sql` e o contrato `docs/FAST-LOG-4-CONTRATO-MULTIEMPRESA.md`.
- O schema é proposta para homologação; tabelas continuam não provisionadas. Nenhuma página está integrada, nenhuma tabela operacional tem tenant_id e nenhum backfill foi executado.
- Próxima etapa: revisão estática do draft, testes RLS em projeto isolado e provisionamento transacional sintético de tenant + owner. Não aplicar em produção.


## Atualização — revisão estática de RLS do schema multiempresa (27/12/2026)

- CI #235 concluiu com sucesso para o HEAD `6a3a7e326dffa45792f21248cb51761653dd0409`; TypeScript, testes, lint e build concluíram sem falhas.
- A revisão identificou que a policy de leitura de tenant aceitava qualquer membership, inclusive `removed`, e tenant suspenso/fechado. O serviço já negava o contexto, mas a policy foi reforçada para permitir SELECT do tenant somente quando tenant e membership estão `active`.
- A leitura da própria linha de membership continua disponível inclusive para estados inativos, permitindo à aplicação explicar o estado do vínculo sem conceder acesso ao tenant.
- A alteração permanece somente no arquivo draft da branch; não houve execução SQL nem conexão de escrita ao Supabase.
- Próximo passo: validar o comportamento real das policies em projeto isolado com usuários Auth sintéticos. Sem ambiente isolado disponível, manter o draft sem aplicação.


## Atualização — homologação RLS preparada (27/12/2026)

- CI #235 concluiu com sucesso no SHA `6a3a7e326dffa45792f21248cb51761653dd0409`; todos os passos do job TypeScript, testes, lint e build passaram.
- CI #236 concluiu com sucesso no SHA `ee5bc34b175693cde2d3a67af1c1660e0ed7dbba`; TypeScript, testes, ESLint e build passaram.
- A policy `tenants_select_member` foi restringida a membership ativa e tenant ativo; a consulta da própria membership permanece possível para exibir seu estado.
- Criado `docs/FAST-LOG-4-ROTEIRO-HOMOLOGACAO-RLS.md` com pré-condições, usuários sintéticos, matriz de acesso, chamadas PostgREST e critérios de aprovação.
- O roteiro ainda não foi executado: não há evidência de homologação real RLS nesta etapa. A próxima dependência é um projeto Supabase isolado e usuários Auth sintéticos.
- Nenhum SQL foi aplicado, nenhum dado alterado, sem merge e sem deploy.


## Atualização — primeira rota piloto de contexto (27/12/2026)

- Adicionada `GET /api/tenant/context?tenantId=<uuid>` em `nextapp/src/app/api/tenant/context/route.ts`.
- A rota exige o cookie HttpOnly `fast_token`, valida o token no endpoint `/auth/v1/user` do Supabase Auth e deriva o `userId` exclusivamente da resposta Auth; não aceita identidade do cliente.
- Em seguida, resolve tenant e membership pelo repositório server-only usando o mesmo access token do usuário. A resposta positiva é mínima e marcada `no-store`; ausência de vínculo resulta em 403, sessão inválida em 401 e falha de serviço/configuração em 503.
- A rota é somente leitura: não consulta nem altera `rotas`, `despesas`, `clientes` ou qualquer outra tabela operacional; não cria tenants, não executa migrations e não concede permissões por módulo.
- A rota depende das tabelas `tenants` e `tenant_memberships` do schema draft. Como não há evidência de provisionamento em projeto isolado, a integração real ainda não foi homologada e deve responder indisponibilidade até que o ambiente de teste esteja preparado.
- Ainda faltam testes HTTP de integração da rota e execução RLS real com usuários sintéticos. O CI do commit que introduziu esta rota precisa ser confirmado separadamente.
- Nenhuma chamada de escrita ao Supabase, nenhuma migration aplicada, sem alteração de dados, sem merge e sem deploy.
