-- ============================================================================
-- Políticas RLS de ESCRITA para o role `anon` — app "fast-next" (feature parity)
-- Rodar no SQL Editor do Supabase (projeto: fastservicos).
-- Permite INSERT/UPDATE/DELETE nas tabelas usadas pelo CRUD do novo app:
--   clientes, motoristas, despesas, rotas, pagamentos_clientes, pix_cobrancas
-- O app usa a chave anon (LEGACY_ANON). Sem essas políticas, writes retornam 401/403.
-- ============================================================================

-- 1) Grants de privilégio de tabela (PostgREST verifica isto antes do RLS)
GRANT INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon;
-- Sequências: os privilégios válidos são USAGE/SELECT/UPDATE (não INSERT/DELETE).
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO anon;

-- 2) RLS ativada (caso não esteja) + políticas de escrita
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE motoristas ENABLE ROW LEVEL SECURITY;
ALTER TABLE despesas ENABLE ROW LEVEL SECURITY;
ALTER TABLE rotas ENABLE ROW LEVEL SECURITY;
ALTER TABLE pagamentos_clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE pix_cobrancas ENABLE ROW LEVEL SECURITY;

-- Políticas: anon pode inserir, atualizar e deletar qualquer linha
-- (o app é um painel interno com a chave anon pública — ajuste se quiser
--  restringir, ex.: usando auth.jwt() ou credenciais específicas).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['clientes','motoristas','despesas','rotas','pagamentos_clientes','pix_cobrancas']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "anon_write_%s" ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY "anon_write_%s" ON %I FOR ALL USING (true) WITH CHECK (true)',
      t, t
    );
  END LOOP;
END $$;

-- (Repita para outras tabelas que eventualmente venha a escreve: destinos,
--  fotos_drive, dados_empresa, etc.)
