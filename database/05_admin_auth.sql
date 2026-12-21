-- ADMIN SLOTS: exactly 3 rows, created EMPTY. You fill them in manually.
create table public.admin_credentials (
  slot       smallint primary key check (slot between 1 and 3),
  admin_id   text unique check (admin_id is null or char_length(admin_id) between 3 and 64),
  email      text unique,
  user_id    uuid unique references public.profiles(id) on delete set null,  -- filled automatically
  is_active  boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.admin_credentials (slot) values (1), (2), (3);

-- Which login sessions passed Admin ID verification
create table public.admin_sessions (
  session_id  uuid primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  slot        smallint not null references public.admin_credentials(slot) on delete cascade,
  verified_at timestamptz not null default now()
);

-- The browser gets NO access to either table
alter table public.admin_credentials enable row level security;
alter table public.admin_sessions    enable row level security;
revoke all on public.admin_credentials from anon, authenticated;
revoke all on public.admin_sessions    from anon, authenticated;
-- no policies on purpose: only SECURITY DEFINER functions and the dashboard can touch them

-- BEFORE save: normalise values and link the Auth account by email
create or replace function public.admin_credentials_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.admin_id   := nullif(upper(trim(coalesce(new.admin_id, ''))), '');
  new.email      := nullif(lower(trim(coalesce(new.email, ''))), '');
  new.updated_at := now();

  if new.email is null then
    new.user_id := null;
  elsif tg_op = 'INSERT' or new.email is distinct from old.email or new.user_id is not null then
    select id into new.user_id from public.profiles where lower(email) = new.email;
    if new.user_id is null then
      raise exception 'No Auth account exists for email %. Create the user in Authentication > Users first.', new.email;
    end if;
  end if;
  return new;
end $$;

-- AFTER save: keep profiles.role in sync (admin only when ID is set and the slot is active)
create or replace function public.admin_credentials_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.user_id is not null and old.user_id is distinct from new.user_id then
    update public.profiles set role = 'customer'
     where id = old.user_id
       and not exists (select 1 from public.admin_credentials where user_id = old.user_id);
  end if;
  if new.user_id is not null then
    update public.profiles
       set role = case when new.admin_id is not null and new.is_active
                       then 'admin'::public.user_role else 'customer'::public.user_role end
     where id = new.user_id;
  end if;
  return new;
end $$;

create or replace function public.admin_credentials_no_delete()
returns trigger language plpgsql as $$
begin
  raise exception 'Do not delete admin slots. Clear the admin_id and email cells instead.';
end $$;

create trigger trg_admin_cred_before  before insert or update on public.admin_credentials
  for each row execute function public.admin_credentials_before();
create trigger trg_admin_cred_after   after  insert or update on public.admin_credentials
  for each row execute function public.admin_credentials_after();
create trigger trg_admin_cred_nodel   before delete on public.admin_credentials
  for each row execute function public.admin_credentials_no_delete();

-- is_admin(): true ONLY for a verified admin session (used by every admin RLS policy)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
      from public.admin_sessions s
      join public.admin_credentials c on c.slot = s.slot and c.user_id = s.user_id
      join public.profiles p          on p.id = s.user_id
     where s.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
       and s.user_id    = auth.uid()
       and c.is_active
       and c.admin_id is not null
       and p.role = 'admin'
       and exists (select 1 from auth.sessions a where a.id = s.session_id and a.user_id = s.user_id)
  );
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- verify_admin_login(): called right after email/password sign-in
create or replace function public.verify_admin_login(p_admin_id text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_sid   uuid;
  v_slot  smallint;
  v_admin text := upper(trim(coalesce(p_admin_id, '')));
begin
  if v_uid is null or v_admin = '' then return false; end if;
  begin
    v_sid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  exception when others then
    return false;
  end;
  if v_sid is null then return false; end if;

  select c.slot into v_slot
    from public.admin_credentials c
    join public.profiles p on p.id = c.user_id
   where c.admin_id = v_admin and c.user_id = v_uid
     and c.is_active and p.role = 'admin';
  if v_slot is null then return false; end if;

  insert into public.admin_sessions (session_id, user_id, slot)
  values (v_sid, v_uid, v_slot)
  on conflict (session_id) do update set slot = excluded.slot, verified_at = now();

  delete from public.admin_sessions s
   where not exists (select 1 from auth.sessions a where a.id = s.session_id);
  return true;
end $$;
revoke execute on function public.verify_admin_login(text) from public, anon;
grant  execute on function public.verify_admin_login(text) to authenticated;