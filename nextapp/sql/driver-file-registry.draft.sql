-- FAST Log 4.0 — registro de documentos e comprovantes (RASCUNHO)
-- NÃO APLICAR EM PRODUÇÃO. NÃO FOI EXECUTADO EM NENHUM BANCO.
-- Dependências: modelo canônico de tenants, rotas e vínculo motorista/Auth
-- ainda precisam ser formalizados. Por isso, tenant_id e route_id não têm FK
-- neste draft; não presumimos PK/tipo de tabelas que ainda não foram migradas.
--
-- Objetivo: armazenar metadados e object key, nunca URL assinada persistente.
-- O bucket privado e seus endpoints serão preparados separadamente após testes.

begin;

create table if not exists public.fast_driver_files (
  id uuid primary key default gen_random_uuid(),

  -- Identidade do tenant no modelo SaaS futuro (UUID).
  -- FK será adicionada somente após a tabela canônica de tenants ser definida.
  tenant_id uuid not null,

  -- PKs legadas confirmadas como bigint. delivery_item_id aponta para
  -- sequencias_itens.id; route_id aponta para rotas.id quando disponível.
  driver_id bigint not null,
  route_id bigint null,
  delivery_item_id bigint null,

  owner_auth_user_id uuid not null references auth.users(id) on delete restrict,
  file_kind text not null check (
    file_kind in ('identity_document','vehicle_document','delivery_photo','delivery_receipt')
  ),
  bucket_id text not null check (length(bucket_id) between 1 and 100),
  object_key text not null check (
    length(object_key) between 1 and 1024
    and left(object_key, 1) <> '/'
    and position(chr(92) in object_key) = 0
    and position('/../' in '/' || object_key || '/') = 0
    and position('/./' in '/' || object_key || '/') = 0
  ),

  mime_type text not null check (
    mime_type in ('image/jpeg','image/png','image/webp','application/pdf')
  ),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  original_name text not null check (
    length(original_name) between 1 and 160
    and position('/' in original_name) = 0
    and position(chr(92) in original_name) = 0
  ),
  sha256_hex text null check (
    sha256_hex is null or sha256_hex ~ '^[0-9a-f]{64}$'
  ),

  status text not null default 'active'
    check (status in ('active','quarantined','deleted','legacy_pending')),
  legacy_source text null,
  legacy_reference text null,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null,

  constraint fast_driver_files_bucket_key_unique unique (bucket_id, object_key),
  constraint fast_driver_files_route_kind_check check (
    (file_kind in ('delivery_photo','delivery_receipt') and delivery_item_id is not null)
    or
    (file_kind in ('identity_document','vehicle_document') and route_id is null and delivery_item_id is null)
  ),
  constraint fast_driver_files_delivery_size_check check (
    file_kind not in ('delivery_photo','delivery_receipt') or size_bytes <= 8388608
  )
);

create index if not exists fast_driver_files_tenant_driver_idx
  on public.fast_driver_files (tenant_id, driver_id, created_at desc)
  where status = 'active';

create index if not exists fast_driver_files_tenant_route_idx
  on public.fast_driver_files (tenant_id, route_id, delivery_item_id, created_at desc)
  where status = 'active' and delivery_item_id is not null;

create index if not exists fast_driver_files_owner_idx
  on public.fast_driver_files (owner_auth_user_id, created_at desc)
  where status = 'active';

alter table public.fast_driver_files enable row level security;

-- Negação por padrão: nenhum acesso direto pelo Data API.
-- Endpoints server-side serão a única camada autorizada inicialmente.
revoke all on public.fast_driver_files from public, anon, authenticated;

commit;

-- CHECKLIST OBRIGATÓRIO ANTES DE HOMOLOGAR:
-- 1) Confirmar tipo/PK real de rotas e vínculo auth.users <-> motoristas.
-- 2) Definir tabela tenants e memberships, constraints compostas e FK.
-- 3) Adicionar RLS policies tenant-scoped somente após testes multiusuário.
-- 4) Storage privado: negar anon; não liberar authenticated por pasta/UID
--    isoladamente, pois isso não comprova vínculo tenant/motorista.
-- 5) Upload server-side: verificar JWT, membership ativa, motorista aprovado,
--    rota atribuída e operação upload_photo; conferir MIME pelo conteúdo,
--    tamanho real, checksum e antivírus/quarentena.
-- 6) Download server-side: revalidar autorização a cada solicitação e emitir
--    signed URL curta (10 min); não persistir URL assinada na tabela.
-- 7) Exclusão lógica primeiro; retenção e descarte físico conforme LGPD.
-- 8) Migrar legado por objeto, com checksum, relatório de órfãos e rollback.
-- 9) Validar RLS/Storage com usuários de empresas distintas em homologação.
