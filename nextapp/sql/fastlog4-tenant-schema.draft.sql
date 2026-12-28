-- FAST Log 4.0 — schema multiempresa (RASCUNHO DE HOMOLOGAÇÃO)
-- NÃO APLICADO. Não executar em produção.
-- Pré-requisitos: projeto Supabase isolado, backup verificado e revisão humana.
-- O desenho é compatível com tenant-context.ts e tenant-supabase-repository.ts.

begin;

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 120),
  slug text not null check (slug = lower(slug) and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status text not null default 'active'
    check (status in ('active', 'suspended', 'closed')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists tenants_slug_lower_uidx
  on public.tenants (lower(slug));

create index if not exists tenants_status_created_idx
  on public.tenants (status, created_at desc);

create table if not exists public.tenant_memberships (
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  status text not null default 'invited'
    check (status in ('active', 'invited', 'suspended', 'removed')),
  role text not null
    check (role in ('owner', 'admin', 'manager', 'operator', 'viewer')),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, user_id)
);

create index if not exists tenant_memberships_user_status_idx
  on public.tenant_memberships (user_id, status, tenant_id);

create index if not exists tenant_memberships_tenant_status_idx
  on public.tenant_memberships (tenant_id, status, user_id);

-- Perfil operacional de motorista é separado da membership: uma pessoa pode
-- pertencer à empresa sem ser motorista. A FK composta impede perfil sem
-- vínculo na mesma empresa. Criação/convite/aprovação ficam no backend.
create table if not exists public.driver_profiles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  user_id uuid not null,
  legacy_motorista_id bigint check (legacy_motorista_id is null or legacy_motorista_id > 0),
  legacy_access_id bigint check (legacy_access_id is null or legacy_access_id > 0),
  display_name text not null check (length(btrim(display_name)) between 2 and 120),
  status text not null default 'invited'
    check (status in ('invited', 'active', 'suspended', 'removed')),
  approved_by uuid references auth.users(id) on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint driver_profiles_membership_fk
    foreign key (tenant_id, user_id)
    references public.tenant_memberships (tenant_id, user_id)
    on delete restrict,
  constraint driver_profiles_approval_pair_check
    check ((approved_by is null) = (approved_at is null)),
  constraint driver_profiles_tenant_user_uidx unique (tenant_id, user_id)
);

create unique index if not exists driver_profiles_legacy_motorista_uidx
  on public.driver_profiles (tenant_id, legacy_motorista_id)
  where legacy_motorista_id is not null;

create unique index if not exists driver_profiles_legacy_access_uidx
  on public.driver_profiles (tenant_id, legacy_access_id)
  where legacy_access_id is not null;

create index if not exists driver_profiles_tenant_status_idx
  on public.driver_profiles (tenant_id, status, id);

create index if not exists driver_profiles_user_status_idx
  on public.driver_profiles (user_id, status, tenant_id);

alter table public.tenants enable row level security;
alter table public.tenant_memberships enable row level security;
alter table public.driver_profiles enable row level security;

-- Sem escrita direta pelo navegador: criação de empresa, convites, alteração
-- de papel/status e encerramento pertencem a fluxos server-side administrativos.
revoke all on public.tenants from anon, authenticated;
revoke all on public.tenant_memberships from anon, authenticated;
revoke all on public.driver_profiles from anon, authenticated;
grant select on public.tenants to authenticated;
grant select on public.tenant_memberships to authenticated;
grant select on public.driver_profiles to authenticated;

drop policy if exists tenants_select_member on public.tenants;
create policy tenants_select_member
on public.tenants for select to authenticated
using (
  exists (
    select 1
    from public.tenant_memberships m
    where m.tenant_id = tenants.id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and tenants.status = 'active'
  )
);

drop policy if exists tenant_memberships_select_self on public.tenant_memberships;
create policy tenant_memberships_select_self
on public.tenant_memberships for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists driver_profiles_select_self on public.driver_profiles;
create policy driver_profiles_select_self
on public.driver_profiles for select to authenticated
using (user_id = (select auth.uid()));

commit;

-- Homologação obrigatória antes de qualquer uso:
-- 1. Criar duas empresas sintéticas A/B e usuários A1, A2, B1 e sem vínculo.
-- 2. A1/A2 leem somente tenant A e memberships cujo user_id seja o próprio.
-- 3. B1 lê somente tenant B; nenhum usuário lista ou lê a outra empresa.
-- 4. Usuário sem vínculo recebe zero linhas em ambas as tabelas.
-- 5. Alterar tenant_id/user_id na URL PostgREST não contorna RLS.
-- 6. anon não lê nem grava; authenticated não insere, atualiza ou exclui.
-- 7. status suspended/closed e membership invited/suspended/removed
--    não liberam leitura de tenant nem contexto operacional; memberships
--    próprias ainda podem ser consultadas para exibir o estado do vínculo.
-- 8. Testar concorrência, índices, slug duplicado e referências Auth.
-- 9. Provisionamento inicial do tenant + owner é feito por backend confiável;
--    nunca permitir que o primeiro usuário se autoproclame owner.
-- 10. Perfil de motorista só existe com membership composta no mesmo tenant;
--     usuário lê apenas o próprio perfil. Gestão/administração não está liberada.
-- 11. Duplicidade de legacy IDs por tenant deve falhar e ir para reconciliação manual.
-- 12. Não adicionar tenant_id às tabelas legadas até resolver titularidade,
--     órfãos, dados compartilhados, tombstones, fotos e plano de rollback.
