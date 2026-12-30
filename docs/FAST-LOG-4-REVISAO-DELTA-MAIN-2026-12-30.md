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


## Revisão individual dos 14 commits exclusivos de main — 30/12/2026

A API de comparação completa confirmou exatamente 14 commits entre o merge-base e `main`. Foram conferidos os 14 SHAs, mensagens, datas, relações de parentesco e arquivos/patches disponíveis. A classificação funcional e de risco é:

| SHA abreviado | Mudança identificada | Avaliação |
|---|---|---|
| `044e00d6` | `.env.example` e ajuste do `.gitignore` | A chave `sb_publishable` é chave pública, não service-role. O padrão de ignore agora cobre `.env.local` e `.env.*.local`, mas não ignora todo arquivo `.env`; revisar antes de novos commits para evitar inclusão acidental de credenciais locais. |
| `43f79a99` | Primeira integração Next.js: design system, telas, APIs e Supabase | Grande conjunto funcional; endpoints novos não estabelecem sessão/tenant. Requer refazer a camada server-side antes de reutilizar APIs. |
| `c77f38c4` | Expõe erro de conexão na API de rotas | Diagnóstico útil em desenvolvimento, mas mensagem interna não deve ser devolvida ao cliente em produção. |
| `28bd93a6` | Normaliza URL e unifica chave Supabase | Corrige configuração/conectividade; precisa manter URL canônica e configuração por ambiente, sem credenciais divergentes hardcoded. |
| `3000c6c4` | Troca para chave publishable | Adequado usar chave pública no cliente, mas ela não autentica usuários nem substitui autorização/RLS. |
| `eb7e9fc7` | Fallback para URL Supabase correta | Ajuda a tolerar variável inválida, porém fallback silencioso pode mascarar ambiente configurado incorretamente; preferir validação explícita no startup. |
| `5f46cc54` | Fallback para chave anon legacy após 401 | Cria múltiplas fontes de configuração e pode ocultar credencial/ambiente incompatível; não resolve 401 por sessão nem autorização. |
| `ad60b4b2` | Inclui corpo da resposta Supabase no erro | Risco de exposição de detalhes internos; manter apenas logs redigidos no servidor e resposta genérica. |
| `d7ef54a1` | Portabilidade de recibos, rastreio, relatórios e CRUDs | Aumenta cobertura funcional, mas as rotas de dados precisam de autenticação, autorização por papel e filtro de tenant. |
| `528641c3` | Feature parity declarada com o app original | Aumenta superfície funcional e de dados; não é evidência de paridade homologada ou segurança. Necessita testes funcionais e de isolamento. |
| `61e4cc6f` | GRANT de sequências no SQL de RLS | Alteração de privilégios diretamente relacionada ao risco do script `rls-writes.sql`; não executar o script amplo. |
| `feb05bdf` | Login por QR Code | Fluxo útil, mas consumo antecipado de token e contrato de sessão incompleto permanecem bloqueadores. |
| `9e82d5df` | Merge da feature parity com QR/RLS | Commit de integração com conflitos resolvidos em vários arquivos centrais; não deve ser cherry-picked como unidade sem reauditoria de auth, APIs e dependências. |
| `e025f933` | Merge do PR #18 em main | Confirma que o conjunto chegou a `main`; não equivale a homologação de segurança ou autorização para integrá-lo à branch de migração. |

**Conclusão dos 14 commits:** a avaliação de histórico e de impacto está concluída (14/14 classificados). A leitura técnica dos arquivos críticos já confirma os bloqueios de RLS, APIs sem sessão/tenant e QR descritos acima. Isso não significa revisão linha a linha de todo o patch de todos os commits: os diffs extensos foram resumidos pelo serviço GitHub, e a revisão aprofundada deve continuar nos arquivos críticos antes de qualquer proposta de integração.

**Decisão mantida:** nenhum dos 14 commits será incorporado automaticamente. Reaproveitar apenas componentes/telas após validação, e reimplementar a camada de dados com identidade server-side, tenant scoping, grants mínimos, RLS e testes isolados.
