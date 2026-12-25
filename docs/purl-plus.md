# Purl Plus

A plan for a paid tier. Nothing here is built yet. It follows one rule from the spec: **knowing what you can spend, getting your data out, and staying safe are never paid for.**

## 1. Free and Plus

Free stays a whole budgeting app. Plus adds planning depth and convenience for people who want more.

| Area | Free | Plus |
|---|---|---|
| Today, runway, logging, edit, undo, date change | Yes | Yes |
| Plan, bills, debts, tight-month help, new month by itself | Yes | Yes |
| Goals with a date and the amount needed each month | Yes | Yes |
| Waiting basket and its effect on your goals | Yes | Yes |
| Insights: where the money went, this month against last, six months of bars | Yes | Yes |
| A spending limit per wool | Yes | Yes |
| Search across all purchases | Yes | Yes |
| Spreadsheet (CSV) and JSON backup of everything | Yes | Yes |
| Scarves, streaks, month story, Together, wool shop | Yes | Yes |
| **Your own categories** (custom wools) | Six fixed wools | Up to 20 of your own |
| **Deeper insights**: quarters and years, trends per wool, repeat purchases and subscriptions found for you, tap any number to see its purchases | | Yes |
| **Goal planning**: priorities, weekly amounts, "at your pace you'll finish on…", a realistic date suggested when the chosen one can't be met | | Yes |
| **What if**: try changes (income, a bill, saving more, paying a debt faster) and see the next 12 months without touching real data | | Yes |
| **Reports**: a readable PDF for a month, a year or any range | | Yes |
| **More than one budget**: personal, household, trip, freelance | | Yes |
| **Household**: share one budget with people you invite, with roles | | Yes |
| **More looks**: extra backgrounds and app icons | | Yes |

### Where today's work draws the line

Items 7 and 9 of the last build overlap spec features 1 (insights) and 4 (exports):

- **Month-to-month comparison (item 7) stays free.** Knowing whether you spend more than last month is basic visibility. Plus goes further: quarters, years, trends per wool, and finding subscriptions.
- **CSV and JSON export (item 9) stay free forever.** Your data is yours. Plus adds the formatted PDF report and range filters, which are convenience, not ownership.
- **Spending limits per wool (item 8) stay free.** They protect people on small incomes, the users Purl is built for.

## 2. Pricing

The spec's guess is $3.99 a month, $29.99 a year and $99 once for founders. That is too much for most people in Tunisia, so prices are set by region:

| | Tunisia (TND) | Elsewhere ($ / €) |
|---|---:|---:|
| Monthly | 6.9 TND | $3.99 / €3.99 |
| Yearly | 59 TND | $29.99 / €29.99 |
| Founder, once | 149 TND | $99 / €99 |

Test before committing: offer the yearly plan first, since it suits people paid monthly who want to pay once a year after a bonus or Eid.

## 3. The features, one by one

Each feature lists what it does, when it is done, the data it needs and what stays free.

### 3.1 Your own categories (custom wools)

**What it does.** You add up to 20 categories with your own name and colour, such as Kids, Car or Rent cash. The six built-in wools stay.

**The hard part.** Today the six wools are wired into many places: scarf colours (`COL`), quests (`cap` quests on one wool), the cat's messages (`wonBy`, `guessCat`, `askWorth`), the "worth it" stats (`worth`), the Insights bars, limits (`b.limits`), the backup format and the new CSV. Each custom wool therefore keeps a **base**: one of the six that it behaves like wherever only six make sense.

**Data.**
- `Book.wools?: { id: string; n: string; color: string; base: Cat }[]`
- `Spend.c` stays a `Cat` (the base), and a new optional `Spend.w?: string` holds the custom wool id. Old code and old backups keep working, because every purchase still has a base wool.
- Limits accept either a base wool or a custom id.

**Where it shows.**
- On Today, custom wools appear after the six, in a second row that scrolls.
- In the scarf, a stitch is drawn in the custom colour.
- Insights and the CSV show the custom name.
- Quests, "worth it" and cat messages use the base wool.

**When Plus ends.** Nothing is lost or hidden. Past purchases keep their custom name and colour. You can still edit, move or delete them. New purchases use the six. If Plus comes back, the wools are there again.

**Done when:**
- Adding, renaming, recolouring and archiving a custom wool works, with undo.
- A custom wool is never counted twice: totals by base wool equal totals by custom wool plus the plain six.
- Backups from before custom wools still import.
- Scarf, Insights, CSV, limits, search and the cat all handle a custom wool.
- At 375px, Today still fits the six wools without crowding.

### 3.2 Deeper insights

**What it does.** Compares quarters and years, shows which wools are rising or falling, the dearest days and weeks, repeat purchases that look like subscriptions, and lets you tap any number to see the purchases behind it.

**Done when:**
- Every comparison names its two periods.
- A month under way is compared with the same days of the other month, as the free comparison does (`vsLast`).
- Fewer than three months of data gives no trend at all rather than a misleading one.
- An edited or deleted purchase updates every insight at once.

**Data.** None new. It is all worked out from `b.periods`.

### 3.3 Goal planning

Free already shows what a goal with a date needs each month (`goalPlan`) and what a wish would cost a goal (`goalDelay`). Plus adds:

- A **priority** per goal.
- **Weekly** amounts.
- **At your pace**: the date you will really finish, from the last 90 days of deposits.
- When the chosen date can't be met, a **realistic date** suggested.

Purl never moves money by itself, and a plan is always shown as a sentence, never as saved parts.

**Data.** `Goal.priority?: number`.

### 3.4 What if

You try changes (income, adding or dropping a bill, saving more, paying a debt faster) and see your money month by month for 12 months, side by side with your real plan. You can save, rename and delete scenarios.

**Done when:** it never changes real purchases, plans or goals; the same inputs always give the same result; it assumes no interest unless you add some; and the assumptions show on screen.

**Data.** `Book.scenarios?: { id; n; changes: {...}[] }[]`. The calculation reuses `calc` and `free` on copies.

### 3.5 PDF reports

A readable report for a month, a year or any range: money in and out, savings rate, wools, the daily timeline, bills, debts and goals. It is drawn in the browser as printable HTML, then saved as a PDF, so no server cost. Its totals must match the app to the millime.

### 3.6 More than one budget

The data model already supports it: a user can belong to several books (`members`), and `profile.book` picks one. Plus unlocks **creating** more books, and a switcher in the header.

**Done when:** a purchase belongs to exactly one book; deleting a book asks first and offers a backup; and each book keeps its own currency.

### 3.7 Household

You share one book with people you invite.

- **Roles:** owner and member. Members can log purchases but not change the plan.
- Built on `members`, with a new `role` column and an invite code (`books.code` exists).
- **Separate from Together friends:** being a friend never gives access to money.
- An invite needs explicit acceptance, can be withdrawn, and each person's own books stay private.
- Only the person who pays needs Plus. Members joining a shared book don't.

## 4. Storing and checking Plus on the server

- New columns on `users`: `plan TEXT DEFAULT 'free'`, `plus_until TEXT`, `plus_source TEXT` (`konnect`, `flouci`, `paddle`, `manual`, `founder`).
- `/api/me` returns `user.plus: boolean` and `plus_until`.
- **The client hides Plus screens, but the server is the judge** for anything the server does: creating a second book, sending a household invite, accepting more than six wools in a saved book (`PUT /api/books/:id` checks `wools.length` against the plan), and creating a PDF if that ever moves server-side.
- Payment providers call a webhook, `POST /api/billing/:provider`. It checks the provider's signature, then sets `plan` and `plus_until`. Each provider event is stored once, by its id, so a repeated webhook can't add time twice.
- The admin page gets **Give Plus until…** for manual payments, founders and support, written to the existing `audit` log.
- Plus ends on `plus_until` plus a 3-day grace period. Nothing is deleted at any point.

## 5. When someone stops paying

- All data stays. Nothing is hidden from search, CSV, JSON or the scarf.
- Plus-only screens show what they had, read-only, with one line to renew.
- A second book stays readable and exportable, and the user picks which book stays editable.
- A household keeps working for members. The owner can't invite anyone new until Plus returns.

## 6. Payment options for a seller in Tunisia

Check each one's current terms before signing up.

- **Konnect** or **Flouci**: Tunisian gateways that take local bank cards and e-dinar, in TND. Best for local users. You need a registered business (a patente or company).
- **Paddle** or **Lemon Squeezy**: merchants of record for $ and € card payments. They handle foreign VAT. Confirm they pay out to a Tunisian bank account or a supported alternative.
- **Google Play billing**, if Purl is later wrapped as an Android app (TWA). It is required for digital goods sold inside Play-installed apps.
- **Manual for the first users**: a bank transfer or D17, then **Give Plus** in the admin page. It's slow, but it tests demand before you integrate a gateway.

Stripe does not support Tunisian businesses directly.

## 7. Order of work

1. **Server entitlement and admin "Give Plus"** (section 4), with manual payment. This lets you sell to the first users right away.
2. **Your own categories** (3.1). It is the feature you chose, and the most asked-for by people who find six wools limiting.
3. **Goal planning** (3.3). It is small and builds on `goalPlan` and `goalDelay`.
4. **Deeper insights** (3.2) and **PDF reports** (3.5).
5. **A payment gateway** (Konnect first), once people have paid by hand.
6. **More than one budget** (3.6), then **household** (3.7).
7. **What if** (3.4).

Each step ships on its own, with tests for any money logic in `shared/*.test.ts`. Each is checked in English, French and Arabic, light and dark, at 375px and on desktop, following the deslopify rules.
