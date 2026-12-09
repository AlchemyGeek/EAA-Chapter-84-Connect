# Architecture rules

- Build the all-officers email audience from Chapter Leadership with the same membership predicate for recipients and missing-address counts, so it follows the existing officer definition without duplicate recipients.

- Derive the 30-day page-visit tile from all reconciled page-access rows using a fixed 30-day query independent of the chart range; keep Member Home counts in the table but exclude its key from comparative shares via the shared page-access helper, so historical markers cannot double-count visits and chart/table percentages agree.
- Use the shared application completion updates for promotion so archived applicants become active regular members and leave the incomplete list without resetting email history.
- Share roster reconciliation matching between preview and apply; match valid EAA numbers or uniquely matching email plus full name for local placeholder-EAA records, and retain imported fields as authoritative to avoid duplicate memberships.
- Share renewal-notice eligibility between the member home banner and status display so calendar boundaries and exemptions cannot diverge; keep access gating separate.- Ratings serialization (taxonomy, canonical order, parse/serialize) lives in one shared module so the picker, chips and directory search assist always use identical tokens.
- Detect web addresses in member-written text through the shared linkify module and its LinkifiedText component, so every place that shows such text links, trims punctuation and opens new tabs identically.
