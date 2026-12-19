begin;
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
commit;
select 'READY_OK' as result;
