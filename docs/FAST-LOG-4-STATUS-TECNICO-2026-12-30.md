# FAST Log 4.0 — estado técnico verificado em 30/12/2026

## Escopo
Leitura do GitHub e inspeção de arquivos. Registro documental restrito à branch `fast-log-4/migration-foundation`. Nenhum dado, banco, segredo ou configuração de produção foi alterado. Nenhum merge ou deploy foi executado.

## Estado das branches e PRs
- Branch de migração: `fast-log-4/migration-foundation`.
- HEAD da branch após esta rodada: `ae4fb9752ac71bd9684972090208e2e50676c826`.
- PR #17: aberta, draft, não mesclada e `mergeable=false`.
- Comparação atual com `main`: 360 commits à frente e 14 atrás; estado `diverged`; merge-base `21fa70d1c41c6df68010932bfd7c0a8c36f252cd`.
- PR #18 já estava fechada e integrada à `main` antes desta rodada; merge commit `e025f933edb628b45795c7013c4d2e26e3b53056`. Nenhuma integração foi executada nesta rodada.
- CI #304 do commit de código anterior `ac228b6701a2724d770bdb002de9190e76f14744`: sucesso em TypeScript, testes, lint e build.
- O commit mais recente é apenas documental; a consulta de workflows para esse SHA não retornou execução.

## QR Code — incompatibilidade ainda aberta
A revisão do código em `main` confirma que:
- `trocarPorSessao` retorna somente access token e duração, sem refresh token;
- `/api/qr/estado` marca o QR como usado e remove `token_hash` antes de trocar o magic-link por sessão;
- a rota grava somente `fast_token`;
- não foi demonstrado rate limiting explícito nos endpoints inspecionados.

A branch de migração mantém contrato de sessão com access token, refresh token e expiração em cookies HttpOnly. Copiar o QR atual sem adaptação degradaria o contrato de sessão e deixaria falha transitória sem recuperação.

## Decisão segura
Não fazer cherry-pick, merge ou rebase automático. A branch está divergente. A integração de QR exige contrato conjunto para sessão, consumo de uso único recuperável, renovação, origem confiável e limitação de tentativas. Manter o QR bloqueado até haver testes de integração em ambiente isolado.

## Próximas verificações
1. Revisar os 14 commits exclusivos de `main` antes de qualquer reconciliação.
2. Definir contrato único de sessão para login por senha e QR.
3. Implementar transição de QR recuperável e de uso único com teste de concorrência.
4. Executar testes end-to-end em Supabase isolado antes de qualquer ativação.


## Atualização da revisão do delta de main — 30/12/2026, 16h

- A revisão do delta de `main` identificou 53 caminhos alterados na comparação, incluindo novas páginas, APIs, biblioteca Supabase, SQL RLS e QR.
- Foram inspecionadas diretamente as rotas de clientes, despesas, motoristas, rotas e upload, além do cliente Supabase e endpoints QR.
- Confirmado bloqueio P0 adicional: as APIs de CRUD e upload do delta não validam sessão nem permissão antes de ler/gravar; as gravações usam chave pública anon. O script `nextapp/sql/rls-writes.sql` abre grants/policies para `anon`.
- As telas podem ser referência visual/funcional, mas as rotas de dados não devem ser integradas sem reconstrução da autorização server-side, identidade individual, escopo tenant e RLS.
- O documento detalhado é `docs/FAST-LOG-4-REVISAO-DELTA-MAIN-2026-12-30.md`, atualizado no commit `ae4fb9752ac71bd9684972090208e2e50676c826`.
- A revisão individual de todos os 14 commits ainda não foi concluída: o comparador disponível retornou estatísticas por arquivo e contagem, mas não expôs a lista completa de commits. Não foi feito cherry-pick, merge ou rebase.
- A estimativa global registrada pela auditoria de prontidão permanece **25% concluído / 75% restante**. Esta rodada acrescentou evidência e não justifica aumentar a estimativa.

## Estado de segurança e execução

Nenhuma API de produção foi chamada para gravação; nenhum banco, segredo, RLS, Storage, dado real, merge ou deploy foi alterado. A PR #17 continua aberta, draft e não mergeável.


## Hardening do handler de contexto multiempresa — 30/12/2026

Na branch `fast-log-4/migration-foundation`, a fundação multiempresa existente foi revisada diretamente. A rota piloto `/api/tenant/context` obtém `fast_token` do cookie HttpOnly, valida a sessão em `/auth/v1/user`, deriva o usuário exclusivamente da resposta Auth e consulta tenant/membership pelo token do próprio usuário. O repositório PostgREST usa filtros simultâneos `user_id` + `tenant_id`, chave publishable e `cache: no-store`; não usa service_role. Há testes de IDOR, identidade forjada, membership cruzada, configuração inválida, respostas malformadas e isolamento por módulo.

**Correção desta rodada:** `handleTenantContextRequest` agora captura falha ao ler o cookie de sessão e responde `503 session_unavailable`, em vez de deixar a exceção escapar do handler. Foi acrescentado teste que confirma que Auth e repositório não são chamados nessa condição.

- Commit do handler: `c891380a25ed21eeebe2b2b10dbcfe2e1a0d72bf`.
- Commit do teste: `7b9207c1f76c21cc402f02119926e2c409673cf0`.
- O status Vercel para o HEAD consultado está verde.
- Não foi localizada execução GitHub Actions do workflow `fastlog-next-ci.yml` associada a esse HEAD; portanto, typecheck, testes, lint e build ainda precisam de confirmação por CI. O ambiente local desta sessão não tem dependências do projeto nem PostgreSQL/Docker para executar os testes localmente.

**Limites:** a rota de contexto é piloto somente de leitura; não protege automaticamente os módulos operacionais FAST, ROTAS, DESPESAS, CLIENTE e MOTORISTA. O schema multiempresa ainda é documentado como não provisionado. Não aplicar SQL draft nem ativar permissões antes da homologação completa.


## Revisão adicional do QR e contrato de sessão — 30/12/2026

A branch `fast-log-4/migration-foundation` não contém os arquivos QR de `main`; por isso, não foi feito cherry-pick nem portabilidade parcial. A inspeção de `main` encontrou:

- `nextapp/QR-LOGIN.sql`: tabela `public.qr_logins` com RLS habilitada e sem policies para `anon`/ `authenticated`; operações são feitas no servidor com chave de serviço.
- `nextapp/src/lib/qr.ts`: `gerarTokenHash` usa o endpoint Admin `generate_link`; `trocarPorSessao` retorna somente `access_token` e `expires_in`, descartando `refresh_token`.
- `nextapp/src/app/api/qr/estado/route.ts`: faz PATCH condicional de `aprovado` para `usado` e apaga `token_hash` **antes** de chamar `trocarPorSessao`. Se a troca falhar temporariamente, o QR fica consumido sem sessão emitida.
- A rota grava apenas o cookie `fast_token`; não cria o par access/refresh nem segue o contrato de renovação documentado na branch de migração.
- `nextapp/src/app/api/qr/aprovar/route.ts`: verifica o token atual do aprovador e gera magic link; não foi encontrado rate limiting explícito nos arquivos inspecionados.

**Decisão:** não portar esse fluxo até existir uma transição de consumo recuperável/atômica (incluindo falhas e concorrência), contrato de sessão único com refresh, validação de origem/CSRF e limitação de tentativas. O endpoint piloto de tenant permanece apenas leitura e não é uma autorização para ativar QR.

Nenhum token, segredo, banco, SQL ou dado real foi acessado para gravação. A revisão de QR foi estática no código de `main`.

## CI da branch — 30/12/2026

O workflow `fastlog-next-ci.yml` executou no HEAD `81eb52756c098b9ddb4822185f3bf31e88a2a16f` (run `52830476408`) e concluiu com sucesso em Typecheck, Tests, Lint e Build. Isso valida a branch atual, mas não homologa os endpoints operacionais que ainda não foram integrados.
