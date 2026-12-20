begin;
create domain blood_type as text check(value in ('A+','A-','B+','B-','AB+','AB-','O+','O-'));
create table profiles(id uuid primary key references auth.users on delete cascade, full_name varchar(120), role text default 'patient' check(role in ('patient','donor')),phone varchar(16),city text,created_at timestamptz default now(), updated_at timestamptz default now());
create table donors(id uuid primary key default gen_random_uuid(),user_id uuid unique not null references auth.users on delete cascade,blood_group blood_type not null,age int not null check(age between 18 and 120),latitude float8 not null check(latitude between -90 and 90), longitude float8 not null check(longitude between -180 and 180),city text not null,is_available boolean default false,last_donation_date date,notification_preference text,consent_given boolean default false,created_at timestamptz default now(), updated_at timestamptz default now());
create table blood_requests(id uuid primary key default gen_random_uuid(),requester_id uuid not null references auth.users on delete cascade,patient_name varchar(120) not null,patient_age int check(patient_age between 0 and 125),blood_group blood_type not null,units_required int not null check(units_required between 1 and 100),hospital_name varchar(120) not null,hospital_address varchar(120) not null,latitude float8 not null check(latitude between -90 and 90), longitude float8 not null check(longitude between -180 and 180),urgency text check(urgency in ('Critical','Urgent','Scheduled')),required_at timestamptz not null,status text default 'open' check(status in ('open','fulfilled','cancelled')),additional_notes varchar(500),requester_name varchar(120),contact varchar(16),matches int default 0,created_at timestamptz default now(), updated_at timestamptz default now());
create table donor_responses(id uuid primary key default gen_random_uuid(),request_id uuid not null references blood_requests on delete cascade,donor_id uuid not null references donors on delete cascade,response_status text not null check(response_status in ('accepted','declined')),screening_status text check(screening_status in ('submitted','skipped')),contact_sharing_consent boolean default false,responded_at timestamptz default now(),unique(request_id,donor_id));
create table donations(id uuid primary key default gen_random_uuid(),request_id uuid not null references blood_requests on delete cascade,donor_id uuid not null references donors on delete cascade,donation_date date default current_date,verification_status text default 'Requester reported',created_at timestamptz default now(),unique(request_id,donor_id));
create table notifications(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users on delete cascade,request_id uuid not null references blood_requests on delete cascade,title text,message text,is_read boolean default false,created_at timestamptz default now());
create index inbox on notifications(user_id,request_id);
create index owned on blood_requests(requester_id,created_at);
create index responses on donor_responses(donor_id);
create index history on donations(donor_id);
create index active on donors(blood_group) where is_available and consent_given;
create function touch() returns trigger language plpgsql as $$begin new.updated_at=now();return new;end$$;
alter table profiles enable row level security;
revoke all on profiles from anon,authenticated;
grant select on profiles to authenticated;
create trigger updated before update on profiles for each row execute function touch();
alter table donors enable row level security;
revoke all on donors from anon,authenticated;
grant select on donors to authenticated;
create trigger updated before update on donors for each row execute function touch();
alter table blood_requests enable row level security;
revoke all on blood_requests from anon,authenticated;
grant select on blood_requests to authenticated;
create trigger updated before update on blood_requests for each row execute function touch();
alter table donor_responses enable row level security;
revoke all on donor_responses from anon,authenticated;
grant select on donor_responses to authenticated;

alter table donations enable row level security;
revoke all on donations from anon,authenticated;
grant select on donations to authenticated;

alter table notifications enable row level security;
revoke all on notifications from anon,authenticated;
grant select on notifications to authenticated;

grant insert,update on profiles to authenticated;
grant insert(user_id,blood_group,age,latitude,longitude,city,is_available,last_donation_date,notification_preference,consent_given),
update(user_id,blood_group,age,latitude,longitude,city,is_available,last_donation_date,notification_preference,consent_given) on donors to authenticated;
grant insert(requester_id,patient_name,patient_age,blood_group,units_required,hospital_name,hospital_address,latitude,longitude,urgency,required_at,additional_notes,requester_name,contact) on blood_requests to authenticated;
grant insert(request_id,donor_id,response_status,screening_status,contact_sharing_consent) on donor_responses to authenticated;
grant update(is_read) on notifications to authenticated;
create policy own on profiles for all using(id=auth.uid()) with check(id=auth.uid());
create policy own on donors for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy own on blood_requests for all using(requester_id=auth.uid()) with check(requester_id=auth.uid() and required_at>now());
create policy own on notifications for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy answer on donor_responses for insert with check(donor_id in(select id from donors where user_id=auth.uid() and is_available and consent_given));
create policy participants on donations for select using(request_id in(select id from blood_requests where requester_id=auth.uid()) or donor_id in(select id from donors where user_id=auth.uid()));
create policy participants on donor_responses for select using(request_id in(select id from blood_requests where requester_id=auth.uid()) or donor_id in(select id from donors where user_id=auth.uid()));
create function distance_km(a float8,b float8,c float8,d float8) returns float8 language sql immutable as $$
select 12742*asin(sqrt(least(1,sin(radians(a-c)/2)^2+cos(radians(a))*cos(radians(c))*sin(radians(b-d)/2)^2)))$$;
create function nearby(lat float8,lng float8) returns table(blood_group blood_type,is_available boolean,distance float8) language sql security definer set search_path=public,pg_temp as $$
select blood_group,is_available,ceil(distance_km(latitude,longitude,lat,lng)) from donors where consent_given and user_id is distinct from auth.uid() and distance_km(latitude,longitude,lat,lng)<=50 order by 3 limit 200$$;
create function dispatch() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare n int;
begin
perform pg_advisory_xact_lock(hashtext(new.requester_id::text));
if (select count(*) from blood_requests where requester_id=new.requester_id and created_at>now()-interval '10 minutes')>5 then raise exception 'Request limit exceeded';end if;
insert into notifications(user_id,request_id,title)
select user_id,new.id,'New '||new.blood_group||' request at '||new.hospital_name from donors
where consent_given and is_available and user_id<>new.requester_id and distance_km(latitude,longitude,new.latitude,new.longitude)<=50
and (right(new.blood_group,1)='+' or right(blood_group,1)='-')
and (left(new.blood_group,2)='AB' or left(blood_group,1)='O' or rtrim(blood_group,'+-')=rtrim(new.blood_group,'+-'));
get diagnostics n=row_count;
update blood_requests set matches=n where id=new.id;
return new;end$$;
create trigger send after insert on blood_requests for each row execute function dispatch();
create function answer_request() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare owner_id uuid;
begin
select requester_id into owner_id from blood_requests where id=new.request_id and status='open' for update;
if owner_id is null or not exists(select 1 from notifications where user_id=auth.uid() and request_id=new.request_id) then raise exception 'Request unavailable';end if;
if new.response_status='accepted' then
insert into notifications(user_id,request_id,title) values(owner_id,new.request_id,'Donor accepted');end if;
update blood_requests set updated_at=now() where id=new.request_id;
return new;end$$;
create trigger answered after insert on donor_responses for each row execute function answer_request();
create function feed() returns table(id uuid,blood_group blood_type,units_required int,hospital_name text,hospital_address text,latitude float8,longitude float8,urgency text,created_at timestamptz,required_at timestamptz,status text) language sql security definer set search_path=public,pg_temp as $$
select r.id,r.blood_group,r.units_required,r.hospital_name::text,r.hospital_address::text,r.latitude,r.longitude,r.urgency,r.created_at,r.required_at,r.status from blood_requests r where r.requester_id<>auth.uid() and exists(select 1 from notifications n where n.user_id=auth.uid() and n.request_id=r.id)$$;
create function contacts() returns table(id uuid,full_name text,phone text) language sql security definer set search_path=public,pg_temp as $$
select distinct d.id,p.full_name::text,p.phone::text from donor_responses a join blood_requests r on r.id=a.request_id join donors d on d.id=a.donor_id join profiles p on p.id=d.user_id where r.requester_id=auth.uid() and r.status='open' and a.response_status='accepted' and a.contact_sharing_consent$$;
create function finish(rid uuid,outcome text,confirmed uuid[]) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
update blood_requests set status=outcome where id=rid and requester_id=auth.uid() and status='open' and outcome in ('fulfilled','cancelled');
if not found then raise exception 'Cannot close request';end if;
insert into notifications(user_id,request_id,title) select d.user_id,rid,'Request '||outcome from donor_responses a join donors d on a.donor_id=d.id where a.request_id=rid and a.response_status='accepted';
if outcome='fulfilled' then
insert into donations(request_id,donor_id) select rid,donor_id from donor_responses where request_id=rid and response_status='accepted' and donor_id=any(confirmed);
end if;end$$;
revoke execute on function feed(),contacts(),finish(uuid,text,uuid[]) from public,anon;
grant execute on function feed(),contacts(),finish(uuid,text,uuid[]) to authenticated;
grant execute on function nearby(float8,float8) to anon,authenticated;
alter publication supabase_realtime add table blood_requests,donor_responses,notifications,donations;
commit;
