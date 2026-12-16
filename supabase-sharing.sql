-- Shared wazos: run this ONCE in Supabase (SQL Editor -> New query -> paste -> Run), after supabase-setup.sql.
-- BEFORE running it, turn on anonymous members: Authentication -> Sign In / Providers -> "Allow anonymous sign-ins".
-- Members are anonymous (no email, no name). Only photos from wazos their owner set to Public ever get here.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shared', 'shared', true, 600000, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 600000, allowed_mime_types = array['image/jpeg'];

create table if not exists shared_images (
  id          bigint generated always as identity primary key,
  owner       uuid not null default auth.uid(),
  path        text not null unique,
  labels      text[] not null check (cardinality(labels) between 1 and 12),
  created_at  timestamptz not null default now()
);
alter table shared_images enable row level security;

-- A member can add, see and delete only their own rows.
drop policy if exists "member adds own" on shared_images;
create policy "member adds own" on shared_images for insert to authenticated
  with check (owner = auth.uid() and path like auth.uid()::text || '/%');
drop policy if exists "member reads own" on shared_images;
create policy "member reads own" on shared_images for select to authenticated using (owner = auth.uid());
drop policy if exists "member deletes own" on shared_images;
create policy "member deletes own" on shared_images for delete to authenticated using (owner = auth.uid());

-- Files: a member can put a photo only in their own folder, and delete only their own. Anyone can view (the bucket is public).
drop policy if exists "member uploads own folder" on storage.objects;
create policy "member uploads own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'shared' and (storage.foldername(name))[1] = auth.uid()::text);
-- Deleting a file also needs permission to see it, so members can see (list) only their own folder.
drop policy if exists "member sees own files" on storage.objects;
create policy "member sees own files" on storage.objects for select to authenticated
  using (bucket_id = 'shared' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "member deletes own files" on storage.objects;
create policy "member deletes own files" on storage.objects for delete to authenticated
  using (bucket_id = 'shared' and (storage.foldername(name))[1] = auth.uid()::text);

grant select, insert, delete on shared_images to authenticated;

-- The board searches by keyword through this function, which never reveals who owns a photo.
create or replace function search_shared(q text, n int default 12, skip int default 0)
returns table(path text, labels text[])
language sql security definer set search_path = public as $$
  select t.path, t.labels from (
    select s.path, s.labels, s.created_at,
      (select count(*) from unnest(string_to_array(regexp_replace(lower(q), '[^a-z0-9 ]', ' ', 'g'), ' ')) w
        where length(w) > 2 and exists (select 1 from unnest(s.labels) l where l ilike '%' || w || '%')) as score
    from shared_images s
  ) t
  where t.score > 0
  order by t.score desc, t.created_at desc
  limit least(n, 48) offset greatest(skip, 0)
$$;
grant execute on function search_shared(text, int, int) to anon, authenticated;
