# Dead Fresh Carlton Golf Balls

A play-money casino (no real money, nothing to buy) with seven games: Plinko, Crash, Mines, Pool, Dice, Wheel and Table Hockey.
It has a leaderboard for every player, per-game chat, usernames, friends, and head-to-head Hockey and Pool matches.

Play it at **https://deadfreshcarlton.vercel.app/**

The site is hosted on Vercel, which redeploys automatically from every push to `main`.

## How it works

- `index.html`: the whole casino.
- `lc.js`: connects the page to Supabase. Each browser signs in anonymously and gets its own player id.
  Shared data (leaderboard, chat, usernames, friends, wallets, admin chip grants) lives in one table, `lc_docs`.
  Who's online, challenges and live matches use Supabase Realtime.
- `supabase.js`: the Supabase JavaScript client (v2.120.1), bundled so the site needs no CDN.
- `setup.sql`: creates the table and its access rules. Run it once in Supabase's SQL Editor. Running it again is safe.

The Supabase key in `lc.js` is the publishable key. It's meant to be public; the access rules in `setup.sql` decide what each player may read and write.

## Admin

Tap the logo five times and enter the admin password set in `setup.sql`. Then press `` ` `` or tap the logo five times to open the console, and type `help`.
To change the password, run this in the SQL Editor:

```sql
update public.lc_secret set v = 'new-password-here' where k = 'admin';
```

## Supabase settings this needs

- Authentication → Sign In / Providers → **Allow anonymous sign-ins**: on.
