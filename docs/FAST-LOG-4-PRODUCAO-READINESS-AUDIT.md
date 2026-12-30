# FAST Log 4.0 — auditoria de prontidão para homologação e produção

Data: 30/12/2026
Branch: `fast-log-4/migration-foundation`

## Resultado executivo

A fundação Next.js/TypeScript e o CI inicial existem, mas o sistema não está pronto para certificação ou produção. O banco atual é o projeto Supabase `fastservicos` (`yhxuplhohhetzloxvgku`). A tentativa autorizada de criar uma branch de homologação foi recusada pela plataforma: Supabase Branching exige plano Pro ou superior. Não houve criação de branch nem alteração no projeto de produção.

O repositório não contém `supabase/config.toml` nem uma configuração equivalente de Supabase CLI no root ou em `nextapp/`. Há apenas uma migration versionada em `supabase/migrations/` e drafts SQL adicionais. Assim, ainda não há um fluxo reproduzível de provisionamento local/homologação comprovado.

## Achado crítico: script genérico de correção RLS não é certificável

O arquivo legado `correcao-rls-supabase.sql` substitui políticas abertas por políticas que autorizam qualquer linha a qualquer usuário autenticado, usando apenas `auth.role() = 'authenticated'`. Isso bloqueia anon, mas NÃO isola empresas, funcionários, clientes ou motoristas. Em um produto multiempresa, todos os usuários autenticados poderiam potencialmente consultar e modificar dados de outras empresas.

**Decisão:** não executar esse script em produção nem tratá-lo como correção final de segurança. Qualquer substituição deve ser desenhada por tabela/operação, com identidade validada e escopo de tenant/ownership, incluindo fluxos públicos intencionais com acesso restrito.

## Estado do inventário de dados e identidade

O inventário versionado confirma tabelas operacionais legadas, mas não há mapeamento suficiente de usuários Auth para funcionários/permissões: `usuarios_permissoes` estava vazia no snapshot documentado. A estrutura multiempresa `tenants` e `tenant_memberships` é contrato/draft, não schema provisionado. O adaptador atual consulta somente leitura com token do usuário e depende de RLS ainda não criada e testada.

Não fazer backfill, criar usuários reais, nem conectar os módulos ao adaptador até fechar o mapeamento e provar isolamento entre duas empresas sintéticas.

## Bloqueios para certificação

1. **Homologação Supabase:** branching indisponível no plano atual. Alternativas: criar projeto Supabase separado (exige escolha explícita da organização e confirmação de custo, se houver) ou configurar Supabase local com CLI/Docker e migrations reproduzíveis.
2. **RLS multiempresa:** desenhar e testar policies por tabela; revisar grants, funções SECURITY DEFINER, search_path, buckets e dados sensíveis.
3. **QR e sessão:** integração QR não foi copiada da main. A troca atual de magic-link precisa entregar access e refresh token e o fluxo precisa corrigir consumo prematuro, replay, concorrência, rate limit e no-store.
4. **Módulos:** clientes e despesas ainda não têm CRUD completo; rotas não têm fluxo operacional integral; portal Cliente e Motorista não estão migrados integralmente.
5. **Integrações:** Drive, Brevo e sincronização offline ainda precisam de testes ponta a ponta.
6. **Certificação:** faltam testes funcionais por papel, isolamento multi-tenant, segurança, regressão, dispositivos, carga, backup/restauração e rollback.

## Proibições de segurança mantidas

- Não aplicar `correcao-rls-supabase.sql` no banco real.
- Não executar migrations/drafts no projeto de produção.
- Não importar dados pessoais de produção para ambiente de teste.
- Não mesclar a PR #17 nem publicar em produção sem validação e autorização específica.
- Não afirmar que a aplicação está certificada com base somente em CI/build.

## Próximas ações seguras

1. Escolher/configurar ambiente isolado sem tocar na produção.
2. Transformar drafts de schema/RLS em migrations versionadas e revisáveis.
3. Implementar testes automatizados para isolamento e autorização.
4. Integrar o QR ao contrato de refresh-token da branch.
5. Só então ativar CRUD e fluxo dos módulos em ambiente de homologação.

## Percentual

A estimativa gerencial permanece em 25% concluído / 75% restante. Este relatório não aumenta o percentual: ele transforma bloqueios de homologação e segurança em critérios explícitos de aceite.
