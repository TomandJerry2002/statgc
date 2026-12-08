# Next steps

## Operational, not US mode
Each item says who does it. Paths are as of 8 December 2026.

1. **Jerry: live check of the invoice clearing fix** on https://app.flowgc.co, on a laptop and a phone, with your own account.
   Clear one detail (for example the UPI ID) on the laptop, reload the phone: it must stay empty, and if the phone
   had an old copy, the note "This browser has details your account doesn't" appears with Use them / Discard.
2. **Jerry: two-browser click-through on staging** (local dev against staging), including Discard and Use them.
   In Git Bash: `cd /c/Users/Jerry/Downloads/WEBSITES/STATGC/web/algostudio-vite && npm run dev -- --mode staging`,
   then open http://localhost:5173/app in Chrome and in Edge. Needs Google sign-in turned on in the staging project.
3. **Jerry: reset the production database password, save it, and confirm the trial tool works.**
   Supabase → production project (jlbwbznlyamlkmyxhnpe) → Project Settings → Database → Reset database password;
   save it in your password manager. Then in Git Bash:
   `cd /c/Users/Jerry/Downloads/WEBSITES/STATGC/backups/dbtool && read -s -p "Production DB password: " SUPABASE_DB_PASSWORD && export SUPABASE_DB_PASSWORD && echo && node trial.js tests --production`
   Expect `TARGET: PRODUCTION …` first and `ALL TESTS PASSED`.
   Note: the 16:32 reset on 8 Dec was probably done on **staging** by mistake, so production's password is still the one that failed.

   **Migrations 19 and 20 to production (Jerry decides on 9 Dec).** Already on staging with T01–T43 passing.
   Production pre-check on 8 Dec (`supabase/checks/precheck_migrations_19_20.sql`, read-only, counts only): all clean.
   0 barter / PR deals (so 0 with a cash amount), 0 deals of unknown type, the old barter rule exists, none of the
   new columns, constraint names, US counter table or `_cy` functions exist yet, and `deals_with_status` has its
   36 columns in the expected order.
   - **Option A: full trial.** Fix the password (above), then `node trial.js trial --production` (rolled back; its
     existing-rows check compares every real deal, brand and post), then backup, dry run, push, `node trial.js tests --production`.
   - **Option B: as for migration 18.** Re-run the pre-check in the SQL editor, then `bash backup.sh`,
     `npx supabase db push --remote --dry-run` (must list only `20261208000300` and `20261208000400`),
     `npx supabase db push --remote --yes`, then read-only SQL checks (new columns present, view select-only,
     no TRUNCATE / REFERENCES / TRIGGER for anon / authenticated, `invoice_counters_cy` exists, India's
     `format_invoice_number('INV', 2026, 1)` still returns `INV/26-27/001`). Neither backup nor push needs the DB password.
4. **Jerry: Google Analytics 4.**
   - Admin → Data collection and modification → Data streams → web stream (G-CJBYCEDPSD) → Enhanced measurement (gear):
     turn off **Outbound clicks** and **Site search** → Save.
   - Admin → Data collection and modification → Data retention → Event data retention: **2 months** → Save.
   - Admin → Data collection and modification → Data deletion requests → Schedule data deletion request:
     delete selected parameters on all events, parameter **link_url**, dates **3–8 December 2026** → submit.
5. **Jerry: DevTools check on https://app.flowgc.co.** F12 → Network → tick Preserve log → reload, open a deal,
   click Send on WhatsApp and Open in Gmail. There must be **no** requests to `gtm.js`, `google-analytics.com`,
   `fonts.googleapis.com` / `fonts.gstatic.com` or `unpkg.com`. In the Console, `window.google_tag_manager` must be `undefined`.
6. **Jerry: Vercel environment variables are in a clean state.** Vercel → project statgc → Settings → Environment Variables:
   `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` point at production (jlbwbznlyamlkmyxhnpe) for Production. Preview
   currently uses production too (decided 8 Dec: preview only with your own account, no test data). No service_role key anywhere.
7. **Jerry: send the user email** after items 1, 4 and 5 are done. Final draft: see the chat of 8 December 2026
   (simple clearing sentence: "You can clear any of them in the invoice generator.").
8. **Jerry: delete local backups older than 90 days** (the policy says ours are kept up to 90 days). In Git Bash, list first, then delete:
   `cd /c/Users/Jerry/Downloads/WEBSITES/STATGC/backups && find . -maxdepth 1 -type d -name "20*" -mtime +90` and, if the list is right,
   `find . -maxdepth 1 -type d -name "20*" -mtime +90 -exec rm -rf {} +`. Old loose dumps from November (`data_2026-11-07*.sql`,
   `roles_2026-11-07*.sql`, `data.sql`, `roles.sql` at the top of backups/) count too once they pass 90 days.
9. **Before US launch (Jerry, with Claude where code is needed):**
   - Decide one approach for bank details (India's are on the account today; PayPal / Stripe / Wise and all US details stay in the browser).
   - Lawyer review of the privacy policy and Data Collection page, and whether the public website needs a cookie consent banner for Google Analytics.

---

Open items for US support (region IN / US). Phases run in order and each one waits for approval.

## Before us-mode is merged into main
- **Migrations 19 and 20 must be on production first.** us-mode reads and writes their columns and functions; it has
  fallbacks for a database without them, but merging before they are live would ship those fallbacks to every user.
  See item 3 above for the production options.

## Known gaps (later)
- **Native date pickers** (`<input type="date">`) still show the computer's own date format, not the creator's region (for example 04/11/2026 on an Indian-English machine). Browsers don't let a page change this; fixing it means a custom date field.
- **Mobile invoice parity (later):** the mobile invoice has Net 45/60 and US numbering but no PO number field and doesn't
  take the due date from the deal's payment terms (mobile deals don't load the Phase 3 terms yet).
- **PO number in the invoice email subject (later):** today the PO is on the invoice (preview and PDF) only.
- **Reminder templates still say "share the UTR"**, including for US creators, until Phase 5 adds US-tone templates.

## Phase 3: deal and invoice fields (added 2026-12-08)
- **Brand country** (decision 6). An India-based creator with a US brand gets the US touches for that brand:
  PO number, Net 60 and USD on its deals and invoices. The payment reference label for that brand fits
  international transfers (for example "SWIFT / wire reference" instead of "UTR"). The creator's region stays IN.
- **US invoice numbers by calendar year** (`INV-2026-001`) through a new or branched `claim_invoice_number`.
  India's numbers (`PREFIX/26-27/001`, financial year) must come out byte-for-byte unchanged, with tests
  proving it. The migration goes to staging first, then production after approval.
- Already planned for Phase 3: payment terms (Due on receipt, Net 15/30/45/60) with the due date counted from
  the invoice date, usage rights and paid usage with dates, exclusivity, kill fee, revision rounds, raw footage,
  gifted product value, agency commission (gross / commission / net), and the disclosure checkbox on planned
  posts with a deal-level default.

## Phase 4: tax helpers (planning estimates only, never advice)
- Already planned: US set-aside note (self-employment tax about 15.3%, suggest 25–30%), W-9 / W-8BEN tracking per
  brand (by creator region and brand country), the 1099-NEC flag from a per-year threshold table (2025: $600,
  2026: $2,000), the 1099-K note for platform payments ($20,000 and 200 transactions), US quarterly estimated-tax
  reminders (next business day after weekends and holidays), and for India creators with foreign clients: FIRC / FIRA
  received, GST LUT status and conversion / transfer fees. A "not tax or legal advice" note next to every feature.
- **Export invoice wording follows the LUT status (added 2026-12-08).** Once the GST LUT status field exists, an India
  creator's invoice to a brand outside India should state the basis instead of only showing the planning note:
  with a filed LUT, "Supply meant for export under LUT without payment of IGST" (zero-rated); without one, IGST is
  charged on the invoice. Phase 3c only shows the planning note.
