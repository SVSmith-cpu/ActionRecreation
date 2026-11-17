/*
# Create service-images storage bucket

1. Storage
- New public bucket `service-images` to hold service photos served directly from Supabase Storage.
- Images are uploaded by the counterparty cabinet and read by all app roles.

2. Security
- Bucket is public (read without auth) so users can view service photos without signing in.
- INSERT / UPDATE / DELETE are allowed for anon + authenticated (prototype has no sign-in; demo data is intentionally shared).
- Existing service image_url values (Pexels URLs) will be migrated into the bucket in a follow-up step.
*/

insert into storage.buckets (id, name, public)
values ('service-images', 'service-images', true)
on conflict (id) do nothing;

-- Public read for all roles
drop policy if exists "public read service-images" on storage.objects;
create policy "public read service-images"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'service-images');

-- Allow anyone (prototype) to upload / update / delete objects in the bucket
drop policy if exists "public write service-images" on storage.objects;
create policy "public write service-images"
on storage.objects for insert
to anon, authenticated
with check (bucket_id = 'service-images');

drop policy if exists "public update service-images" on storage.objects;
create policy "public update service-images"
on storage.objects for update
to anon, authenticated
using (bucket_id = 'service-images')
with check (bucket_id = 'service-images');

drop policy if exists "public delete service-images" on storage.objects;
create policy "public delete service-images"
on storage.objects for delete
to anon, authenticated
using (bucket_id = 'service-images');
