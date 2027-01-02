-- BLOQUEIO DE SEGURANÇA — FAST Log 4.0
--
-- Este arquivo substitui o rascunho anterior que concedia CRUD amplo ao papel
-- anon em tabelas operacionais. NÃO execute políticas permissivas como:
--   USING (true) WITH CHECK (true)
-- nem GRANT de INSERT/UPDATE/DELETE em massa para anon.
--
-- Evidência revisada em 2027-01-01:
-- - As rotas /api/clientes, /api/despesas, /api/motoristas e /api/rotas
--   executavam gravações usando o JWT público anon.
-- - Rotas de leitura para dashboard, destinos, empresa, PIX, rastreamento,
--   recibos e relatórios não verificavam sessão neste handler.
-- - A matriz de autorização por tenant ainda é proposta e depende de
--   identidade/membership server-side e de políticas RLS por registro.
--
-- Este bloqueio é intencional: impede que uma cópia antiga do script seja
-- aplicada acidentalmente antes de a autorização autenticada e o isolamento
-- por empresa serem implementados e homologados.
--
-- Próximo passo obrigatório:
-- 1. Validar sessão Auth no servidor em cada API interna.
-- 2. Usar o access token do usuário nas chamadas PostgREST/Storage.
-- 3. Definir e testar escopo por empresa/tenant e por vínculo do registro.
-- 4. Preservar endpoints públicos apenas com token/capacidade específica.
-- 5. Homologar SELECT/INSERT/UPDATE/DELETE, Storage e RPCs em ambiente
--    descartável com contas de papéis distintos.
-- 6. Só então criar migrations aditivas e específicas, nunca grants globais.
--
-- Nenhuma policy ou privilégio é alterado por este arquivo.

do $$
begin
  raise exception
    'BLOQUEADO: anon CRUD amplo não é autorizado. Consulte docs/FAST-LOG-4-API-AUTH-BLOCKERS.md e homologue o modelo de tenant/RLS antes de criar políticas.';
end;
$$;
