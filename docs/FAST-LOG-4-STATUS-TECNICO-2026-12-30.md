# FAST Log 4.0 — estado técnico verificado em 30/12/2026

## Escopo
Leitura do GitHub e inspeção de arquivos. Esta atualização é documental e fica restrita à branch `fast-log-4/migration-foundation`. Nenhum dado, banco, segredo, configuração de produção, merge ou deploy foi alterado.

## Estado das branches e PRs
- Branch de migração: `fast-log-4/migration-foundation`.
- HEAD antes deste registro: `ac228b6701a2724d770bdb002de9190e76f14744`.
- PR #17: aberta, draft, não mesclada e `mergeable=false`.
- Comparação atual com `main`: 357 commits à frente e 14 atrás; estado `diverged`; merge-base `21fa70d1c41c6df68010932bfd7c0a8c36f252cd`.
- PR #18: já estava fechada e mesclada em `main` antes desta rodada; merge commit `e025f933edb628b45795c7013c4d2e26e3b53056`. Nenhum merge foi executado nesta rodada.
- CI #304 do HEAD anterior da branch: sucesso em TypeScript, testes, lint e build.

## QR Code — incompatibilidade ainda aberta
A revisão do código em `main` confirma que:
- `trocarPorSessao` retorna somente access token e duração, sem refresh token;
- `/api/qr/estado` marca o QR como usado e remove `token_hash` antes de trocar o magic-link por sessão;
- a rota grava somente `fast_token`;
- o fluxo não demonstra rate limiting explícito nos endpoints inspecionados.

A branch de migração mantém contrato de sessão com access token, refresh token e expiração em cookies HttpOnly. Portanto, copiar o QR atual sem adaptação degradaria o contrato de sessão e deixaria a falha transitória de troca sem recuperação.

## Decisão segura
Não fazer cherry-pick, merge ou rebase automático. A branch está divergente e a integração de QR exige desenho conjunto do consumo recuperável/uso único, renovação de sessão, origem confiável e limitação de tentativas. Manter o QR bloqueado nesta linha até haver testes de integração em ambiente isolado.

## Próximas verificações
1. Reconciliar documentalmente os 14 commits exclusivos de `main` com o escopo da migração, sem alterar a branch automaticamente.
2. Projetar o contrato único de sessão para login por senha e QR.
3. Implementar transição de QR recuperável e de uso único com teste de concorrência.
4. Executar testes end-to-end em Supabase isolado antes de qualquer ativação.
