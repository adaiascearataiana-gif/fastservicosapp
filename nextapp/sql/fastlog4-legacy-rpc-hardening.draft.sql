-- FAST Log 4.0 — restrição de EXECUTE em RPCs legadas (RASCUNHO)
-- NÃO aplicar em produção sem homologação e aprovação do plano de corte.
-- Base: leitura somente de ACLs, definições e chamadas do código legado.
-- Nenhuma definição de função ou trigger é substituída neste arquivo.

begin;

-- O app Cliente chama esta RPC com sessão Supabase autenticada.
-- O corpo também exige auth.uid() e e-mail JWT; anon não é necessário.
revoke execute on function public.cliente_atualizar_dados(
  text, text, text, text, text, text, text
) from public, anon;
grant execute on function public.cliente_atualizar_dados(
  text, text, text, text, text, text, text
) to authenticated, service_role;

-- Consulta suporte_admins usando o e-mail JWT; chamada anônima não é necessária.
revoke execute on function public.fast_eh_admin() from public, anon;
grant execute on function public.fast_eh_admin() to authenticated, service_role;

-- Esta função foi confirmada como função de trigger AFTER DELETE em clientes e
-- destinos. Não há chamada direta localizada no app. A revogação direta precisa
-- ser testada em homologação para confirmar que os dois triggers continuam
-- registrando tombstones corretamente.
revoke execute on function public.fast_registrar_apagado()
  from public, anon, authenticated;
grant execute on function public.fast_registrar_apagado() to service_role;

commit;

-- RPCs deliberadamente NÃO revogadas nesta etapa:
--   public.rastrear(text)                  — rastreamento público do cliente/site.
--   public.suporte_abrir(...)               — abertura de chamados pelo widget.
--   public.suporte_enviar(text,text)        — mensagens por chave de chamado.
--   public.suporte_lidas(text)              — confirmação de leitura por chave.
--   public.suporte_meus(text[])             — consulta de chamados por chaves.
-- Elas precisam de revisão específica de rate limit, entropia/posse de chave,
-- validação de payload e escopo de retorno antes de qualquer alteração.

-- Este script NÃO corrige search_path mutável. As nove funções apontadas pelo
-- Advisor precisam de revisão de corpo e qualificação de objetos em migração
-- separada, sem simplesmente trocar search_path e quebrar referências legadas.
