-- Refukids: salas, crianças, permissões por sala, fotografias privadas e trilha de auditoria.
-- Aplicar somente após a migration 202612270001_profiles_and_admin_roles.sql.

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id)
);

insert into public.rooms (name)
values ('Refubabies'), ('Refukids 1'), ('Refukids 2'), ('Refuteens')
on conflict (name) do nothing;

create table if not exists public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references public.profiles(id),
  primary key (room_id, user_id)
);

create table if not exists public.children (
  id uuid primary key default gen_random_uuid(),
  child_number bigint generated always as identity unique,
  room_id uuid not null references public.rooms(id),
  name text not null,
  guardian_name text not null,
  guardian_phone text not null,
  photo_path text not null,
  delivery_photo_path text,
  status text not null default 'waiting'
    check (status in ('waiting', 'delivered')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  delivered_by uuid references public.profiles(id),
  delivered_at timestamptz
);

create table if not exists public.audit_events (
  id bigint generated always as identity primary key,
  child_id uuid not null references public.children(id) on delete restrict,
  room_id uuid not null references public.rooms(id) on delete restrict,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  action text not null
    check (action in ('child_registered', 'child_delivered', 'child_updated')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists children_room_status_created_idx
  on public.children (room_id, status, created_at desc);
create index if not exists audit_events_child_created_idx
  on public.audit_events (child_id, created_at desc);
create index if not exists audit_events_room_created_idx
  on public.audit_events (room_id, created_at desc);

create or replace function public.current_profile_is_active()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'active'
  );
$$;

create or replace function public.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

create or replace function public.has_room_access(requested_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_is_admin()
    or (
      public.current_profile_is_active()
      and exists (
        select 1 from public.room_members rm
        where rm.room_id = requested_room_id and rm.user_id = auth.uid()
      )
    );
$$;

create or replace function public.can_access_refukids_photo(object_path text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  room_part text;
begin
  room_part := split_part(object_path, '/', 1);
  if room_part !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return public.has_room_access(room_part::uuid);
exception when others then
  return false;
end;
$$;

revoke all on function public.current_profile_is_active() from public;
revoke all on function public.current_user_is_admin() from public;
revoke all on function public.has_room_access(uuid) from public;
revoke all on function public.can_access_refukids_photo(text) from public;
grant execute on function public.current_profile_is_active() to authenticated;
grant execute on function public.current_user_is_admin() to authenticated;
grant execute on function public.has_room_access(uuid) to authenticated;
grant execute on function public.can_access_refukids_photo(text) to authenticated;

alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.children enable row level security;
alter table public.audit_events enable row level security;

drop policy if exists "rooms_select_authorized" on public.rooms;
create policy "rooms_select_authorized"
on public.rooms for select to authenticated
using (is_active and public.has_room_access(id));

drop policy if exists "rooms_admin_manage" on public.rooms;
create policy "rooms_admin_manage"
on public.rooms for all to authenticated
using (public.current_user_is_admin())
with check (public.current_user_is_admin());

drop policy if exists "room_members_select_self_or_admin" on public.room_members;
create policy "room_members_select_self_or_admin"
on public.room_members for select to authenticated
using (user_id = auth.uid() or public.current_user_is_admin());

drop policy if exists "room_members_admin_manage" on public.room_members;
create policy "room_members_admin_manage"
on public.room_members for all to authenticated
using (public.current_user_is_admin())
with check (public.current_user_is_admin());

drop policy if exists "children_select_by_room" on public.children;
create policy "children_select_by_room"
on public.children for select to authenticated
using (public.current_profile_is_active() and public.has_room_access(room_id));

drop policy if exists "children_insert_by_room_member" on public.children;
create policy "children_insert_by_room_member"
on public.children for insert to authenticated
with check (
  public.current_profile_is_active()
  and created_by = auth.uid()
  and status = 'waiting'
  and delivered_by is null
  and delivered_at is null
  and public.has_room_access(room_id)
);

drop policy if exists "children_update_by_room_member" on public.children;
create policy "children_update_by_room_member"
on public.children for update to authenticated
using (public.current_profile_is_active() and public.has_room_access(room_id))
with check (public.current_profile_is_active() and public.has_room_access(room_id));

-- Não há policy de DELETE: exclusão física de cadastros não é permitida pelo cliente.
-- Solicitações de eliminação deverão seguir procedimento controlado e preservar a auditoria.

drop policy if exists "audit_events_admin_read" on public.audit_events;
create policy "audit_events_admin_read"
on public.audit_events for select to authenticated
using (public.current_user_is_admin());

-- Trava identidade do cadastro e registra automaticamente a pessoa que realizou a entrega.
create or replace function public.stamp_child_actor_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
    new.status := 'waiting';
    new.delivered_by := null;
    new.delivered_at := null;
    new.delivery_photo_path := null;
    return new;
  end if;

  new.created_by := old.created_by;
  new.created_at := old.created_at;

  if old.status = 'waiting' and new.status = 'delivered' then
    new.delivered_by := auth.uid();
    new.delivered_at := now();
  elsif old.status = 'delivered' and new.status = 'waiting' then
    if not public.current_user_is_admin() then
      raise exception 'Somente um administrador pode reabrir uma retirada registrada.';
    end if;
    new.delivered_by := null;
    new.delivered_at := null;
    new.delivery_photo_path := null;
  elsif old.status = 'delivered' then
    new.delivered_by := old.delivered_by;
    new.delivered_at := old.delivered_at;
  end if;

  return new;
end;
$$;

drop trigger if exists stamp_child_actor_fields on public.children;
create trigger stamp_child_actor_fields
before insert or update on public.children
for each row execute procedure public.stamp_child_actor_fields();

create or replace function public.record_child_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  event_action text;
begin
  if tg_op = 'INSERT' then
    event_action := 'child_registered';
    insert into public.audit_events (child_id, room_id, actor_id, action, details)
    values (new.id, new.room_id, auth.uid(), event_action,
      jsonb_build_object('status', new.status));
    return new;
  end if;

  if old.status is distinct from new.status
     and new.status = 'delivered' then
    event_action := 'child_delivered';
  else
    event_action := 'child_updated';
  end if;

  insert into public.audit_events (child_id, room_id, actor_id, action, details)
  values (new.id, new.room_id, auth.uid(), event_action,
    jsonb_build_object('status_before', old.status, 'status_after', new.status));

  return new;
end;
$$;

drop trigger if exists record_child_audit_event on public.children;
create trigger record_child_audit_event
after insert or update on public.children
for each row execute procedure public.record_child_audit_event();

-- Fotografias permanecem privadas. Os arquivos devem usar o caminho:
-- <room_uuid>/<child_uuid>/<filename>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'refukids-photos',
  'refukids-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "refukids_photo_read_by_room" on storage.objects;
create policy "refukids_photo_read_by_room"
on storage.objects for select to authenticated
using (
  bucket_id = 'refukids-photos'
  and public.current_profile_is_active()
  and public.can_access_refukids_photo(name)
);

drop policy if exists "refukids_photo_insert_by_room" on storage.objects;
create policy "refukids_photo_insert_by_room"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'refukids-photos'
  and public.current_profile_is_active()
  and public.can_access_refukids_photo(name)
);

drop policy if exists "refukids_photo_update_by_room" on storage.objects;
create policy "refukids_photo_update_by_room"
on storage.objects for update to authenticated
using (
  bucket_id = 'refukids-photos'
  and public.current_profile_is_active()
  and public.can_access_refukids_photo(name)
)
with check (
  bucket_id = 'refukids-photos'
  and public.current_profile_is_active()
  and public.can_access_refukids_photo(name)
);

drop policy if exists "refukids_photo_delete_by_room" on storage.objects;
create policy "refukids_photo_delete_by_room"
on storage.objects for delete to authenticated
using (
  bucket_id = 'refukids-photos'
  and public.current_user_is_admin()
  and public.can_access_refukids_photo(name)
);
