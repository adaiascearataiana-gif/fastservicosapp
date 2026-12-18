-- FAST: recupera os NOMES de clientes e lugares apagados da nuvem em 18/12/2026 (06:16 Brasilia)
-- Rode no Supabase > SQL Editor, SOMENTE depois de publicar o FAST 5.7.17 e abrir o app uma vez.
-- Endereco, telefone e demais dados NAO ficam guardados em fast_apagados: voltam so os nomes.

-- 1) CLIENTES
insert into clientes (id, dados, updated_at, nome, telefone)
select a.registro_id::bigint,
       jsonb_build_object(
         'id', a.registro_id::bigint, 'nome', a.nome, 'doc', '', 'obs', 'Recuperado dos apagados em 18/12/2026',
         'email', '', 'apelido', '', 'endereco', '', 'telefone', '', 'whatsapp', '', 'pagamento', '',
         'tipoPessoa', 'PF', 'responsavel', '',
         'updatedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
         'dataCadastro', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')),
       now(), a.nome, ''
from (select distinct on (registro_id) registro_id, nome
      from fast_apagados
      where tabela = 'clientes' and apagado_em >= '2026-12-18 09:16:00+00' and apagado_em < '2026-12-18 09:17:00+00'
      order by registro_id, apagado_em desc) a
where a.nome is not null and a.nome <> ''
  and not exists (select 1 from clientes c where c.id = a.registro_id::bigint);

-- 2) LUGARES
insert into destinos (id, destino, nome, endereco, bairro, telefone, usado_em, updated_at, local)
select a.registro_id::bigint, a.nome, a.nome, '', '', '', 0, now(), ''
from (select distinct on (registro_id) registro_id, nome
      from fast_apagados
      where tabela = 'destinos' and apagado_em >= '2026-12-18 09:16:00+00' and apagado_em < '2026-12-18 09:17:00+00'
      order by registro_id, apagado_em desc) a
where a.nome is not null and a.nome <> ''
  and not exists (select 1 from destinos d where d.id = a.registro_id::bigint);

-- 3) tira da lista de apagados os registros recuperados (senao os aparelhos apagam de novo)
delete from fast_apagados
where tabela in ('clientes', 'destinos') and apagado_em >= '2026-12-18 09:16:00+00' and apagado_em < '2026-12-18 09:17:00+00';

-- 4) conferencia
select (select count(*) from clientes) as clientes, (select count(*) from destinos) as lugares;
