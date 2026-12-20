# What each phase delivers

## 1. Chart and tail numbers

- Add the officer-only **Flyboard** page and navigation entry, using the existing signed-in shell.
- Add **Aircraft** to My Profile: validated, normalized US tail numbers and **Show my name on Flyboard**, default on. Keep these chapter-owned settings outside the authoritative roster fields.
- Build the dark interactive chart centered on Harvey Field, with the official Washington public-field list as hollow “open sky” dots and **Heading somewhere?** search.
- Load FAA field details and the current Fly Washington airport/region lists as maintainable reference data.
- Include empty states, responsive layout, keyboard-accessible field selection, reduced-motion behavior, and required map attribution.

**Done when:** an officer can save/remove tails, change name visibility, search fields, and pan/zoom the chart without any flight connection.

## 2. Flight ingestion and permanent history

- Create one server-side flight-provider interface with FlyItaly and OpenSky adapters returning the same canonical flight/track shape.
- Prepare the OpenSky permission request; implement its live connector only after written approval. Request FlyItaly and map credentials when this phase begins.
- Add nightly previous-day collection, next-night retry of missed days, immediate lookback when a tail is added, and on-demand lookup support for the next phase.
- Normalize tail/ICAO identity, flight times, fields, duration, tracks, and nautical-mile distance. Deduplicate repeated runs and matching provider results using aircraft/time/field identity rather than provider IDs alone.
- Process flights idempotently into permanent member, field, route, and chapter totals before deleting detailed flights older than 90 days.
- Draw weighted routes with own/other colors, replay animation, unknown-field handling, source attribution, and **Last updated**.
- Add a small provider-comparison report for the same tails/dates: flights found, missing fields, tracks, and request usage. Officers choose the active provider; no dual production counting.

**Done when:** repeated tests against the same invented and provider-backed flights produce identical totals, and switching providers does not duplicate a flight.

## 3. Who’s been there, rentals, and shared tails

- Open a field panel from the map or search with all-time visitor history, first charted by, visit counts, last visit, tail, and **Open in Directory**.
- Add the rental-flight flow: saved rental tails, eligible date/time, closest matches first, and one-member-only claiming with taken states.
- Add shared-tail **Was this you?** claiming and **Not me** dismissal. Unattributed flights count toward chapter totals but earn no pilot patches.
- Enforce hidden-name behavior everywhere, including first-charted lines and future moments; members still see their own information.

**Done when:** owner, renter, shared-tail, already-claimed, no-match, removed-tail, and hidden-name cases all behave as specified.

## 4. Chapter journey and Lately

- Add the editable world-route strip, completed stops, current-leg progress, repeated laps, and clear shared-total wording.
- Store the actual member-launch date and include only flights on/after it in journey miles; retain older flights for chart and field history.
- Add the 30/60/90-day chapter numbers, up to three noncompetitive moments, and the greeting summarizing changes since the member’s last visit.

**Done when:** flights immediately before launch do not advance the journey, flights on launch day do, and all periods and moments update from the same retained data.

## 5. Jackets, patches, and welcome

- Implement Your jacket, Chapter jacket, member jackets, chalk outlines, hidden patches, tier stitching, dated patches, and seven-day “new” markers.
- Implement the specified starting pilot and chapter patch set, permanent award records, earning-flight descriptions, and no-retroactivity rule for later patches.
- Add the one-time welcome sequence after a first tail or first rental claim, including **On the Chart**, recent routes, added miles, and reduced-motion output.

**Done when:** focused tests cover every rule kind, tiers, hidden/expired/retired patches, anonymity, and the guarantee that awards are never removed or duplicated.

## 6. Flyboard admin

- Add officer-only patch creation, editing, retirement, built-in emblems/colors, safe rule kinds, field-list management, and the safety reminder.
- Allow only unreached journey stops to be added, removed, or reordered.
- Show nightly status, flights added, provider selection/comparison, request-limit failures, and last successful update.

**Done when:** officers can manage the feature without code changes, while passed journey stops, earned patches, and prohibited rule types remain protected.

## 7. Public view and member launch

- Extend Flyover through a sanitized public endpoint: one-color routes, fields, journey, chapter jacket, and 30-day totals only—never names, tails, field visitors, or pilot jackets.
- Run signed-in officer, regular-member, hidden-name, mobile, accessibility, and signed-out public checks.
- Set the launch date when Flyboard opens, remove the officers-only gate, add the regular member navigation entry, and advance the displayed app version using the project’s version scheme.

**Done when:** regular members receive the complete feature, the public sees only aggregate content, and journey counting starts on the actual opening day.
