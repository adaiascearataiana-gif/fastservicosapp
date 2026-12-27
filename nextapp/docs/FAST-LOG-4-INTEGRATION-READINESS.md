# FAST Log 4.0 — gate de integração multiempresa

Atualizado em: 27/12/2026  
Branch: `fast-log-4/migration-foundation`  
Commit de referência da correção de configuração: `bcfb6936f3dcdd842ea830240b56be5ab3b619bc`

## Estado de validação do commit de referência

- GitHub Actions — workflow `FAST Log 4 - Next.js CI`, execução #250: **success**.
- Verificações incluídas no CI: TypeScript, testes, lint e build.
- Status Vercel no mesmo SHA: **success**.
- A aprovação acima vale para o SHA indicado; deve ser repetida após qualquer commit posterior.
- PR #17 permanece como trilha de migração gradual; este documento não autoriza merge ou deploy de produção.

## Auditoria de integração encontrada no código

### 1. Contexto multiempresa: fundação implementada, ainda não operacional nos módulos

- `tenant-context.ts` define os contratos de tenant, membership e permissão explícita.
- `tenant-service.ts` resolve tenant e membership usando o ID autenticado.
- `tenant-context-handler.ts` valida o token no Supabase Auth e retorna somente o contexto mínimo.
- `tenant-supabase-repository.ts` consulta `tenants` e `tenant_memberships` com o token da sessão.
- A rota `/api/tenant/context` usa o cookie HttpOnly `fast_token`.
- A fundação não cria tenants, não concede permissões de módulo e não isola por si só os dados das tabelas operacionais.

### 2. Bloqueio: páginas operacionais ainda não exigem tenant/permissão

Na revisão de `relatorio`, `pendentes`, `despesas` e `clientes`, as páginas chamam `validarAcessoSupabase(token)` e depois consultam os repositórios legados. Não foi encontrada chamada a `validarPermissaoSupabase` nem resolução obrigatória de tenant antes dessas leituras.

A função `validarPermissaoSupabase` existe, mas o próprio comentário no código diz que sua ativação depende de RPC SQL aplicada e homologada. Além disso, essa RPC de permissão FAST não substitui o vínculo tenant + membership + autorização por módulo.

**Regra de segurança:** não conectar nem liberar essas páginas como SaaS multiempresa até que tenant ativo, membership ativa, permissão explícita e escopo tenant dos dados sejam validados no servidor em cada operação de leitura e escrita.

### 3. Bloqueio de configuração Supabase

**Correção implementada na branch:** o commit `bcfb6936f3dcdd842ea830240b56be5ab3b619bc` removeu os fallbacks literais do projeto antigo em `nextapp/src/lib/supabase.ts`. A configuração agora é validada no momento de cada operação, sem exigir secrets durante o build; ausência ou URL inválida gera erro explícito antes de qualquer chamada HTTP.

- Variáveis documentadas: `SUPABASE_URL` e `SUPABASE_KEY`.
- Criado `nextapp/.env.example` com placeholders, sem credenciais reais.
- README atualizado: somente chave publicável/anon, nunca `service_role`; cada ambiente deve receber a URL e a chave do projeto correspondente.
- Testes sintéticos atualizados para usar URL/chave fictícias e criado `supabase-config.test.mjs` para verificar ausência de variáveis e rejeição de URL inválida.

**Ainda pendente:** confirmar qual é o projeto Supabase de destino de desenvolvimento, preview e produção; configurar essas variáveis nos ambientes correspondentes; executar CI para o commit final e testar Auth/refresh contra um projeto isolado. Não há alteração de variáveis na Vercel nem em Supabase nesta etapa.

Nenhuma credencial ou valor secreto deve ser copiado para este documento.

### 4. SQL e dados

- `fastlog4-tenant-schema.draft.sql` é um rascunho; não foi aplicado nem homologado.
- `fastlog4-security-foundation.draft.sql` é um rascunho separado; não foi aplicado nem homologado.
- Não adicionar `tenant_id` às tabelas legadas nem criar policies operacionais antes de mapear titularidade, relacionamentos, consumidores legados, backfill e estratégia de rollback.
- Não executar migrations, backfill, alteração de RLS, buckets, secrets ou permissões no projeto de produção nesta etapa.

## Próxima sequência segura

1. Confirmar o projeto Supabase de destino por ambiente e eliminar fallback legado silencioso.
2. Criar ambiente Supabase isolado de homologação e provisionar somente o schema draft revisado, após aprovação explícita específica.
3. Criar tenants e usuários sintéticos A/B, com memberships e permissões distintas.
4. Testar isolamento RLS por tabela e por operação, inclusive acesso cruzado, usuário removido, tenant suspenso, sessão expirada e falhas de rede.
5. Mapear cada tabela operacional e suas relações para tenant, preservando IDs, dados históricos e tombstones.
6. Implementar camada server-side de autorização tenant por módulo/operação; adicionar testes negativos antes de migrar páginas.
7. Migrar um módulo de cada vez, começando por leitura somente após os testes de isolamento passarem.
8. Preparar backup, plano de rollback e homologação funcional antes de qualquer rollout.

## Critério para liberar a próxima fase

A integração dos módulos só pode começar quando configuração Supabase estiver inequívoca e os testes reais de isolamento tenant em homologação passarem. Até lá, a fundação multiempresa é **parcial**, não um SaaS pronto para clientes.


## Revisão adicional da branch — 27/12/2026

### CI do commit atual verificado

- Commit: `56abdc558c2121490e0ce3116ca9df4b2fa7c86a`.
- GitHub Actions #260: **success** — TypeScript, testes, ESLint e build Next.js aprovados.
- PR #17 continua aberta em rascunho; nenhum merge ou deploy de produção foi realizado.

### Limite de autorização confirmado nas quatro páginas existentes

A revisão direta de `relatorio`, `pendentes`, `despesas` e `clientes` confirmou que as páginas validam a sessão Auth e a autorização global legada via `fast_autorizado`, mas ainda não exigem tenant/membership nem chamam a permissão explícita por módulo antes das consultas. Como a auditoria RLS já encontrou policies públicas permissivas nas tabelas legadas, autenticação global não equivale a isolamento por empresa.

**Bloqueio:** não habilitar dados operacionais como SaaS multiempresa, nem adicionar CRUD, até existir autorização server-side por tenant/membership/módulo e testes RLS reais com empresas sintéticas A/B. A interface atual é uma fundação de leitura autenticada, não uma prova de isolamento multi-tenant.

### Concorrência na renovação de sessão

- O proxy renova o refresh token quando a expiração está próxima e grava os tokens rotacionados em cookies HttpOnly.
- O teste atual cobre sucesso, refresh revogado, falhas temporárias e ausência do refresh token rotacionado; não simula duas requisições/abas concorrentes usando o mesmo refresh token.
- Não existe mutex distribuído ou coordenação compartilhada entre instâncias serverless no código revisado. Um lock apenas em memória não seria garantia suficiente em Vercel.
- A mitigação depende de validar a configuração real de rotação/reuse interval do Supabase Auth e testar concorrência, ordem de respostas e revogação em projeto isolado. Não afirmar que esse cenário está resolvido até executar esse teste.

### Próximas ações seguras

1. Preparar teste determinístico da política de refresh concorrente, sem chamar o Auth de produção.
2. Confirmar em ambiente isolado a configuração de rotação/reutilização de refresh tokens e o comportamento de duas abas.
3. Manter as páginas operacionais bloqueadas para lançamento multiempresa até autorização tenant e RLS passarem em homologação.
4. Prosseguir com inventário de contratos por módulo sem criar operações de escrita com campos presumidos.


## Verificação do commit 67a3d043 — 27/12/2026

- GitHub Actions — execução #262 para o commit `67a3d043805ac66e3870e7fddf7a263e96480f29`: **success**. TypeScript, testes, ESLint e build concluídos.
- `SESSION-REFRESH.md` agora descreve explicitamente a corrida entre renovações, a possibilidade de respostas fora de ordem e a necessidade de coordenação compartilhada; não foi introduzido lock em memória como falsa correção.
- PR #17 permanece aberta e em rascunho. Sem merge, sem deploy de produção e sem alterações no Supabase remoto.

### Auditoria direta das páginas Next.js — quatro módulos de leitura

Arquivos examinados na branch:
- `nextapp/src/app/relatorio/page.tsx`
- `nextapp/src/app/pendentes/page.tsx`
- `nextapp/src/app/despesas/page.tsx`
- `nextapp/src/app/clientes/page.tsx`

Resultado:
- As quatro páginas exigem o cookie `fast_token` e chamam `validarAcessoSupabase(token)`.
- Em seguida consultam diretamente os métodos legados `listarRotas`, `listarPendentes`, `listarDespesas` e `listarClientes`.
- Nenhuma resolve o contexto de tenant/membership antes da consulta.
- Nenhuma exige permissão explícita de módulo/operação antes da consulta.
- A rota `/api/tenant/context` e o repositório server-side de tenant existem, mas não estão conectados a essas leituras.
- O helper `validarPermissaoSupabase` não foi integrado às páginas; mesmo que fosse chamado, não substituiria a validação de tenant, membership e escopo dos registros.

**Conclusão:** os quatro módulos são atualmente leituras autenticadas pelo mecanismo global legado, não módulos SaaS multiempresa. Não promover esse código para clientes nem presumir isolamento entre empresas.

### Próximo bloqueio técnico

Antes de alterar essas páginas, é necessário definir como cada tabela e relação legada será associada a uma empresa, como registros históricos serão atribuídos sem perda e como RLS impedirá acesso cruzado. A auditoria anterior identificou políticas permissivas nas tabelas operacionais; portanto, adicionar apenas um seletor de empresa ou filtrar no frontend seria inseguro.

A próxima entrega segura é uma matriz de titularidade e autorização por tabela/operação para FAST, ROTAS, DESPESAS, CLIENTE e MOTORISTA. Nenhuma migration, backfill, policy, CRUD ou mudança de dados deve ser aplicada em produção nessa fase.
