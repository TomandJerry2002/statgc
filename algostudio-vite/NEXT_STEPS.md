# Next steps

Open items for US support (region IN / US). Phases run in order and each one waits for approval.

## Known gaps (later)
- **Native date pickers** (`<input type="date">`) still show the computer's own date format, not the creator's region (for example 04/11/2026 on an Indian-English machine). Browsers don't let a page change this; fixing it means a custom date field.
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
