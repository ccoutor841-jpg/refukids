-- Refukids: perfis e autorização no Supabase.
-- Senhas continuam sob responsabilidade do Supabase Auth; esta tabela NÃO armazena senhas.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  full_name text not null default '',
  contact_phone text,
  -- HMAC-SHA256 do CPF calculado exclusivamente no servidor; nunca armazenar CPF puro aqui.
  cpf_lookup_hash text unique,
  role text not null default 'collaborator'
    check (role in ('collaborator', 'admin')),
  status text not null default 'pending'
    check (status in ('pending', 'active', 'blocked')),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references public.profiles(id)
);

create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and status = 'active'
  );
$$;

revoke all on function public.is_active_admin() from public;
grant execute on function public.is_active_admin() to authenticated;

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin"
on public.profiles
for select
to authenticated
using (id = auth.uid() or public.is_active_admin());

drop policy if exists "profiles_admin_manage" on public.profiles;
create policy "profiles_admin_manage"
on public.profiles
for all
to authenticated
using (public.is_active_admin())
with check (public.is_active_admin());

-- Novas contas nunca escolhem a própria função: entram como colaborador pendente.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  chosen_username text;
  chosen_name text;
begin
  chosen_username := nullif(trim(coalesce(new.raw_user_meta_data->>'username', '')), '');
  chosen_name := nullif(trim(coalesce(new.raw_user_meta_data->>'full_name', '')), '');

  if chosen_username is null then
    chosen_username := 'user_' || left(new.id::text, 8);
  end if;

  insert into public.profiles (id, username, full_name, role, status)
  values (
    new.id,
    chosen_username,
    coalesce(chosen_name, ''),
    'collaborator',
    'pending'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_refukids on auth.users;
create trigger on_auth_user_created_refukids
after insert on auth.users
for each row execute procedure public.handle_new_auth_user();
