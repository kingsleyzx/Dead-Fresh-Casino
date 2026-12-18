-- Dead Fresh Carlton Golf Balls: database setup.
-- Paste all of this into Supabase > SQL Editor and press Run. Running it again is safe.
-- BEFORE YOU RUN IT: change CHANGE-ME on the last line to your own admin password
-- (at least 8 characters). You type that password in the site to unlock the admin console.

-- Every piece of shared data (leaderboard rows, chat messages, usernames, friend lists,
-- wallets, admin chip grants) is one row here, keyed by a path like "board/<player id>".
create table if not exists public.lc_docs (
  path  text primary key check (char_length(path) between 3 and 200),
  col   text generated always as (regexp_replace(path, '/[^/]*$', '')) stored,
  owner uuid not null default auth.uid(),
  data  jsonb not null check (pg_column_size(data) < 16000),
  ts    timestamptz not null default now()
);
create index if not exists lc_docs_col on public.lc_docs (col);
-- usernames are unique, ignoring upper/lower case
create unique index if not exists lc_docs_unl on public.lc_docs ((data->>'unl')) where col = 'players';

create table if not exists public.lc_admins (uid uuid primary key);
create table if not exists public.lc_secret (k text primary key, v text not null);

alter table public.lc_docs   enable row level security;
alter table public.lc_admins enable row level security;
alter table public.lc_secret enable row level security;

create or replace function public.lc_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.lc_admins where uid = auth.uid());
$$;

-- Who may write which path. Players may only write their own rows; chat messages must
-- carry the sender's own id; only an admin may write chip grants.
create or replace function public.lc_can_write(p text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
       (p in ('board/' || auth.uid(), 'players/' || auth.uid(), 'friends/' || auth.uid())
          and coalesce(d->>'uid', auth.uid()::text) = auth.uid()::text)
    or  p like 'data/users/' || auth.uid() || '/%'
    or (p ~ '^chat/[a-z]{2,12}/m/[A-Za-z0-9]{4,30}$' and d->>'uid' = auth.uid()::text)
    or (p ~ '^grants/[0-9a-f-]{36}$' and public.lc_is_admin())
    -- private messages: dm/<receiver>/<id>, sent as yourself, to someone else, up to 500 characters
    or (p ~ '^dm/[0-9a-f-]{36}/[A-Za-z0-9]{4,30}$' and d->>'uid' = auth.uid()::text
        and split_part(p, '/', 2) <> auth.uid()::text and d->>'to' = split_part(p, '/', 2)
        and char_length(coalesce(d->>'t', '')) between 1 and 500)
  );
$$;

drop policy if exists lc_read   on public.lc_docs;
drop policy if exists lc_insert on public.lc_docs;
drop policy if exists lc_update on public.lc_docs;
-- everyone signed in can read everything except other players' private wallets
-- and private messages, which only the sender and the receiver can read
create policy lc_read on public.lc_docs for select to authenticated
  using ((path not like 'data/%' and path not like 'dm/%') or owner = auth.uid() or path like 'dm/' || auth.uid() || '/%');
create policy lc_insert on public.lc_docs for insert to authenticated
  with check (owner = auth.uid() and public.lc_can_write(path, data));
create policy lc_update on public.lc_docs for update to authenticated
  using (owner = auth.uid() or (path like 'grants/%' and public.lc_is_admin()))
  with check (public.lc_can_write(path, data));

grant select, insert, update on public.lc_docs to authenticated;
revoke all on public.lc_docs   from anon;
revoke all on public.lc_admins from anon, authenticated;
revoke all on public.lc_secret from anon, authenticated;

-- Typing the right password in the site makes that browser an admin.
create or replace function public.lc_claim_admin(pass text) returns boolean
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if auth.uid() is null then return false; end if;
  select v into s from public.lc_secret where k = 'admin';
  if s is null or length(s) < 8 or s = 'CHANGE-ME' or pass is distinct from s then
    perform pg_sleep(1);
    return false;
  end if;
  insert into public.lc_admins (uid) values (auth.uid()) on conflict do nothing;
  return true;
end $$;

revoke all on function public.lc_claim_admin(text)        from public, anon;
revoke all on function public.lc_is_admin()               from public, anon;
revoke all on function public.lc_can_write(text, jsonb)   from public, anon;
grant execute on function public.lc_claim_admin(text)      to authenticated;
grant execute on function public.lc_is_admin()             to authenticated;
grant execute on function public.lc_can_write(text, jsonb) to authenticated;

-- live updates for the leaderboard, chat, friends and grants
do $$ begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'lc_docs') then
    alter publication supabase_realtime add table public.lc_docs;
  end if;
end $$;

-- YOUR ADMIN PASSWORD: replace CHANGE-ME, keep the quotes.
insert into public.lc_secret (k, v) values ('admin', 'CHANGE-ME') on conflict (k) do update set v = excluded.v;
