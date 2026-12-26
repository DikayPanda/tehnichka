create extension if not exists pgcrypto;

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  make text not null check (length(trim(make)) > 0),
  model text not null check (length(trim(model)) > 0),
  generation text,
  model_year smallint check (model_year is null or model_year between 1950 and 2100),
  vin text,
  current_mileage integer check (current_mileage is null or current_mileage >= 0),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vehicles_id_owner_unique unique (id, owner_id)
);

create index if not exists vehicles_owner_created_idx on public.vehicles (owner_id, created_at desc);

create table if not exists public.service_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  kind text not null check (kind in ('maintenance', 'repair', 'tires', 'inspection', 'other')),
  title text not null check (length(trim(title)) > 0),
  service_date date not null,
  mileage integer check (mileage is null or mileage >= 0),
  description text not null check (length(trim(description)) > 0),
  workshop text,
  total_cost numeric(12, 2) check (total_cost is null or total_cost >= 0),
  notes text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint service_records_id_owner_unique unique (id, owner_id),
  constraint service_record_vehicle_owner_match foreign key (vehicle_id, owner_id)
    references public.vehicles (id, owner_id) deferrable initially immediate
);

create index if not exists service_records_vehicle_date_idx on public.service_records (vehicle_id, service_date desc) where deleted_at is null;
create index if not exists service_records_owner_idx on public.service_records (owner_id, updated_at desc);

create table if not exists public.service_parts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  service_record_id uuid not null references public.service_records (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  manufacturer text,
  part_number text,
  quantity numeric(10, 2) check (quantity is null or quantity > 0),
  unit_cost numeric(12, 2) check (unit_cost is null or unit_cost >= 0),
  created_at timestamptz not null default now(),
  constraint service_part_record_owner_match foreign key (service_record_id, owner_id)
    references public.service_records (id, owner_id) deferrable initially immediate
);

create index if not exists service_parts_record_idx on public.service_parts (service_record_id, created_at);

create table if not exists public.service_attachments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  service_record_id uuid not null references public.service_records (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  created_at timestamptz not null default now(),
  constraint service_attachment_record_owner_match foreign key (service_record_id, owner_id)
    references public.service_records (id, owner_id) deferrable initially immediate
);

create index if not exists service_attachments_record_idx on public.service_attachments (service_record_id, created_at);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  service_record_id uuid not null references public.service_records (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  before_data jsonb,
  after_data jsonb,
  occurred_at timestamptz not null default now(),
  constraint audit_record_owner_match foreign key (service_record_id, owner_id)
    references public.service_records (id, owner_id) deferrable initially immediate
);

create index if not exists audit_events_record_date_idx on public.audit_events (service_record_id, occurred_at desc);

alter table public.vehicles enable row level security;
alter table public.service_records enable row level security;
alter table public.service_parts enable row level security;
alter table public.service_attachments enable row level security;
alter table public.audit_events enable row level security;

drop policy if exists "Owners can read their vehicles" on public.vehicles;
create policy "Owners can read their vehicles" on public.vehicles
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "Owners can add their vehicles" on public.vehicles;
create policy "Owners can add their vehicles" on public.vehicles
  for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists "Owners can edit their vehicles" on public.vehicles;
create policy "Owners can edit their vehicles" on public.vehicles
  for update to authenticated using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
drop policy if exists "Owners can delete their vehicles" on public.vehicles;
create policy "Owners can delete their vehicles" on public.vehicles
  for delete to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "Owners can read their service records" on public.service_records;
create policy "Owners can read their service records" on public.service_records
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "Owners can add their service records" on public.service_records;
create policy "Owners can add their service records" on public.service_records
  for insert to authenticated with check (
    owner_id = (select auth.uid()) and exists (
      select 1 from public.vehicles v where v.id = vehicle_id and v.owner_id = (select auth.uid())
    )
  );
drop policy if exists "Owners can edit their service records" on public.service_records;
create policy "Owners can edit their service records" on public.service_records
  for update to authenticated using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid()) and exists (
      select 1 from public.vehicles v where v.id = vehicle_id and v.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Owners can read their service parts" on public.service_parts;
create policy "Owners can read their service parts" on public.service_parts
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "Owners can add their service parts" on public.service_parts;
create policy "Owners can add their service parts" on public.service_parts
  for insert to authenticated with check (
    owner_id = (select auth.uid()) and exists (
      select 1 from public.service_records r where r.id = service_record_id and r.owner_id = (select auth.uid()) and r.deleted_at is null
    )
  );
drop policy if exists "Owners can edit their service parts" on public.service_parts;
create policy "Owners can edit their service parts" on public.service_parts
  for update to authenticated using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid()) and exists (
      select 1 from public.service_records r where r.id = service_record_id and r.owner_id = (select auth.uid()) and r.deleted_at is null
    )
  );
drop policy if exists "Owners can delete their service parts" on public.service_parts;
create policy "Owners can delete their service parts" on public.service_parts
  for delete to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "Owners can read their attachments" on public.service_attachments;
create policy "Owners can read their attachments" on public.service_attachments
  for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists "Owners can add their attachments" on public.service_attachments;
create policy "Owners can add their attachments" on public.service_attachments
  for insert to authenticated with check (
    owner_id = (select auth.uid()) and exists (
      select 1 from public.service_records r where r.id = service_record_id and r.owner_id = (select auth.uid()) and r.deleted_at is null
    )
  );
drop policy if exists "Owners can delete their attachments" on public.service_attachments;
create policy "Owners can delete their attachments" on public.service_attachments
  for delete to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "Owners can read their audit history" on public.audit_events;
create policy "Owners can read their audit history" on public.audit_events
  for select to authenticated using (owner_id = (select auth.uid()));

create or replace function public.log_service_record_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text;
begin
  if tg_op = 'INSERT' then
    action_name := 'created';
    insert into public.audit_events (owner_id, service_record_id, actor_id, action, after_data)
    values (new.owner_id, new.id, (select auth.uid()), action_name, to_jsonb(new));
    return new;
  end if;

  if new is distinct from old then
    action_name := case
      when old.deleted_at is null and new.deleted_at is not null then 'deleted'
      else 'updated'
    end;
    insert into public.audit_events (owner_id, service_record_id, actor_id, action, before_data, after_data)
    values (new.owner_id, new.id, (select auth.uid()), action_name, to_jsonb(old), to_jsonb(new));
  end if;
  return new;
end;
$$;

drop trigger if exists service_records_audit on public.service_records;
create trigger service_records_audit
  after insert or update on public.service_records
  for each row execute function public.log_service_record_change();

create or replace function public.log_service_part_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  source_row public.service_parts%rowtype;
  action_name text;
begin
  if tg_op = 'DELETE' then
    source_row := old;
    action_name := 'part_removed';
  elsif tg_op = 'INSERT' then
    source_row := new;
    action_name := 'part_added';
  else
    source_row := new;
    action_name := 'part_updated';
  end if;

  insert into public.audit_events (owner_id, service_record_id, actor_id, action, before_data, after_data)
  values (
    source_row.owner_id,
    source_row.service_record_id,
    (select auth.uid()),
    action_name,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists service_parts_audit on public.service_parts;
create trigger service_parts_audit
  after insert or update or delete on public.service_parts
  for each row execute function public.log_service_part_change();

create or replace function public.log_service_attachment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  source_row public.service_attachments%rowtype;
  action_name text;
begin
  if tg_op = 'DELETE' then
    source_row := old;
    action_name := 'document_removed';
  else
    source_row := new;
    action_name := 'document_added';
  end if;

  insert into public.audit_events (owner_id, service_record_id, actor_id, action, before_data, after_data)
  values (
    source_row.owner_id,
    source_row.service_record_id,
    (select auth.uid()),
    action_name,
    case when tg_op = 'DELETE' then to_jsonb(old) else null end,
    case when tg_op = 'INSERT' then to_jsonb(new) else null end
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists service_attachments_audit on public.service_attachments;
create trigger service_attachments_audit
  after insert or delete on public.service_attachments
  for each row execute function public.log_service_attachment_change();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('service-documents', 'service-documents', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 10485760, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can manage files in their own folder" on storage.objects;
create policy "Users can manage files in their own folder" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'service-documents' and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'service-documents' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
