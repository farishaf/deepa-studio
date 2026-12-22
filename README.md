# DEEPA Studio

Next.js 16 site + internal studio (`/studio`) with login, backed by SQLite through Prisma.

## Run locally

Needs Node >= 20.19.

```bash
npm install                # also runs `prisma generate`
cp .env.example .env       # optional for local dev: defaults work as-is
npm run dev                # applies migrations, then starts http://localhost:3000
```

- The database is created at `data/deepa.db` on first run. Delete that file to start fresh.
- Open http://localhost:3000/login. With no users yet you are sent to `/setup` to create the first admin.
- Without SMTP settings, invite and reset emails are printed in the terminal, so you can click the links from there.
- Change the schema: edit `prisma/schema.prisma`, then `npm run db:migrate`. Browse data: `npm run db:studio`.

## Deploy

The app runs as a long-lived Node server and stores data in a SQLite **file**, so the host needs a
**persistent disk**: a VPS, or Railway / Render / Fly.io with a volume. Serverless hosts like Vercel or
Netlify wipe the filesystem, so users and sessions would be lost (move to Turso/Postgres first if you want those).

1. Set environment variables on the host (see `.env.example`):
   - `APP_URL` = your public URL, e.g. `https://studio.example.com` (**required**: emailed links are not sent without it)
   - `DATABASE_URL` = a path on the persistent disk, e.g. `file:/data/deepa.db`
   - `ADMIN_EMAIL` + `ADMIN_PASSWORD` so the first admin is created at boot and `/setup` is never open to the public
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `CONTACT_EMAIL_FROM` to send real emails
2. Build and start:

   ```bash
   npm ci
   npm run build
   npm start                # applies pending migrations, then serves on $PORT (default 3000)
   ```

3. Put it behind HTTPS (the host's proxy, or Caddy/nginx on a VPS). Login cookies are marked `Secure` when the
   proxy sends `X-Forwarded-Proto: https`.

On a plain VPS, keep it running with a process manager, e.g. `pm2 start npm --name deepa -- start`.
To update: `git pull && npm ci && npm run build && pm2 restart deepa`. Back up the `.db` file regularly.

## Internal Studio: login & roles

`/studio` (timeline, calendar, board) is an internal tool, unlinked from the landing page and protected by login.

- **Database:** [Prisma](https://www.prisma.io) with SQLite (libSQL driver adapter), a single file at `DATABASE_URL`
  (default `file:./data/deepa.db`). No database server to run. Schema: `prisma/schema.prisma`; migrations are committed in
  `prisma/migrations` and applied automatically by `npm run dev` / `npm start` (`prisma migrate deploy`). Needs Node >= 20.19.
  Change the schema with `npm run db:migrate`; browse data with `npm run db:studio`.
  To move to Postgres/MySQL later, change the datasource provider + `DATABASE_URL` and swap the adapter in `lib/db.ts`.
- **First run:** open `/login`. With no users yet you are sent to `/setup` to create the first admin.
  On a public deploy, set `ADMIN_EMAIL` + `ADMIN_PASSWORD` instead so `/setup` is never exposed.
- **Roles:** `admin` (manages users at `/studio/users`) and `user`. Admins add users; the new user gets an
  invite link (7 days) to choose their own password. Admins can also generate reset links and change roles.
- **Account confirmation:** when an admin adds a user, an email "Konfirmasi akun" is sent through SMTP; the user confirms
  by choosing a password.
- **Forgot password:** `/forgot-password` sends a 1-hour single-use link. Set the `SMTP_*` variables + `APP_URL` (see `.env.example`) to email it;
  otherwise it is printed to the server log (and admins can copy links from the Users page).

> Studio items are still stored in each browser's localStorage, not in the database.
