# Supabase setup

The public site remains a static HTML project. Its small Vercel function returns only the public Supabase URL and anon/publishable key; the service role key is never read or sent to the browser.

1. Create a Supabase project and open its SQL Editor.
2. Run `supabase/schema.sql` to create the `projects` table, `admin_users` authorization table, row-level security policies, and public `project-images` bucket.
3. In Supabase Authentication, create an admin user with email and password. Copy that user’s UUID from **Authentication → Users**.
4. In the SQL Editor, grant this user dashboard access by running `insert into public.admin_users (user_id) values ('USER-UUID-HERE') on conflict do nothing;`.
5. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to the Vercel project’s environment variables for Production and Preview. A legacy `SUPABASE_ANON_KEY` is also accepted. The anon/publishable key is designed for browser use and is constrained by the RLS policies above. Never add a service role key.

   These two public values are also built into `api/config.js` and `dev-server.cjs` as fallbacks, so the dashboard connects even before the Vercel variables are added. Environment variables always win, so changing the Supabase project only requires updating Vercel and redeploying.

6. Redeploy and open `/admin`. Sign in with the Auth user created above.

If you already ran the earlier schema before this permission grant was added, run this once in the SQL Editor:

```sql
grant select on public.admin_users to anon;
```

Row Level Security remains enabled on `admin_users`, and its only read policy is for an authenticated user to read their own access row. The grant lets the public projects policy check admin status without exposing admin rows.

Only published rows are visible to public visitors. Admin users can view and manage both published and draft projects. Storage uploads are restricted to users listed in `admin_users`; public read access is limited to the `project-images` bucket.

## Local admin preview

The static website needs a small API route to read Supabase settings. To preview the admin dashboard locally, run `node dev-server.cjs` from the project folder and open `http://127.0.0.1:4173/admin`. The local server reads `.env.local`, binds only to `127.0.0.1`, and returns only the public anon or publishable key. Never put a service role or secret key in `.env.local` for browser use.
