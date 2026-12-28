-- Run once in the new Supabase project. No existing application tables are changed.
begin;
create table public.inventory_sections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 60),
  color text not null check (color in ('purple','blue','green','orange','pink','teal','gold','gray')),
  icon text not null check (icon in ('audio','camera','guitar','laptop','box','cable','tool','home','shirt','book','star','folder')),
  created_at timestamptz not null default now(),
  revision integer not null default 1,
  unique (owner_id,id)
);
create unique index inventory_section_names on public.inventory_sections(owner_id,lower(btrim(name)));

create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  section_id uuid,
  name text not null check (length(btrim(name)) between 1 and 120),
  quantity int not null default 1 check (quantity between 0 and 999999),
  location text not null default '' check (length(location) <= 120),
  notes text not null default '' check (length(notes) <= 3000),
  favorite boolean not null default false,
  photos text[] not null default '{}',
  created_at timestamptz not null default now(),
  revision integer not null default 1,
  foreign key (owner_id,section_id) references public.inventory_sections(owner_id,id) on delete no action,
  constraint inventory_valid_photos check (
    cardinality(photos) <= 8 and coalesce(array_ndims(photos),1)=1
    and array_position(photos,null) is null
    and (cardinality(photos)=0 or array_to_string(photos,',') ~
      '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.]jpg(,[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.]jpg)*$')
  )
);
create index inventory_items_by_section on public.inventory_items(owner_id,section_id);
create index inventory_items_by_date on public.inventory_items(owner_id,created_at desc,id);

create function public.inventory_bump_revision() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke execute on function public.inventory_bump_revision() from public, anon, authenticated;
create trigger inventory_item_revision before update on public.inventory_items
for each row execute function public.inventory_bump_revision();
create trigger inventory_section_revision before update on public.inventory_sections
for each row execute function public.inventory_bump_revision();

alter table public.inventory_sections enable row level security;
alter table public.inventory_items enable row level security;
revoke all on public.inventory_sections, public.inventory_items from public, anon, authenticated;
grant select, delete on public.inventory_sections, public.inventory_items to authenticated;
grant insert (id,name,color,icon), update (name,color,icon)
on public.inventory_sections to authenticated;
grant insert (id,section_id,name,quantity,location,notes,favorite,photos),
update (section_id,name,quantity,location,notes,favorite,photos)
on public.inventory_items to authenticated;

create policy "inventory own sections" on public.inventory_sections for all to authenticated
using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "inventory own items" on public.inventory_items for all to authenticated
using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('inventory-photos','inventory-photos',false,5242880,array['image/jpeg']);
-- Only immutable photos in the current user's folder. No public URLs.
create policy "inventory read own photos" on storage.objects for select to authenticated
using (bucket_id = 'inventory-photos' and split_part(name,'/',1)=(select auth.uid())::text);
create policy "inventory add own photos" on storage.objects for insert to authenticated
with check (bucket_id = 'inventory-photos' and split_part(name,'/',1)=(select auth.uid())::text
  and name ~ '^[a-f0-9-]{36}/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.]jpg$');
create policy "inventory delete own photos" on storage.objects for delete to authenticated
using (bucket_id = 'inventory-photos' and split_part(name,'/',1)=(select auth.uid())::text
  and not exists (select 1 from public.inventory_items
    where owner_id = (select auth.uid()) and split_part(storage.objects.name,'/',2) = any(photos)));
commit;
