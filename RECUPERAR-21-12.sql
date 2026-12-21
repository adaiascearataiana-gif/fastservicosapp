-- FAST: recupera os NOMES de clientes e lugares apagados da nuvem em 21/12/2026 (~09:44 Brasilia)
-- Rode no Supabase (projeto fastservicos) > SQL Editor, DEPOIS de publicar o FAST 5.7.19.
-- Endereco, telefone e demais dados nao ficam em fast_apagados: voltam so os nomes.
insert into clientes (id, dados, updated_at)
select a.registro_id::bigint,
       jsonb_build_object('id', a.registro_id::bigint, 'nome', a.nome, 'doc', '', 'obs', 'Recuperado dos apagados em 21/12/2026',
         'email', '', 'apelido', '', 'endereco', '', 'telefone', '', 'whatsapp', '', 'pagamento', '', 'tipoPessoa', 'PF', 'responsavel', '',
         'updatedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
         'dataCadastro', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')), now()
from (select distinct on (registro_id) registro_id, nome from fast_apagados
      where tabela = 'clientes' and apagado_em >= '2026-12-21 12:40:00+00' and apagado_em < '2026-12-21 12:50:00+00'
      order by registro_id, apagado_em desc) a
where a.nome is not null and a.nome <> '' and not exists (select 1 from clientes c where c.id = a.registro_id::bigint);

insert into destinos (id, destino, endereco, bairro, telefone, usado_em, updated_at, local)
select a.registro_id::bigint, a.nome, '', '', '', 0, now(), ''
from (select distinct on (registro_id) registro_id, nome from fast_apagados
      where tabela = 'destinos' and apagado_em >= '2026-12-21 12:40:00+00' and apagado_em < '2026-12-21 12:50:00+00'
      order by registro_id, apagado_em desc) a
where a.nome is not null and a.nome <> '' and not exists (select 1 from destinos d where d.id = a.registro_id::bigint);

delete from fast_apagados where tabela in ('clientes', 'destinos') and apagado_em >= '2026-12-21 12:40:00+00' and apagado_em < '2026-12-21 12:50:00+00';

select (select count(*) from clientes) as clientes, (select count(*) from destinos) as lugares;
