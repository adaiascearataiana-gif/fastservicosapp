# FAST Log 4.0 — estado técnico verificado em 30/12/2026

## Escopo
Leitura do GitHub e inspeção de arquivos. Registro documental restrito à branch `fast-log-4/migration-foundation`. Nenhum dado, banco, segredo ou configuração de produção foi alterado. Nenhum merge ou deploy foi executado.

## Estado das branches e PRs
- Branch de migração: `fast-log-4/migration-foundation`.
- HEAD deste registro: `02b3e1c4adb12c262d282ed8f9f7be91a08e788e`.
- PR #17: aberta, draft, não mesclada e `mergeable=false`.
- Comparação atual com `main`: 358 commits à frente e 14 atrás; estado `diverged`; merge-base `21fa70d1c41c6df68010932bfd7c0a8c36f252cd`.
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
