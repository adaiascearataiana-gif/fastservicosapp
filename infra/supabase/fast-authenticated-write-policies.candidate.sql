-- CANDIDATO DE HOMOLOGAÇÃO — NÃO EXECUTAR EM PRODUÇÃO.
-- Revoga acesso público de leitura/escrita nas tabelas operacionais do FAST.
-- Antes de aplicar em homologação, confirmar que este projeto Supabase é dedicado
-- ao FAST e inventariar políticas/grants existentes e consumidores legados.
-- CRÍTICO: as policies abaixo usam apenas auth.uid() IS NOT NULL. Isso é
-- autenticação, não autorização por proprietário/administrador: qualquer conta
-- autenticada no projeto teria acesso a todas as linhas das tabelas listadas.
-- Este arquivo NÃO está aprovado para aplicação enquanto não houver uma
-- allowlist administrativa no banco ou isolamento por proprietário/tenant.
-- ATENÇÃO: há clientes/PWAs legados no repositório que ainda chamam o Supabase
-- diretamente. Não aplicar até migrá-los para APIs autenticadas ou definir
-- políticas/credenciais segregadas. A revogação global de sequências anon
-- também exige confirmar que o projeto Supabase não é compartilhado.

BEGIN;

DO $$
DECLARE
  tabela text;
BEGIN
  FOREACH tabela IN ARRAY ARRAY[
    'clientes',
    'motoristas',
    'despesas',
    'rotas',
    'pagamentos_clientes',
    'pix_cobrancas',
    'destinos',
    'dados_empresa',
    'rastreamento'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tabela);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', tabela);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', tabela);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'anon_write_' || tabela, tabela);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'fast_authenticated_access_' || tabela, tabela);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL)',
      'fast_authenticated_access_' || tabela,
      tabela
    );
  END LOOP;
END $$;

REVOKE USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public FROM anon;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO authenticated;

COMMIT;

-- Verificação obrigatória em homologação:
-- SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
-- FROM pg_policies
-- WHERE schemaname = 'public'
--   AND tablename IN ('clientes','motoristas','despesas','rotas','pagamentos_clientes','pix_cobrancas','destinos','dados_empresa','rastreamento')
-- ORDER BY tablename, policyname;
--
-- Confirmar também grants efetivos e testar:
-- 1) anon sem SELECT/INSERT/UPDATE/DELETE;
-- 2) authenticated com token válido autorizado;
-- 3) token expirado/ausente negado;
-- 4) nenhuma outra política permissiva amplia o acesso.
