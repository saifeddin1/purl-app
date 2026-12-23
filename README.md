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
    npm run reset-password -- someone@example.com newpass # there is no email reset yet

## Superadmin

The first start creates a superadmin if there is none. Its login is written to `superadmin.txt` beside the database (`data/superadmin.txt`), a private file that deletes itself once the password is changed. Log in and the dashboard opens at `#/admin`: people, activity, backups, announcements and sign-up.

To choose the login yourself, set `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD` (12 characters or more) before the first start. If that email already has an account, it becomes the superadmin and keeps its password.

The dashboard shows counts and dates, never what anyone spends. A downloaded backup does hold everything, so keep it private. Daily backups are kept in `backups/` beside the database.

## Where things are

| Folder | What it holds |
| --- | --- |
| `shared/logic.ts` | Every rule: allowance, streaks, stitches, quests, shop prices, backups |
| `shared/patterns.ts` | The 24 pictures and the seasons |
| `server/` | Login, saving, friends, gifts, widget, superadmin |
| `src/knit.ts` | Draws the knitting |
| `src/i18n.ts` | All text in English, French and Arabic |
| `src/*.tsx` | One file per screen |

## Bring your data from the first Purl

Open the old Purl, open the browser console, run `copy(localStorage.purl)`, then paste it in Settings, under Backup.

## Before going public

- Serve it over HTTPS and set `SECURE_COOKIE=1` and `TRUST_PROXY=1`.
- Add password reset by email and email confirmation.
- Stitches are counted in the app and saved as sent, so a determined user could edit their own. Move that to the server before selling anything for stitches.
- Speaking an entry uses the browser's own speech service, which may send audio to its maker. Receipts are read on the device.
