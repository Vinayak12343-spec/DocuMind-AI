-- Add per-user ownership to the existing documents table; keep existing rows intact.
alter table public.documents
    add column if not exists owner_id uuid references auth.users (id) on delete cascade;

create index if not exists documents_owner_id_created_at_idx
    on public.documents (owner_id, created_at desc);

alter table public.documents enable row level security;

drop policy if exists documind_users_select_own_documents on public.documents;
create policy documind_users_select_own_documents
    on public.documents for select to authenticated
    using ((select auth.uid()) = owner_id);

drop policy if exists documind_users_insert_own_documents on public.documents;
create policy documind_users_insert_own_documents
    on public.documents for insert to authenticated
    with check ((select auth.uid()) = owner_id);

drop policy if exists documind_users_update_own_documents on public.documents;
create policy documind_users_update_own_documents
    on public.documents for update to authenticated
    using ((select auth.uid()) = owner_id)
    with check ((select auth.uid()) = owner_id);

drop policy if exists documind_users_delete_own_documents on public.documents;
create policy documind_users_delete_own_documents
    on public.documents for delete to authenticated
    using ((select auth.uid()) = owner_id);

-- Storage remains private. Objects must use the path {user_id}/{document_id}.pdf.
drop policy if exists documind_users_read_own_pdfs on storage.objects;
create policy documind_users_read_own_pdfs
    on storage.objects for select to authenticated
    using (
        bucket_id = 'documents-private'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );

drop policy if exists documind_users_upload_own_pdfs on storage.objects;
create policy documind_users_upload_own_pdfs
    on storage.objects for insert to authenticated
    with check (
        bucket_id = 'documents-private'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );

drop policy if exists documind_users_update_own_pdfs on storage.objects;
create policy documind_users_update_own_pdfs
    on storage.objects for update to authenticated
    using (
        bucket_id = 'documents-private'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    )
    with check (
        bucket_id = 'documents-private'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );

drop policy if exists documind_users_delete_own_pdfs on storage.objects;
create policy documind_users_delete_own_pdfs
    on storage.objects for delete to authenticated
    using (
        bucket_id = 'documents-private'
        and (storage.foldername(name))[1] = (select auth.uid())::text
    );
