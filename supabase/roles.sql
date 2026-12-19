-- Run after creating the confirmed administrator in Supabase Authentication.
begin;
create schema if not exists basma_private;
revoke all on schema basma_private from public, anon, authenticated;
create table if not exists basma_private.members (
 id uuid primary key references auth.users(id) on delete cascade,
 access_role text not null check(access_role in ('admin','user'))
);
create table if not exists basma_private.tickets (
 email text primary key, ticket uuid not null, expires timestamptz not null
);
revoke all on all tables in schema basma_private from public, anon, authenticated;
do $$
declare owner_id uuid;
begin
 select id into strict owner_id from auth.users
 where lower(email)=lower('ADMIN_EMAIL_HERE') and email_confirmed_at is not null and deleted_at is null;
 insert into basma_private.members values(owner_id,'admin')
 on conflict(id) do update set access_role='admin';
end $$;

create or replace function public.basma_role() returns text
language sql stable security definer set search_path='' as $$
 select access_role from basma_private.members where id=auth.uid()
$$;

-- Only the administrator can authorize one registration for a particular email.
create or replace function public.basma_ticket(account_email text) returns uuid
language plpgsql security definer set search_path='' as $$
declare token uuid := gen_random_uuid();
begin
 if public.basma_role() is distinct from 'admin' then raise insufficient_privilege; end if;
 delete from basma_private.tickets where expires<=now();
 insert into basma_private.tickets values(lower(trim(account_email)), token, now()+interval '2 minutes')
 on conflict(email) do update set ticket=excluded.ticket, expires=excluded.expires;
 return token;
end $$;

create or replace function basma_private.admit() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from basma_private.tickets where email=lower(new.email)
 and ticket::text=new.raw_user_meta_data->>'basma_ticket' and expires>now();
 if not found then raise exception 'Administrator approval required'; end if;
 new.raw_user_meta_data := new.raw_user_meta_data - 'basma_ticket';
 return new;
end $$;
create or replace function basma_private.enroll() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into basma_private.members values(new.id,'user');
 return new;
end $$;
drop trigger if exists basma_admit on auth.users;
create trigger basma_admit before insert on auth.users for each row execute function basma_private.admit();
drop trigger if exists basma_enroll on auth.users;
create trigger basma_enroll after insert on auth.users for each row execute function basma_private.enroll();

alter table public.project_state enable row level security;
revoke all on public.project_state from public, anon, authenticated;
grant select,insert,update,delete on public.project_state to authenticated;
drop policy if exists "public shared 2026 state" on public.project_state;
drop policy if exists "authorized shared 2026 state" on public.project_state;
drop policy if exists basma_read on public.project_state;
drop policy if exists basma_admin on public.project_state;
drop policy if exists basma_write_gate on public.project_state;
drop policy if exists basma_delete_gate on public.project_state;
drop policy if exists basma_insert_gate on public.project_state;
drop policy if exists basma_read_gate on public.project_state;
create policy basma_read_gate on public.project_state as restrictive for select to authenticated
 using (sync_scope='client' and sync_id='shared_ramazan_2026' and
 (public.basma_role()='admin' or (public.basma_role()='user' and
 (state_key in ('ds_management_2026_permanent','ds_management_2026_permanent_finalized') or state_key ~ '^design2026_[0-9a-f]{64}$'))));
create policy basma_read on public.project_state for select to authenticated using(true);
create policy basma_write_gate on public.project_state as restrictive for update to authenticated
 using(public.basma_role()='admin') with check(public.basma_role()='admin');
create policy basma_insert_gate on public.project_state as restrictive for insert to authenticated
 with check(public.basma_role()='admin');
create policy basma_delete_gate on public.project_state as restrictive for delete to authenticated
 using(public.basma_role()='admin');
create policy basma_admin on public.project_state for all to authenticated
 using(public.basma_role()='admin' and sync_scope='client' and sync_id='shared_ramazan_2026')
 with check(public.basma_role()='admin' and sync_scope='client' and sync_id='shared_ramazan_2026');

-- Dispatchers never submit a replacement table. Indices 3, 14 and 15 are the only writable cells.
create or replace function public.basma_dispatch(expected timestamptz, changes jsonb)
returns table(updated_at timestamptz) language plpgsql security definer set search_path='' as $$
declare snapshot jsonb; item jsonb; m int; n int; line jsonb; record_id uuid;
begin
 if public.basma_role() is distinct from 'user' then raise insufficient_privilege; end if;
 if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes) not between 1 and 200 then raise exception 'Invalid batch'; end if;
 select s.id,s.state_value into record_id,snapshot from public.project_state s
 where s.sync_scope='client' and s.sync_id='shared_ramazan_2026'
 and s.state_key='ds_management_2026_permanent' and s.updated_at=expected for update;
 if not found then return; end if;
 for item in select value from jsonb_array_elements(changes) loop
   m := (item->>'month')::int; n := (item->>'index')::int;
   line := snapshot->(m::text)->n;
   if m is null or m not between 1 and 12 or n is null or n<0
      or jsonb_typeof(line) is distinct from 'array' or jsonb_array_length(line)<>16
      or (item ? 'ready' and jsonb_typeof(item->'ready') is distinct from 'boolean')
      or jsonb_typeof(item->'sent') is distinct from 'boolean'
      or jsonb_typeof(item->'driver') is distinct from 'string'
      or length(item->>'driver')>160
      or item - array['month','index','ready','sent','driver'] <> '{}'::jsonb then raise exception 'Invalid dispatch'; end if;
   if item ? 'ready' then
     snapshot := jsonb_set(snapshot,array[m::text,n::text,'3'],item->'ready',false);
   end if;
   snapshot := jsonb_set(snapshot,array[m::text,n::text,'14'],item->'sent',false);
   snapshot := jsonb_set(snapshot,array[m::text,n::text,'15'],item->'driver',false);
 end loop;
 return query update public.project_state s set state_value=snapshot,updated_at=clock_timestamp()
 where s.id=record_id returning s.updated_at;
end $$;
revoke all on function public.basma_role(), public.basma_ticket(text), public.basma_dispatch(timestamptz,jsonb) from public,anon;
grant execute on function public.basma_role(), public.basma_ticket(text), public.basma_dispatch(timestamptz,jsonb) to authenticated;
commit;
