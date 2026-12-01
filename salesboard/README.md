# SalesBoard

Weekly sales tracker: number entry with denial reasons, dashboard, leaderboard with tags, target board,
pipeline, member profiles and an admin page. Next.js + Supabase.

## Set up (about 20 minutes)

You need Node.js 20.9 or newer, plus Supabase, GitHub and Vercel accounts.

### 1. Supabase
1. Create a new project. Choose the Mumbai region.
2. SQL Editor: paste all of `supabase/schema.sql` and run it (once, on an empty project).
3. Authentication settings: turn OFF "Allow new users to sign up".
4. Authentication > Users > Add user: your email and password, auto-confirmed.
5. Edit the email and name in `supabase/first-admin.sql`, then run it. It should report 1 row.
6. Copy the project URL, the anon (publishable) key and the service_role (secret) key.

### 2. Run on your computer
    cp .env.example .env.local     # then fill in the values
    npm install
    npm run dev
Open http://localhost:3000 and sign in.

### 3. Go live on Vercel
1. Push this folder to a private GitHub repository.
2. In Vercel, import the repository.
3. Add the four variables from `.env.example`. Set `SITE_URL` to your live address.
4. Deploy. If you add a domain later, update `SITE_URL` and redeploy.

Business use needs Vercel Pro. Supabase Free projects can pause when idle; use Pro for the live team.

## Daily use
- **Add a person:** Admin > Add member > copy the one-time link and send it to them (WhatsApp, email).
  No email service is needed. Links expire; use "New password link" for a fresh one.
- **Targets:** Target Board. A target applies from the current week until you change it.
  Defaults: outreach 200, booked 20, showed 14, closed 5, revenue 2,00,000.
- **Revenue:** counts in the score only after you approve it on the Admin page.
  If the amount changes, it needs approval again.
- **Lock:** members can edit a week until Monday 11:00 AM IST after it ends. Admin can always edit.
- **Month filter:** includes weeks whose Monday falls in that month.

## Rules
Score = revenue 40 + closed 25 + showed 15 + booked 10 + outreach 10, each capped at target.
Tags: 90+ Top Performer, 70+ On Track, 50+ Needs a Push, below 50 Needs Support.
The two low tags are shown only to the admin and that person (scores are visible to everyone).
Members see each other's leaderboard totals, but not each other's entries, leads or denial reasons.
To change weights or tag limits, edit the `leaderboard` function in `supabase/schema.sql`.

## Not included yet
Automatic reminders, streaks, wins feed, incentive calculator, report export, editing a member's
name or email in the app.

## Tests
`sh tests/run.sh` checks the database permission rules on a local Postgres (never your live database).

## Updating an existing live app (daily entries + new look)
1. Supabase > SQL Editor > new query: paste ALL of `supabase/upgrade-daily-entries.sql` and Run (once). Existing data is kept.
2. GitHub: upload the files from this zip over your repository (keep the same folder structure, including the new `public/logo.png` and `app/icon.png`). Commit.
3. Vercel redeploys by itself. Keep your four environment variables as they are.
