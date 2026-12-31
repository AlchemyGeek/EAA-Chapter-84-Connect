- [x] Add safe placeholder-EAA reconciliation to import preview and application, with regression tests.
- [x] Preserve Jake's chapter history and remove his duplicate EAA 0 roster record.
- [x] Deploy and verify import matching and Jake's remaining record.
- [x] Update and test December renewal reminders and lifetime/prepaid exemptions.
- [x] Verify the signed-in renewal banner and status display.- [x] Structured Ratings picker, chips, search assist, convert 24 records, v26.11.05.
- [x] Qualification tags: match edit-form font size, allow multi-select in directory search.
- [x] Directory qualification filter reads as a filter: labeled panel, selected count, "X of Y members".
- [x] Add Membership Statistics years with December 1 rollover and frozen historical snapshots.
- [x] Keep the prior statistics year live through December 31 and freeze it January 1.
- [x] Make statistics calendar-year based, including December renewals and new members.
- [x] Add and verify an All Officers audience in Email List Builder.
- [x] Move all chapter records with a member when their roster number changes (one database step).
- [x] Keep the roster payment note in step with payment corrections and removals.
- [x] Share the Last Synced checkpoint across officers and use it for the Import warning.
- [x] Statistics open on the year in progress through December; the upcoming year shows live starting figures from December 1, every year.
- [ ] Deleted payment: restore expiration date and standing too? Waiting on the owner's answer (currently left unchanged).

- [x] Flyboard 1: officer-only dark chart, airport search, and member aircraft/privacy settings.
- [x] Flyboard 2 foundation: live FlyItaly collection, safe route reads, duplicate protection, 90-day cleanup, permanent totals, and provider readiness checks.
- [ ] Flyboard 2 remaining: nightly batching/retries and provider comparison; OpenSky connector waits for written permission and credentials.
- [x] Current Flyboard step: show recorded paths, including local flights, with optional dashed example routes hidden by default; verify desktop/mobile and live manual update.
- [x] Nightly collection at 09:34 UTC (owned aircraft, last 3 days, one aircraft failing does not stop the rest); first scheduled run verified.
- [x] Flyboard 3: private all-time field visitors, saved rental tails and date/time matching, single-flight claims, shared-tail suggestions and dismissals; signed-in desktop/mobile checks and security tests.
- [x] Flyboard 4: permanent recorded-flight chapter journey, 30/60/90-day Lately totals, private recent moments, and visit greetings; signed-in desktop/mobile checks passed.
- [x] Flyboard 5: pilot/chapter jackets, 19 pilot and chapter starting patches, plain/silver/gold stitching, member jackets from visitor names, greeting patch news, and one-time welcome; rule, privacy and signed-in desktop/mobile checks passed.
- [ ] Flyboard 6: officer patch, journey, provider, and sync administration.
- [ ] Flyboard 7: sanitized Flyover panel, member launch, full verification, and version advance.
- [x] Fix rental-only aircraft collection; verified N5512E December 6 search at 4:20 PM Pacific returns the provider-recorded 4:34 PM PAE round trip first; 15 targeted tests pass.
- [x] Add map controls to fit currently shown flights and focus on Washington; verified real routes, shown examples, 44px controls, and no overflow on desktop and mobile.
- [x] Remove Replay and count existing and future recorded flights toward permanent Chapter miles immediately, excluding examples; verified 879 nm on desktop/mobile, retention and duplicate safety, and all 59 Flyboard tests with separate fixture accounts.
- [x] Rental flight removal: members remove their own, officers remove others' (hidden members unnamed); undoes history, visits, routes, Chapter miles and patches only that flight earned; tests and signed-in desktop/mobile checks passed.

- [x] Frame Flyboard below-map sections with tinted headings, dismissible airport details and separate officer maintenance; verified signed-in desktop/mobile.
- [x] Show the latest five rental flights with Show more for earlier flights; five tests passed, signed-in real list and larger-response expansion verified on desktop/mobile.
- [x] Add an off-by-default My flights only chart toggle; four rule tests and signed-in desktop/mobile filtering, counts and restoration checks passed.
- [x] Celebrate new patches: one-time pop-up for a member's own new patch, dismissible chapter banner above the chart, and a tap-to-open card on every patch; wording tests and signed-in desktop/mobile checks passed.
- [x] Add the Many Wings chapter patch: all-time unique participants, milestones at 5/10/25/50/75/100, collector-card progress, chapter celebrations and rental-removal correction; 23 wording tests, 23 integration tests and signed-in desktop/mobile checks passed.

- [x] Organize Flyboard into four task tabs, elevate airport advice, and open a prepared Hangar Talk question; signed-in desktop/mobile checks passed.
- [x] Add map interaction hints and a short welcome banner with a saved personal dismissal; desktop/mobile checks and two dismissal tests passed (browser persistence used a simulated saved preference; real preferences unchanged).
- [x] Replace welcome labels with advice/aircraft action paths and place map hints below both maps; desktop/mobile actions and dismissal checks passed.

- [x] Give welcome banner four informative cards without action buttons; matching Flight chart, Badges & jackets, Aircraft & logging, Ask a member order verified on desktop/mobile; dismissal tests passed.

- [x] Connect Flyboard chart and Lately with 7/30/60/90-day filtering, personal scope, and permanent all-time stats; 20 regression tests, rollback-only database checks, and real desktop/mobile route/count/reload checks passed.

- [x] Show all-time visited airports only in Ask a member, with visible member-count dots; 15 tests, rollback-only access/count checks, and desktop/tablet/phone interaction passed.

- [x] Replace lifetime journey-stop patches with one permanent distance badge per calendar year, starting 2027; rollback-only database checks passed.
- [x] Reset Chapter miles annually; verify year boundaries, retention, rental corrections, 40 rule tests and desktop/mobile display (future-year browser response simulated).

- [x] Profile revamp: hero picture banner (chosen, else first photo), other photos only, Set as hero in Member Photos, earned Flyboard badges at the end for officers and self; rule tests, rollback-only database checks and desktop/phone checks passed.
- [x] Let members explicitly remove the hero banner without deleting photos, persist that choice, and restore through Restore or Set as hero; six rule tests, rollback-only database checks and simulated-save desktop/phone checks passed.
- [x] Add directory aircraft filters for owners, builders and active projects; any selected aircraft choice may match, privacy is respected, and six rule tests plus signed-in desktop/phone checks passed.

- [x] Add guided profile completion under the membership box, email-sufficient contact, private 30-day reminders and permanent opt-out; visible defaults, opt-outs, eight rule tests, rollback-only access checks and desktop/phone checks passed.
- [x] Add an admin-only read-only preview of the profile-completion card and guided steps inside "View as Member"; signed-in checks confirmed no reminder record and no member details changed.
