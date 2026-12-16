# PIXAVYN Studio — Supabase full-backend starter

This version connects the React/Vite site to Supabase Auth, PostgreSQL, Row Level Security, Realtime and Supabase Storage.

## Included
- Client email/password signup, login, persistent session and secure sign out via Supabase Auth.
- Client project request submission and client-only request dashboard.
- Admin request management with Pending / Accepted / Rejected status updates.
- Admin portfolio image/video upload to the `portfolio-media` Storage bucket; public playback/gallery.
- Admin project deletion removes its Storage object and database row.
- Team member add/remove and editable studio contact details.
- Global visitor counter stored in PostgreSQL and incremented through a database RPC.
- Dark/light theme preference saved in the browser.
- RLS policies and Realtime subscriptions for project/request/team updates.

## 1. Create and configure Supabase
1. Create a project at https://supabase.com/.
2. Open **SQL Editor**, paste `supabase/schema.sql`, and run it.
3. In **Authentication → Providers**, enable Email. Configure email confirmation and SMTP for production.
4. Create your first user through the site's **Client Login → Create an account**.
5. In SQL Editor, promote that account to admin (replace the email):
   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```
   Never expose the Supabase service-role key in the browser. Admin status is controlled in the database.

## 2. Configure and run the React app
```bash
cp .env.example .env
```
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or Supabase publishable key) from **Project Settings → API**. Then:
```bash
npm install
npm run dev
```
For production: `npm run build` and deploy the generated `dist` directory. Add your deployed domain to Supabase Auth URL Configuration / Redirect URLs.

## 3. Important production notes
- Only the public/publishable anon key belongs in this frontend. Never use a service-role or secret key in `VITE_*` variables.
- Run the SQL exactly as provided; it creates tables, triggers, RLS, the storage bucket and policies.
- The portfolio bucket is public-read so visitors can view portfolio files. Upload and delete operations are admin-only. If you need private client deliverables, create a separate private bucket and use signed URLs.
- The visitor counter counts page loads (not unique people) and can be inflated by bots. Add rate limiting / bot filtering for analytics-grade reporting.
- Large video upload is capped at 500 MB in this starter. For production video workflows, use resumable uploads and a CDN/transcoding pipeline.
- Public enquiry form intentionally allows anonymous inserts. Add CAPTCHA/Turnstile and server-side rate limiting before production.
- The frontend has no access to the service-role key. Keep database authorization in RLS, not just hidden UI controls.
- Back up your Supabase database and storage according to your plan.

## Database tables
`profiles`, `project_requests`, `portfolio_projects`, `team_members`, `studio_settings`, `site_metrics`.


---

## Copyright Notice

Copyright © 2026 PIXAVYN Studio.  
All Rights Reserved.

Unauthorized copying, modification, distribution, or commercial use of this project's original code is prohibited.