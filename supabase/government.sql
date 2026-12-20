begin;
create table public.blood_banks(
 id text primary key check(id ~ '^[0-9]+$'),
 name text not null, address text not null, state text not null, district text not null, city text not null,
 phone text, email text, latitude double precision check(latitude between -90 and 90), longitude double precision check(longitude between -180 and 180),
 source_url text not null check(source_url='https://eraktkosh.mohfw.gov.in/eraktkoshPortal/#/publicPages/bloodBankDirectory'),
 retrieved_at timestamptz not null
);
create index bank_location on blood_banks(state,district,city);
create table public.blood_inventory(
 bank_id text references blood_banks on delete cascade,
 blood_group text check(blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
 component text not null, units int not null check(units between 0 and 99999),
 source_updated_at timestamp without time zone not null,
 primary key(bank_id,blood_group,component)
);
create table public.data_sync_logs(
 id uuid primary key default gen_random_uuid(), district text not null,
 started_at timestamptz default now(),status text default 'running' check(status in ('running','success','failed')), record_count int
);
create index recent_sync on data_sync_logs(district,started_at);
alter table blood_banks enable row level security;
alter table blood_inventory enable row level security;
alter table data_sync_logs enable row level security;
revoke all on blood_banks,blood_inventory,data_sync_logs from public,anon,authenticated;
grant select on blood_banks,blood_inventory to anon,authenticated;
grant select,update on data_sync_logs to service_role;
create policy read_directory on blood_banks for select to anon,authenticated using(true);
create policy read_stock on blood_inventory for select to anon,authenticated using(true);
create function begin_bank_sync(area text) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare ticket uuid;
begin
if area not in ('Guntur','NTR') then raise exception 'Unsupported district';end if;
perform pg_advisory_xact_lock(hashtext('banks:'||area));
if exists(select from data_sync_logs where district=area and started_at>now()-interval '30 minutes') then return null;end if;
insert into data_sync_logs(district) values(area) returning id into ticket;
return ticket;
end$$;
create function save_bank_sync(run uuid,records jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare area text; b jsonb;
begin
select district into area from data_sync_logs where id=run and status='running' and started_at>now()-interval '30 minutes' for update;
if area is null or records is null or jsonb_array_length(records) not between 1 and 500 then raise exception 'Invalid sync';end if;
for b in select value from jsonb_array_elements(records) loop
 if b->>'district' is distinct from area or exists(select from blood_banks where id=b->>'id' and retrieved_at>(b->>'retrieved_at')::timestamptz) then raise exception 'Stale or invalid record'; end if;
 delete from blood_banks where id=b->>'id';
 insert into blood_banks select * from jsonb_populate_record(null::blood_banks,b);
 insert into blood_inventory select b->>'id',x.blood_group,x.component,x.units,x.source_updated_at from jsonb_to_recordset(b->'inventory') x(blood_group text,component text,units int,source_updated_at timestamp);
end loop;
update data_sync_logs set status='success',record_count=jsonb_array_length(records) where id=run;
end$$;
revoke all on function begin_bank_sync(text),save_bank_sync(uuid,jsonb) from public,anon,authenticated;
grant execute on function begin_bank_sync(text),save_bank_sync(uuid,jsonb) to service_role;
commit;
