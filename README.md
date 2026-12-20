# Vasudhaiva Tourism

A database-driven travel website with a public frontend, Express API, and password-protected admin panel. Website pages, sections, settings, navigation, contact enquiries, and uploaded image bytes are stored in Neon PostgreSQL.

## Project layout

- `frontend/` — public website HTML, styles, assets, and browser code.
- `backend/` — Express server, admin panel, API, and PostgreSQL schema/seeds.
- `backend/.env` — local runtime secrets and connection settings. Do not commit or share it.

## Run locally

1. Make sure `backend/.env` has `DATABASE_URL`, `ADMIN_PASSWORD`, and `PORT` configured. Keep credentials only in that file.
2. From the project root, run `npm install` once, then `npm start`.
3. Visit `http://localhost:3000/`. Open the admin login with the small lock at the lower-right, or go to `http://localhost:3000/admin/`.

The server applies the schema and idempotent content migrations at startup. The expedition redesign migration replaces sections and navigation for Home, Destinations, Why Us, Our Story, About Us, and Contact once; subsequent admin edits are preserved. Other site settings, enquiries, and media are left intact. If Neon is unavailable, the server can still serve the homepage with offline starter content, but saved CMS content and admin features require the database.

Use the Admin Panel's **Pages**, **Sections**, **Media Library**, and **Navbar Menu** tools to manage the redesigned site. Structured gallery, review, feature, statistics, and journey-step content is edited as JSON in each section's Content field; story and contact copy can be edited as plain text.

## Deploy to Vercel

The root `vercel.json` sends public pages, the Express API, admin pages, and admin APIs through one Node.js Function. Static frontend/admin files and SQL migrations are bundled with that function. PostgreSQL sessions and login rate limits are database-backed, so admin authentication works across separate serverless instances.

1. Import `snehasishxdas/Vasudhaiva-Tourism` into Vercel with the project root as the **Root Directory**. Keep the framework preset as **Other** and use the default install/build settings.
2. Add `DATABASE_URL` and `ADMIN_PASSWORD` under **Project Settings → Environment Variables** for Production (and Preview if needed). Use Neon’s pooled PostgreSQL connection string for Vercel. Do not add credentials to Git or `vercel.json`.
3. Deploy from the Vercel dashboard after the GitHub push, or run `vercel --prod` after authenticating the Vercel CLI and linking the project.

The image upload endpoint accepts JPEG, PNG, WebP, or GIF files up to 4 MB to fit within Vercel’s request-body limits. Uploaded image bytes are stored in Neon PostgreSQL, not the serverless filesystem.

## Admin capabilities

The admin panel manages site settings and logo, pages, page sections, section order and visibility, navbar items, image uploads, and contact enquiries with solved/unsolved status. Image bytes and content are saved in PostgreSQL. Updates are published immediately and open public pages check for changes every ten seconds.

Admin sessions use revocable, database-backed sessions and an HTTP-only, SameSite cookie with an eight-hour lifetime. The server requires the password from `ADMIN_PASSWORD`, rate-limits failed login attempts across serverless instances, and protects admin APIs behind the session.

## Neon

The app is linked to the `production` branch of the configured Neon project. PostgreSQL, Neon Auth, Data API, Object Storage, Functions, AI Gateway, and Realtime are enabled there. The site server uses PostgreSQL directly; page content, settings, enquiries, and uploaded image bytes are stored in the database.

Neon CLI keeps its generated environment in the root `.env.local`; the backend reads its database and Data API settings from `backend/.env`. Both files are ignored by Git. Never copy their values into source files, documentation, or chat.

Project console: https://console.neon.tech/app/projects/raspy-queen-20460038/
