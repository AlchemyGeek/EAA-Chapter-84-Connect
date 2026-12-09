# Architecture rules

- Build the all-officers email audience from Chapter Leadership with the same membership predicate for recipients and missing-address counts, so it follows the existing officer definition without duplicate recipients.

- Derive the 30-day page-visit tile from all reconciled page-access rows using a fixed 30-day query independent of the chart range; keep Member Home counts in the table but exclude its key from comparative shares via the shared page-access helper, so historical markers cannot double-count visits and chart/table percentages agree.
- Use the shared application completion updates for promotion so archived applicants become active regular members and leave the incomplete list without resetting email history.
- Share roster reconciliation matching between preview and apply; match valid EAA numbers or uniquely matching email plus full name for local placeholder-EAA records, and retain imported fields as authoritative to avoid duplicate memberships.
- Share renewal-notice eligibility between the member home banner and status display so calendar boundaries and exemptions cannot diverge; keep access gating separate.- Ratings serialization (taxonomy, canonical order, parse/serialize) lives in one shared module so the picker, chips and directory search assist always use identical tokens.
- Detect web addresses in member-written text through the shared linkify module and its LinkifiedText component, so every place that shows such text links, trims punctuation and opens new tabs identically.
- Move a reconciled member's chapter records with the `move_member_chapter_records` database function, which discovers live member columns (foreign keys to the roster, or integer `key_id`/`*_key_id` columns) and deletes the old roster row atomically; name new member columns that way, and give any foreign key that points at a member column other than the roster's `ON UPDATE CASCADE`, so no hand-kept table list can go stale.
- The roster payment note (`roster_members.udf1_text`) is maintained only by the `dues_payments` triggers; clients never write it, so payment history and the renewal charts cannot diverge and a newer payment is never overwritten.
- Mark data synced only through the `mark_roster_data_synced` RPC and read the checkpoint through `useLastRosterSync`; no sync state in browser storage, so Export and Import agree for every officer.
- Database rules are checked with self-rolling-back SQL blocks kept in `src/test/*.sql` (each ends by raising "ALL CHECKS PASSED"), since the sandbox cannot open its own write transaction.

- Pick a member's renewal fee only through `resolveRenewalFee` in the student-membership module, so Member Home and Membership Due Payment cannot propose different prices and a student fee never serves as the regular fallback.
