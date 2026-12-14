-- Free database for Mawazo's shared "trending" keywords. Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- It stores ONLY short keywords from image scans: no photos, no names, no IDs, no IP addresses.

create table if not exists scan_terms (
  id          bigint generated always as identity primary key,
  term        text not null check (char_length(term) <= 40 and term ~ '^[a-z0-9 -]+$'),
  created_at  timestamptz not null default now()
);

alter table scan_terms enable row level security;

-- Anyone (the public site) may ADD a keyword...
drop policy if exists "anyone can add a keyword" on scan_terms;
create policy "anyone can add a keyword" on scan_terms for insert to anon with check (true);
-- Newer Supabase projects don't give the public role table access by default, so grant INSERT (and only INSERT).
grant insert on scan_terms to anon;
-- ...but there is deliberately no SELECT policy, so nobody can read the raw rows from the browser.

-- The site can only read this summary: the most popular keywords of the last few days.
create or replace function trending_terms(days int default 14, n int default 8)
returns table(term text, uses bigint)
language sql security definer set search_path = public as $$
  select term, count(*) as uses
  from scan_terms
  where created_at > now() - make_interval(days => least(days, 90))
  group by term
  order by uses desc
  limit least(n, 20)
$$;

grant execute on function trending_terms(int, int) to anon;
