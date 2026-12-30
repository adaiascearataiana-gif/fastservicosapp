# Revisão de segurança e integração — login por QR

Data da revisão: 30/12/2026

## Estado verificado

- Branch de migração: `fast-log-4/migration-foundation`, HEAD `bcd3eb03e2f71255d8d2be7a10adcf2042a9e796`.
- `main`: HEAD `feb05bdf42370f739ed69524fefd77945edb672d`.
- PR #17 permanece aberta, em rascunho e sem merge.
- O fluxo de QR está presente somente na `main`; a branch de migração não contém os endpoints, a tela de autorização nem a dependência `qrcode`.

## Contratos identificados no fluxo da main

1. O servidor gera um segredo aleatório, guarda apenas seu SHA-256 na tabela `qr_logins` e entrega o segredo ao navegador criador em cookie HttpOnly com escopo `/api/qr`.
2. O celular precisa estar autenticado no FAST. A aprovação gera um magic-link por meio da API administrativa do Supabase.
3. O navegador criador consulta o estado e deve ser o único capaz de consumir o QR, mediante o segredo do cookie.
4. O acesso à API administrativa depende de `SUPABASE_SERVICE_KEY`; essa chave não pode ser enviada ao navegador.
5. O QR expira em aproximadamente dois minutos e a transição de estado tenta garantir uso único.

## Incompatibilidade que impede copiar o código sem adaptação

A implementação de `trocarPorSessao` na main retorna apenas `access_token` e `expires_in`. A branch de migração exige `access_token`, `refresh_token` e expiração para manter três cookies HttpOnly (`fast_token`, `fast_refresh`, `fast_expira_em`) e renovar a sessão com rotação. Incorporar o código como está degradaria a renovação e faria o login por QR não obedecer ao contrato de sessão da migração.

## Riscos e correções necessárias antes de ativar

- **Consumo antes da troca:** o endpoint de estado marca o QR como usado e apaga `token_hash` antes de trocar o hash por sessão. Se a verificação do magic-link falhar temporariamente, o QR fica consumido sem entregar uma sessão. Alterar o fluxo para reservar/consumir de forma atômica e permitir recuperação segura, sem permitir replay.
- **Limitação de tentativas:** não há rate limit explícito nos endpoints de criação, consulta e aprovação. Adicionar limites por sessão/IP e limites de geração de QR, com resposta 429 e sem registrar segredos.
- **Proteção de segredos:** exigir `SUPABASE_SERVICE_KEY` somente no servidor, validar configuração no runtime e impedir que a chave apareça em logs, bundles ou respostas.
- **Validade e concorrência:** validar rigorosamente a expiração e fazer transições condicionais de estado no banco; testar duas aprovações e duas consultas simultâneas.
- **HTTP/cache:** respostas com estado de QR e sessão devem usar `Cache-Control: no-store`; não registrar token_hash, segredo ou tokens em logs.
- **CSRF e origem:** restringir a aprovação a POST, validar origem/host e manter a sessão do aprovador obrigatória.
- **SQL:** o script `QR-LOGIN.sql` cria a tabela e ativa RLS sem policies, revogando grants de anon/authenticated. Ainda precisa de revisão em ambiente isolado, grants mínimos para o papel servidor e política de retenção/limpeza. Não aplicar diretamente em produção.
- **UX e sessão:** ao aprovar, a conta autenticada no celular é a identidade que deve entrar no computador; confirmar que o e-mail/identidade retornados pelo Auth correspondem ao usuário autorizado FAST.

## Plano de integração na branch

1. Adaptar a troca magic-link para exigir e validar `access_token`, `refresh_token` e `expires_in`.
2. Gravar os três cookies HttpOnly da migração no navegador que consome o QR, com os mesmos atributos e tempos de vida do login por senha.
3. Adaptar a tela de login e as rotas QR à configuração dinâmica `SUPABASE_URL` / `SUPABASE_KEY` da branch, mantendo `SUPABASE_SERVICE_KEY` exclusiva do servidor.
4. Integrar a dependência e lockfile de forma reproduzível.
5. Adicionar testes de contrato para expiração, replay, falha transitória na troca, refresh token ausente, concorrência e ausência de vazamento da service key.
6. Executar CI e validar o fluxo em ambiente Supabase isolado antes de disponibilizar o QR em produção.

## Decisão desta revisão

Não copiar o fluxo da main diretamente e não ativar QR nesta etapa. A integração fica bloqueada até a correção do ciclo de consumo/troca, rate limiting, dependências reproduzíveis e testes. Nenhum SQL foi aplicado; nenhuma configuração, tabela ou dado do Supabase foi alterado; main e produção permanecem intocadas.
