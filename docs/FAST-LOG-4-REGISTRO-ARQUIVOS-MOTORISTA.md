# FAST Log 4.0 — Registro de arquivos do motorista

Status: desenho de dados e SQL draft publicados na branch; não executados no Supabase.

## Modelo proposto

A tabela `public.fast_driver_files` guarda apenas metadados e o caminho do objeto:
- tenant UUID e motorista legado (bigint);
- rota como texto temporariamente, até confirmar o identificador canônico;
- usuário Auth proprietário e usuário que cadastrou;
- categoria, bucket, object key, MIME, tamanho e checksum;
- estado de segurança/migração (`active`, `quarantined`, `deleted`, `legacy_pending`);
- referência legada para reconciliação controlada.

A tabela não armazena URL pública ou URL assinada. URLs assinadas são efêmeras e geradas no download após revalidar a autorização.

## Segurança por padrão

O draft ativa RLS e revoga acesso direto de `anon` e `authenticated`. Não há policy de leitura/escrita deliberadamente: os endpoints server-side ainda não existem. Não conceder acesso direto ao Storage baseado somente em `auth.uid()` ou nome de pasta, porque isso não valida tenant, aprovação do motorista ou atribuição da rota.

## Decisões pendentes antes de homologação

1. Formalizar a tabela canônica de tenants/memberships e suas chaves.
2. Confirmar PK e tipo do identificador de rotas no esquema legado.
3. Confirmar vínculo entre `auth.users` e `motoristas`.
4. Implementar endpoints autenticados de upload/download/exclusão, com verificação do conteúdo real do arquivo, limite, checksum e quarentena.
5. Criar policies de Storage e RLS após testes de isolamento entre empresas.
6. Migrar objetos antigos sem interromper URLs/consumidores existentes; reconciliar referências e órfãos antes de alterar buckets.
7. Definir retenção, descarte e auditoria conforme LGPD.

O arquivo SQL é apenas uma proposta revisável. Não aplicar em produção nem em homologação até resolver as dependências acima.

## Confirmação do esquema legado (auditoria somente leitura)

No projeto Supabase auditado, `rotas.id`, `sequencias_itens.id` e `sequencias_itens.rota_id` são bigint. A tabela `motorista_fotos` possui `motorista_id` bigint e `item_id` bigint, além de URL/campo `foto`. Não foram encontradas FKs formais entre essas tabelas. `motoristas` e `motorista_fotos` estavam sem registros na consulta de contagem; isso não prova ausência de arquivos nos buckets.

Por isso, o draft foi ajustado para manter `route_id bigint` e `delivery_item_id bigint`, este último para associar o comprovante ao item de entrega. As constraints/FKs ficam pendentes até validar a reconciliação real entre item, rota e motorista. O limite de 8 MiB para fotos/comprovantes agora também está refletido no SQL, além do limite geral de 10 MiB para documentos.

A auditoria não encontrou FKs declaradas para as relações de motorista/rota/foto. Antes de criar FKs ou migrar dados, executar relatório de órfãos e validar correspondência por IDs e registros reais. A consulta foi somente leitura; nenhuma tabela foi criada ou alterada no Supabase.
