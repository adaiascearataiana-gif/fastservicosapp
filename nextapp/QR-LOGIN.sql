-- Login por QR Code do painel. Rodar UMA vez no SQL Editor do projeto "fastservicos".
create table if not exists public.qr_logins (
  id           uuid primary key default gen_random_uuid(),
  segredo_hash text not null,
  status       text not null default 'pendente' check (status in ('pendente','aprovado','usado')),
  email        text,
  token_hash   text,
  criado_em    timestamptz not null default now(),
  expira_em    timestamptz not null default now() + interval '2 minutes'
);

-- Segurança: RLS ligado e SEM nenhuma política = o app do celular (chave pública)
-- não consegue ler nem escrever nesta tabela. Só o servidor do painel (chave secreta).
alter table public.qr_logins enable row level security;
revoke all on public.qr_logins from anon, authenticated;
