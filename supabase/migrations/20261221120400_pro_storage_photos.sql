-- Purpose: private bucket for progress photos; owner-only access by path prefix {owner_id}/...
-- Tickets: ILP-02-01 (ILP-08-03 uses it). Additive and idempotent. No public URLs: signed URLs only.
-- Rollback: no destructive statements.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pro-photos', 'pro-photos', false, 10485760, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

do $$

begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'pro_photos_owner_select') then
    create policy pro_photos_owner_select on storage.objects for select to authenticated
      using (bucket_id = 'pro-photos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select pro.is_owner()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'pro_photos_owner_insert') then
    create policy pro_photos_owner_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'pro-photos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select pro.is_owner()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'pro_photos_owner_update') then
    create policy pro_photos_owner_update on storage.objects for update to authenticated
      using (bucket_id = 'pro-photos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select pro.is_owner()))
      with check (bucket_id = 'pro-photos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select pro.is_owner()));
  end if;
  -- Owner may remove a single photo file (product decision 6.x: delete per photo).
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'pro_photos_owner_delete') then
    create policy pro_photos_owner_delete on storage.objects for delete to authenticated
      using (bucket_id = 'pro-photos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select pro.is_owner()));
  end if;
end $$;
