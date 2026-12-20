# Technical approach and safeguards

## Application structure

- Add focused Flyboard pages, map components, profile controls, shared flight/aggregation libraries, and tests rather than expanding Member Home into one large feature.
- Use React Leaflet with CARTO raster tiles; keep animation optional and reduced-motion aware. Preserve the app’s flat surfaces, hairline borders, semantic color tokens, 44px tap targets, and accessible contrast.
- Keep Flyboard settings and activity in chapter-specific tables keyed to the member’s roster identity; do not add local columns to the authoritative roster mirror.

## Data model

Create additive, indexed tables for:

- Aircraft registrations, member owned/rental tail associations, and Flyboard privacy/visit settings.
- Canonical flights, provider observations, attribution/claims, shared-tail dismissals, and synchronization runs.
- Airports, field groups, permanent member-field visits, member/all route totals, and lifetime member/chapter totals.
- Journey stops/progress, patch definitions, and permanent patch awards.

Use unique identities and transactional processing so retries cannot double-count. Anonymize member references when someone leaves or asks to be removed while retaining anonymous routes and chapter totals.

## Access and credentials

- During phases 1–6, server-enforced officer/admin checks protect every Flyboard read and mutation; hiding links alone is not sufficient.
- At launch, active members can read permitted Flyboard data and modify only their own tails, settings, claims, and dismissals through tightly scoped policies or RPCs.
- Provider sync runs with the service role and a once-nightly schedule. Member lookup endpoints require valid authentication; provider keys remain server-side secrets.
- Flyover receives a separate aggregate-only response. It must not expose member-scoped tables or reuse a response containing hidden fields.
- Display required CARTO, OpenStreetMap, and active flight-provider attribution on member and public maps.

## Verification per phase

- Unit tests: tail normalization/ICAO conversion, provider normalization, distance calculations, deduplication, retry idempotency, launch-date boundaries, retention, attribution, and patch rules.
- Database checks: grants, row-level access, officer-only construction access, self-service mutation limits, anonymous removal, and public aggregate leakage.
- Browser checks: profile save, chart/search, rental and shared claims, hidden names, journey, welcome, admin controls, mobile layout, reduced motion, and signed-out Flyover.
- Provider acceptance: compare known tail/date fixtures across both sources and record coverage gaps rather than inventing missing flights.

## External dependencies

- **Phase 1:** nonprofit CARTO map key and attribution.
- **Phase 2:** FlyItaly API key; OpenSky account and written agreement before its connector is enabled.
- **Reference data:** FAA airport data plus the current official Fly Washington Passport airport/region list.
- No paid flight-data upgrade is assumed. If neither free provider proves reliable enough, the comparison report will support a source decision without restructuring Flyboard.
