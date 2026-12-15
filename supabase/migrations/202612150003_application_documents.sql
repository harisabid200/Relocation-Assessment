insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'application-evidence',
  'Application evidence',
  false,
  10485760,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  document_type text not null check (document_type in (
    'identity', 'education', 'work', 'language', 'funds', 'family'
  )),
  storage_path text not null unique,
  original_file_name text not null check (length(original_file_name) between 1 and 255),
  content_type text not null check (content_type in ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  scan_status text not null default 'not_scanned'
    check (scan_status in ('not_scanned', 'clean', 'blocked')),
  uploaded_at timestamptz not null default now(),
  check (split_part(storage_path, '/', 2) = application_id::text)
);

create index documents_application_uploaded_idx
  on public.documents (application_id, uploaded_at desc);

alter table public.documents enable row level security;
revoke all on public.documents from anon, authenticated;
grant select on public.documents to authenticated;
grant insert (application_id, document_type, storage_path, original_file_name, content_type, size_bytes)
  on public.documents to authenticated;
grant delete on public.documents to authenticated;

create policy "Customers can view documents for their applications"
  on public.documents for select
  to authenticated
  using (
    exists (
      select 1 from public.applications a
      where a.id = application_id and a.customer_id = (select auth.uid())
    )
  );

create policy "Customers can add documents to editable applications"
  on public.documents for insert
  to authenticated
  with check (
    exists (
      select 1 from public.applications a
      where a.id = application_id
        and a.customer_id = (select auth.uid())
        and a.status in ('draft', 'info_requested')
    )
  );

create policy "Customers can remove documents from editable applications"
  on public.documents for delete
  to authenticated
  using (
    exists (
      select 1 from public.applications a
      where a.id = application_id
        and a.customer_id = (select auth.uid())
        and a.status in ('draft', 'info_requested')
    )
  );

create policy "Customers can read evidence for their applications"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'application-evidence'
    and split_part(name, '/', 1) = (select auth.uid())::text
    and exists (
      select 1 from public.applications a
      where a.id::text = split_part(name, '/', 2)
        and a.customer_id = (select auth.uid())
    )
  );

create policy "Customers can upload evidence to editable applications"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'application-evidence'
    and split_part(name, '/', 1) = (select auth.uid())::text
    and exists (
      select 1 from public.applications a
      where a.id::text = split_part(name, '/', 2)
        and a.customer_id = (select auth.uid())
        and a.status in ('draft', 'info_requested')
    )
  );

create policy "Customers can delete evidence from editable applications"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'application-evidence'
    and split_part(name, '/', 1) = (select auth.uid())::text
    and exists (
      select 1 from public.applications a
      where a.id::text = split_part(name, '/', 2)
        and a.customer_id = (select auth.uid())
        and a.status in ('draft', 'info_requested')
    )
  );
