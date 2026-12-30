# FAST Log 4.0 — revisão do delta de main (30/12/2026)

## Escopo e segurança da revisão

Comparação somente leitura entre `main` e `fast-log-4/migration-foundation`. Nenhum cherry-pick, merge, rebase, deploy, SQL ou alteração no Supabase foi executado.

- Merge-base: `21fa70d1c41c6df68010932bfd7c0a8c36f252cd`.
- HEAD atual de `main`: `e025f933edb628b45795c7013c4d2e26e3b53056`.
- HEAD da branch de migração na inspeção: `7f40a7cf8130f9506ee421b3f2c5a632a0356c62`.
- Comparação: divergente, 359 commits exclusivos da branch de migração e 14 exclusivos de `main`; PR #17 continua aberta, draft e não mergeável.
- O delta de `main` inclui uma implementação funcional adicional do Next.js, fluxo QR e scripts SQL; não é seguro tratá-lo como uma atualização trivial.

## Achado impeditivo — script de escrita pública

Arquivo em `main`: `nextapp/sql/rls-writes.sql`, blob `561277ee838eb931ed3e32a27ca6354da383d8f4`.

O script:
- concede INSERT/UPDATE/DELETE em todas as tabelas do schema `public` ao role `anon`;
- concede privilégios amplos em todas as sequências;
- cria policies `FOR ALL USING (true) WITH CHECK (true)` para `anon` em `clientes`, `motoristas`, `despesas`, `rotas`, `pagamentos_clientes` e `pix_cobrancas`.

Isso permite operações anônimas irrestritas nas tabelas cobertas pelas policies, sem identidade de usuário ou escopo de empresa. O próprio comentário do script descreve a permissão como ampla. **Não executar nem incorporar esse SQL.** A correção deve ser desenhada em conjunto com autenticação, autorização por papel/tenant, grants mínimos e RLS testada em ambiente isolado. Nenhuma policy ou grant foi alterado no projeto Supabase.

## QR Code — incompatibilidade confirmada no código

Arquivos de `main` inspecionados:
- `nextapp/src/app/api/qr/estado/route.ts`, blob `79b04709e4517f1c5c9a608f2f4c335f19287548`;
- `nextapp/src/lib/qr.ts`, blob `9feb420a195e59fce0e30cf23fb54d6e4303e2a9`;
- `nextapp/QR-LOGIN.sql` (incluído no delta de main).

A rota de estado faz a transição para `usado` e apaga `token_hash` antes de executar `trocarPorSessao`. Se a troca falhar, a credencial de uso único já foi consumida. Além disso, `trocarPorSessao` retorna somente access token e duração, enquanto a branch de migração usa access token, refresh token e expiração em três cookies HttpOnly. A integração direta quebraria o contrato de renovação.

**Decisão:** QR continua bloqueado até existir consumo atômico recuperável, sessão completa com refresh token, validação de origem canônica, limitação de tentativas e testes de concorrência/falha transitória.

## Funcionalidade adicional de main a reconciliar

O delta inclui páginas agrupadas sob `nextapp/src/app/(app)/`, APIs de clientes/despesas/motoristas/rotas/upload, navegação, componentes visuais e integração de QR. Esses recursos precisam ser comparados com os módulos e contratos da branch antes de qualquer integração. O script `rls-writes.sql` não pode ser usado como solução para habilitar os CRUDs.

## Próximas etapas

1. Comparar individualmente os 14 commits exclusivos de `main`, identificando alterações funcionais e conflitos por arquivo.
2. Separar funcionalidades reutilizáveis das decisões incompatíveis de autenticação/RLS.
3. Definir uma única autoridade server-side para identidade, permissões e escopo de dados.
4. Adaptar CRUDs e QR ao contrato seguro e à sessão rotativa da branch.
5. Validar em Supabase isolado, com testes negativos de acesso anônimo e entre empresas.
6. Só então preparar uma proposta de integração revisável; manter PR sem merge e produção intacta.

## Resultado desta revisão

Foi identificado um bloqueio de segurança concreto no SQL de `main`, além do bloqueio já conhecido no fluxo QR. Nenhuma alteração de banco, produção ou branch `main` foi realizada.


## Verificação adicional das APIs do delta

Foram lidas as rotas de clientes, despesas, motoristas, rotas e upload em `main`, além do cliente Supabase.

- `GET/POST/PATCH /api/clientes`, `/api/despesas`, `/api/motoristas` e `/api/rotas` não resolvem sessão nem verificam usuário/perfil antes de ler ou gravar.
- As rotas de escrita chamam helpers PostgREST com a chave pública anon fixa; o helper não recebe token de usuário nem escopo de empresa.
- `POST /api/upload` aceita multipart e envia para bucket público usando a mesma chave pública, sem autenticação da sessão.
- A rota de rotas devolve detalhes do erro Supabase na resposta de fallback, o que deve ser substituído por erro interno genérico e log redigido.
- O script `rls-writes.sql` concede grants amplos a `anon` e policies permissivas. A combinação com endpoints sem sessão significa que não existe autorização de usuário na camada API nem isolamento de tenant nesses fluxos.

**Bloqueio ampliado:** não liberar essas APIs para produção nem aplicar `rls-writes.sql`. A solução correta depende de uma sessão server-side verificável, autorização por função e tenant, queries escopadas e políticas RLS mínimas. Não basta esconder a chave anon — ela é pública por definição. Também não se deve adicionar service-role key no browser.

## Decisão de integração

As telas e componentes de main podem servir como referência funcional/visual, mas suas rotas de dados não podem ser transplantadas sem refazer a camada de identidade, autorização, validação e persistência. Nenhum dado real foi consultado ou alterado nesta revisão.
