-- FAST Log 4.0 — fundação de identidade e permissões (RASCUNHO)
-- Este arquivo é aditivo e NÃO foi aplicado ao Supabase.
-- Não remove nem altera políticas/tabelas legadas.
-- Aplicar somente em projeto de homologação após revisão.

begin;

create table if not exists public.fast_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text not null,
  role text not null default 'operations'
    check (role in ('owner','admin','operations','finance','hr','driver','client','support')),
  active boolean not null default true,
  -- Papel original preservado sem colapsar entregador e motorista.
  legacy_role text null check (
    legacy_role is null or legacy_role in
      ('administrador','financeiro','atendimento','entregador','motorista')
  ),
  -- Chaves confirmadas no schema atual (somente leitura):
  -- funcionarios.id = uuid; motoristas.id e clientes.id = bigint.
  employee_id uuid null references public.funcionarios(id) on delete set null,
  driver_id bigint null references public.motoristas(id) on delete set null,
  customer_id bigint null references public.clientes(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists fast_profiles_email_lower_uidx
  on public.fast_profiles (lower(email));

create table if not exists public.fast_permissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.fast_profiles(user_id) on delete cascade,
  module text not null,
  action text not null,
  allowed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, module, action)
);

create index if not exists fast_permissions_user_module_idx
  on public.fast_permissions (user_id, module);

-- Permissões padrão por papel legado. Esta tabela não substitui
-- overrides individuais em fast_permissions; um override explícito prevalece.
create table if not exists public.fast_role_permissions (
  legacy_role text not null check (
    legacy_role in ('administrador','financeiro','atendimento','entregador','motorista')
  ),
  module text not null,
  action text not null,
  allowed boolean not null default false,
  primary key (legacy_role, module, action)
);

create index if not exists fast_role_permissions_lookup_idx
  on public.fast_role_permissions (legacy_role, module, action);

-- Matriz mínima para os módulos que já existem no painel Next.js.
-- Não concede escrita: cada ação de mutação deve ser aprovada e testada separadamente.
insert into public.fast_role_permissions (legacy_role, module, action, allowed)
values
  ('administrador','inicio','view',true),
  ('administrador','logistica','view',true),
  ('administrador','financeiro','view',true),
  ('administrador','cadastros','view',true),
  ('administrador','equipe','view',true),
  ('administrador','rh','view',true),
  ('administrador','analises','view',true),
  ('financeiro','inicio','view',true),
  ('financeiro','financeiro','view',true),
  ('financeiro','analises','view',true),
  ('atendimento','inicio','view',true),
  ('atendimento','logistica','view',true),
  ('atendimento','cadastros','view',true),
  ('entregador','inicio','view',true),
  ('entregador','logistica','view',true),
  ('motorista','inicio','view',true),
  ('motorista','logistica','view',true)
on conflict (legacy_role, module, action) do update
set allowed = excluded.allowed;

create table if not exists public.fast_audit_logs (
  id bigint generated always as identity primary key,
  actor_user_id uuid not null references auth.users(id),
  action text not null,
  entity text not null,
  entity_id text,
  result text not null check (result in ('success','denied','failure')),
  request_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists fast_audit_logs_entity_idx
  on public.fast_audit_logs (entity, entity_id, created_at desc);
create index if not exists fast_audit_logs_actor_idx
  on public.fast_audit_logs (actor_user_id, created_at desc);

alter table public.fast_profiles enable row level security;
alter table public.fast_permissions enable row level security;
alter table public.fast_role_permissions enable row level security;
alter table public.fast_audit_logs enable row level security;

-- SECURITY DEFINER com search_path fixo evita resolução insegura de objetos.
create or replace function public.fast_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.fast_profiles p
    where p.user_id = (select auth.uid())
      and p.active = true
      and p.role in ('owner','admin')
  );
$$;

create or replace function public.fast_is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.fast_profiles p
    where p.user_id = (select auth.uid())
      and p.active = true
      and p.role = 'owner'
  );
$$;

create or replace function public.fast_has_permission(p_module text, p_action text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.fast_profiles p
    where p.user_id = (select auth.uid())
      and p.active = true
      and (
        -- Owner/admin recebem leitura geral; ações de mutação exigem
        -- permissão explícita, mesmo para perfis administrativos.
        (p_action = 'view' and p.role in ('owner','admin'))
        or coalesce(
          (
            select a.allowed
            from public.fast_permissions a
            where a.user_id = p.user_id
              and a.module = p_module
              and a.action = p_action
          ),
          (
            select rp.allowed
            from public.fast_role_permissions rp
            where rp.legacy_role = p.legacy_role
              and rp.module = p_module
              and rp.action = p_action
          ),
          false
        )
      )
  );
$$;

revoke all on function public.fast_is_admin() from public, anon;
revoke all on function public.fast_is_owner() from public, anon;
revoke all on function public.fast_has_permission(text,text) from public, anon;
grant execute on function public.fast_is_admin() to authenticated;
grant execute on function public.fast_is_owner() to authenticated;
grant execute on function public.fast_has_permission(text,text) to authenticated;

revoke all on public.fast_profiles from anon, authenticated;
revoke all on public.fast_permissions from anon, authenticated;
revoke all on public.fast_role_permissions from anon, authenticated;
revoke all on public.fast_audit_logs from anon, authenticated;

-- O cliente autenticado só consulta; mutações de perfis/permissões/auditoria
-- ficam reservadas a fluxo administrativo server-side a ser implementado.
grant select on public.fast_profiles to authenticated;
grant select on public.fast_permissions to authenticated;
grant select on public.fast_role_permissions to authenticated;
grant select on public.fast_audit_logs to authenticated;

drop policy if exists fast_profiles_read_self_or_admin on public.fast_profiles;
create policy fast_profiles_read_self_or_admin
on public.fast_profiles for select to authenticated
using (user_id = (select auth.uid()) or (select public.fast_is_admin()));

drop policy if exists fast_profiles_admin_manage on public.fast_profiles;
drop policy if exists fast_profiles_owner_manage on public.fast_profiles;
create policy fast_profiles_owner_manage
on public.fast_profiles for all to authenticated
using ((select public.fast_is_owner()))
with check ((select public.fast_is_owner()));

drop policy if exists fast_permissions_read_self_or_admin on public.fast_permissions;
create policy fast_permissions_read_self_or_admin
on public.fast_permissions for select to authenticated
using (user_id = (select auth.uid()) or (select public.fast_is_admin()));

drop policy if exists fast_role_permissions_read_admin on public.fast_role_permissions;
create policy fast_role_permissions_read_admin
on public.fast_role_permissions for select to authenticated
using ((select public.fast_is_admin()));

drop policy if exists fast_permissions_admin_manage on public.fast_permissions;
create policy fast_permissions_admin_manage
on public.fast_permissions for all to authenticated
using ((select public.fast_is_admin()))
with check ((select public.fast_is_admin()));

drop policy if exists fast_audit_read_admin on public.fast_audit_logs;
create policy fast_audit_read_admin
on public.fast_audit_logs for select to authenticated
using ((select public.fast_is_admin()));

commit;

-- IMPORTANTE:
-- 1) Este rascunho só cria a fundação de identidade/permissões/auditoria.
-- 2) Não revoga permissões anon nem altera as tabelas legadas.
-- 3) Antes de aplicar, validar grants padrão do projeto, FK employee/driver/customer,
--    política de provisionamento do primeiro owner e integração com Auth.
-- 4) Provisionar o primeiro owner por processo administrativo seguro fora do cadastro público.
-- 5) Testar com usuários separados em homologação: owner, operação, financeiro,
--    RH, motorista, cliente e usuário desativado.
-- 6) As tabelas operacionais só recebem policies novas após mapear todos os fluxos.
-- 7) O backend grava fast_audit_logs com identidade verificada; sem INSERT direto.


-- 8) O inventário somente leitura confirmou os tipos/PK de funcionarios,
--    motoristas e clientes; as FKs acima preservam vínculos sem apagar o perfil.
--    A tabela RH (public.rh) é distinta da tabela de identidade funcionarios.
-- 9) A tabela usuarios_permissoes existe com funcionario_id uuid, modulo text,
--    permissao text e ativo boolean; no snapshot consultado tinha 0 linhas.
--    Não importar/interpretar valores de permissao até mapear os valores aceitos
--    pelo código legado e a relação funcionário -> usuário Auth.
-- 10) Não conceder escrita a qualquer papel legado nesta matriz inicial.
