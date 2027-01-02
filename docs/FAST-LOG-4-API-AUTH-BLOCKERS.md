# FAST Log 4.0 — bloqueios de autenticação e RLS

Data da revisão: 2027-01-01  
Repositório: `adaiascearataiana-gif/fastservicosapp`  
Base revisada: `main` — `e025f933edb628b45795c7013c4d2e26e3b53056`

## Resumo executivo

A versão Next.js presente em `main` contém rotas de API que não verificam a sessão antes de consultar dados ou executar gravações. Parte das gravações usa o JWT público `anon`, e o rascunho anterior `nextapp/sql/rls-writes.sql` propunha CRUD amplo para esse papel.

O risco não é resolvido apenas por ocultar páginas, proteger navegação no navegador ou validar um token em uma única tela. Cada API interna precisa validar a sessão no servidor e o banco precisa aplicar autorização por usuário, empresa/tenant e vínculo do registro.

## Evidências no código de main

Revisão estática dos arquivos:

- `nextapp/src/app/api/clientes/route.ts`: GET, POST e PATCH não verificam sessão; POST/PATCH chamam helpers de escrita sem token de usuário.
- `nextapp/src/app/api/despesas/route.ts`: GET, POST e PATCH sem verificação de sessão; escrita via helpers com JWT anon.
- `nextapp/src/app/api/motoristas/route.ts`: GET, POST e PATCH sem verificação de sessão; escrita via helpers com JWT anon.
- `nextapp/src/app/api/rotas/route.ts`: GET, POST sem verificação de sessão; escrita via helper com JWT anon.
- `nextapp/src/app/api/dashboard/route.ts`, `destinos/route.ts`, `empresa/route.ts`, `pix/route.ts`, `rastreamento/route.ts`, `recibos/route.ts` e `relatorios/route.ts`: handlers GET não verificam sessão.
- `nextapp/src/lib/supabase.ts`: `supabaseInsert`, `supabaseUpdate` e `supabaseDelete` usam JWT anon; `supabaseGet` também faz leitura sem token de usuário.
- `nextapp/src/app/api/upload/route.ts`: upload usa chave pública e retorna URL pública do bucket `documentos`; não valida sessão, vínculo do registro, MIME real nem limite de tamanho no handler.
- `nextapp/sql/rls-writes.sql` (versão anterior): concedia INSERT/UPDATE/DELETE em massa a `anon` e criava policies `FOR ALL USING (true) WITH CHECK (true)` para tabelas operacionais.

A página de login grava `fast_token` em cookie HttpOnly. A existência desse cookie não protege automaticamente as rotas que não o leem nem o validam. O módulo `nextapp/src/lib/qr.ts` já contém `emailDoToken(token)`, que consulta `/auth/v1/user` com o token e retorna o e-mail apenas quando o Supabase aceita a sessão; hoje esse helper é usado pelo fluxo de aprovação de QR, mas não pelas rotas de dados. Ele é um ponto de partida reutilizável para uma fronteira server-side, após separar o helper de autenticação do módulo específico de QR. A validação de identidade, sozinha, ainda não substitui a autorização por tenant e por registro.

## Bloqueio preventivo

O script `nextapp/sql/rls-writes.sql` foi substituído nesta branch por um bloqueio explícito que lança exceção e não concede/revoga privilégios. Isso evita a execução acidental do rascunho permissivo. Nenhuma operação SQL foi executada.

## Dependências para correção funcional

1. Criar uma fronteira server-side única para validar o cookie de sessão com Supabase Auth; falhar fechado para sessão ausente, inválida ou indisponível.
2. Fazer as rotas internas exigirem sessão e passarem o access token autenticado às chamadas PostgREST/Storage; não usar JWT anon para operações internas.
3. Mapear identidade Auth para funcionário/motorista/cliente e vínculo com tenant, sem presumir que o papel legado equivale a um papel SaaS.
4. Definir autorização por ação e por registro; o tenant solicitado pelo navegador nunca é prova de pertencimento.
5. Separar explicitamente endpoints públicos (ex.: rastreio por token de capacidade, login QR e callbacks) dos endpoints administrativos.
6. Aplicar políticas RLS específicas e grants mínimos apenas após validar os contratos reais e dependências legadas.
7. Homologar leitura, escrita, exclusão, upload/download e RPCs com contas de Owner, Admin, Operação, Financeiro, RH, Motorista, Cliente, Suporte e usuário sem vínculo.
8. Adicionar testes de integração que comprovem negação de acesso cruzado entre empresas e usuários, inclusive por URL/API direta.

## Reconciliação da migração

A PR #17 (`fast-log-4/migration-foundation`) está 368 commits à frente e 14 atrás de `main`. O compare entre a base original da PR (`21fa70d1`) e o `main` atual encontrou nove arquivos sobrepostos, incluindo `nextapp/package.json`, páginas de clientes/despesas/login, `globals.css`, `layout.tsx`, `page.tsx` e `lib/supabase.ts`. O GitHub informa `mergeable=false` para a PR #17.

Não executar merge, rebase ou substituição de branches em lote. A reconciliação deve portar as alterações de segurança de forma seletiva sobre o `main` atual, preservando as páginas e APIs novas, com testes por módulo.

A inspeção complementar da branch `fast-log-4/migration-foundation` mostra que `nextapp/src/proxy.ts` usa matcher apenas para `/relatorio`, `/pendentes`, `/despesas` e `/clientes`; ele não cobre `/api/**`. O handler `tenant-context-handler.ts` protege somente a consulta de contexto de tenant que o invoca. Portanto, portar o proxy ou o handler isoladamente não corrige as rotas API listadas acima: cada Route Handler precisa de autenticação e autorização explícitas, ou de uma fronteira comum que cubra e teste todas as rotas internas. Endpoints públicos precisam de autorização por capacidade específica.

## Limites desta revisão

- Revisão estática do código versionado; não prova que o script SQL anterior tenha sido aplicado ao Supabase.
- Nenhuma conexão ao banco foi aberta nesta etapa.
- Nenhuma tabela, policy, grant, bucket, objeto, credencial ou dado foi alterado.
- Nenhum merge ou deploy foi realizado.
