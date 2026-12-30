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
