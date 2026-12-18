-- Dead Fresh Carlton: private messages update.
-- Paste all of this into Supabase > SQL Editor and press Run. Running it again is safe.
-- It only adds private messages: your admin password and everything else stay as they are.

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

drop policy if exists lc_read on public.lc_docs;
-- everyone signed in can read everything except other players' private wallets
-- and private messages, which only the sender and the receiver can read
create policy lc_read on public.lc_docs for select to authenticated
  using ((path not like 'data/%' and path not like 'dm/%') or owner = auth.uid() or path like 'dm/' || auth.uid() || '/%');
