-- FAST: trava NO BANCO contra apagada em massa de clientes e lugares (vale para QUALQUER aparelho, ate versao antiga).
-- Se mais de 60 registros da mesma tabela forem apagados em 10 minutos, o banco RECUSA a exclusao.
-- Rode uma vez no Supabase (projeto fastservicos) > SQL Editor.
create or replace function fast_bloqueia_apagada_em_massa() returns trigger language plpgsql as $$
declare n int;
begin
  select count(*) into n from fast_apagados where tabela = tg_table_name and apagado_em > now() - interval '10 minutes';
  if n > 60 then
    raise exception 'FAST: apagada em massa bloqueada (% registros em % nos ultimos 10 min)', n, tg_table_name;
  end if;
  return null;
end $$;

drop trigger if exists trg_fast_bloqueia_massa_clientes on clientes;
create trigger trg_fast_bloqueia_massa_clientes after delete on clientes for each statement execute function fast_bloqueia_apagada_em_massa();
drop trigger if exists trg_fast_bloqueia_massa_destinos on destinos;
create trigger trg_fast_bloqueia_massa_destinos after delete on destinos for each statement execute function fast_bloqueia_apagada_em_massa();

-- Para REMOVER a trava (se algum dia precisar apagar muitos de uma vez):
-- drop trigger trg_fast_bloqueia_massa_clientes on clientes;
-- drop trigger trg_fast_bloqueia_massa_destinos on destinos;
