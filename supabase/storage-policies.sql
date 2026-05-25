-- Bucket "covers" (public) у Supabase Dashboard → Storage → New bucket → Public bucket
-- Виконайте в SQL Editor після створення bucket.
--
-- ВАЖЛИВО для сервера (Express):
-- У .env має бути Secret key (sb_secret_...) або legacy service_role (JWT eyJ...),
-- НЕ publishable ключ (sb_publishable_ / anon) — інакше з’явиться помилка RLS.

-- Публічне читання файлів у bucket covers
drop policy if exists "Public read covers" on storage.objects;
create policy "Public read covers"
on storage.objects for select
to public
using (bucket_id = 'covers');

-- Повний доступ для service role / secret key (серверні завантаження)
drop policy if exists "Service role manages covers bucket" on storage.objects;
create policy "Service role manages covers bucket"
on storage.objects for all
to service_role
using (bucket_id = 'covers')
with check (bucket_id = 'covers');

-- Обкладинки книг (якщо колись завантажуватимете з клієнта під Supabase Auth)
drop policy if exists "Authenticated upload book covers" on storage.objects;
create policy "Authenticated upload book covers"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'covers'
  and (storage.foldername(name))[1] = 'book-covers'
);

-- Аватари: insert + update (upsert) у папці avatars/{user_id}/
drop policy if exists "Authenticated upload avatars" on storage.objects;
create policy "Authenticated upload avatars"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'covers'
  and (storage.foldername(name))[1] = 'avatars'
  and (storage.foldername(name))[2] = auth.uid()::text
);

drop policy if exists "Authenticated update avatars" on storage.objects;
create policy "Authenticated update avatars"
on storage.objects for update
to authenticated
using (
  bucket_id = 'covers'
  and (storage.foldername(name))[1] = 'avatars'
  and (storage.foldername(name))[2] = auth.uid()::text
)
with check (
  bucket_id = 'covers'
  and (storage.foldername(name))[1] = 'avatars'
  and (storage.foldername(name))[2] = auth.uid()::text
);

drop policy if exists "Authenticated delete avatars" on storage.objects;
create policy "Authenticated delete avatars"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'covers'
  and (storage.foldername(name))[1] = 'avatars'
  and (storage.foldername(name))[2] = auth.uid()::text
);
