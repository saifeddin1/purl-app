# Purl

A budget planner that knits your month into a scarf. React, TypeScript and Vite in front; Express and SQLite behind.

## Run it

You need Node 22.13 or newer (`node -v`).

    npm install
    npm run dev

Open http://localhost:5173 and create an account. The API runs on port 3001.

To run the built version on one port:

    npm run build
    npm start          # http://localhost:3001

Accounts on port 5173 and 3001 share the same database, `data/purl.db`. Back up that file to back up everyone. Stop the server first, or copy the `-wal` file with it.

## Useful commands

    npm test                                              # budget and reward rules
    npm run test:server                                   # accounts, dashboard, backups (needs Python 3)
    npm run reset-password -- someone@example.com newpass # there is no email reset yet

## Releases

Push to `main` and the site updates itself:

1. GitHub runs every test (`.github/workflows/release.yml`). A failure stops here.
2. It builds the Docker image, starts it once to check it, and publishes it to `ghcr.io/saifeddin1/purl-app`.
3. The server looks for a new image every two minutes (`deploy/update.sh`), backs up the database, switches over, and goes back if the new version does not answer.

Files in `deploy/` are copies of what is in `/opt/purl` on the server. The pipeline does not change them there.

On the server:

    tail /opt/purl/update.log                  # what was updated and when
    sudo systemctl start purl-update           # look for a new version now
    sudo systemctl stop purl-update.timer      # pause updates

To run the image yourself: `docker build -t purl . && docker run -p 3001:3001 -v purl:/data purl`

## Superadmin

The first start creates a superadmin if there is none. Its login is written to `superadmin.txt` beside the database (`data/superadmin.txt`), a private file that deletes itself once the password is changed. Log in and the dashboard opens at `/admin`: people, activity, backups, announcements and sign-up.

To choose the login yourself, set `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD` (12 characters or more) before the first start. If that email already has an account, it becomes the superadmin and keeps its password.

The dashboard shows counts and dates, never what anyone spends. A downloaded backup does hold everything, so keep it private. Daily backups are kept in `backups/` beside the database. Every backup is deleted after 7 days, which you can change in the dashboard; the newest always stays.

## Prices and upgrades

Hidden until you tick "Show prices and upgrades" under Site controls in the dashboard. That one switch covers the pricing table on the front page and every Purl Plus offer in the app. People who already have Plus keep it either way.

## Demo account

Set `DEMO_EMAIL` and `DEMO_PASSWORD` and the next start creates that account with a year of made-up spending, if the email has no account yet. An existing account is never changed. This repository is public, so keep the password on the server, in `/opt/purl/docker-compose.override.yml`:

    services:
      purl:
        environment:
          DEMO_EMAIL: 'demo@example.com'
          DEMO_PASSWORD: '...'

Then run `cd /opt/purl && docker compose up -d --no-build`.

## Where things are

| Folder | What it holds |
| --- | --- |
| `shared/logic.ts` | Every rule: allowance, streaks, stitches, quests, shop prices, backups |
| `shared/patterns.ts` | The 24 pictures and the seasons |
| `server/` | Login, saving, friends, gifts, widget, superadmin |
| `src/knit.ts` | Draws the knitting |
| `src/i18n.ts` | All text in English, French and Arabic |
| `src/*.tsx` | One file per screen |

## See a full year

`npm run demo` makes a demo account with a year of made-up spending and opens it on http://localhost:3099. The login is at the top of `test/demo.ts`, and the year is made in `server/demo.ts`. It has its own database in `data/demo/`, made fresh on every run.

## Bring your data from the first Purl

Open the old Purl, open the browser console, run `copy(localStorage.purl)`, then paste it in Settings, under Backup.

## Before going public

- Serve it over HTTPS and set `SECURE_COOKIE=1` and `TRUST_PROXY=1`.
- Add password reset by email and email confirmation.
- Stitches are counted in the app and saved as sent, so a determined user could edit their own. Move that to the server before selling anything for stitches.
- Speaking an entry uses the browser's own speech service, which may send audio to its maker. Receipts are read on the device.
