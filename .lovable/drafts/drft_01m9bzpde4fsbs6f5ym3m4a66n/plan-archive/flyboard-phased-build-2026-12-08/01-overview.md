# Flyboard: phased build

Build Flyboard as a cooperative chapter flying chart: members add a tail once, flights appear automatically, and visitors can discover who has flown to a field without rankings, messaging, or manual flight logs.

## Decisions locked in

- **Officers only during construction.** Each phase is testable in the preview; regular members receive Flyboard only in the final launch phase.
- **Chapter miles begin on member launch day.** Earlier flights can appear on the chart and in field history, but do not advance the journey.
- **Two interchangeable flight providers.** FlyItalyADSB is the initial no-approval option; OpenSky is added only after its written operational-use agreement. OpenSky requires that agreement even for nonprofits. [1](https://opensky-network.org/about/terms-of-use)
- **Free services only.** FlyItaly's Free plan provides seven days of initial flight and track history, so nightly collection will build Flyboard's own rolling 90-day history. [1](https://flyitalyadsb.com/data/api/docs/limits-and-errors/)
- **One active provider at a time.** Both can be compared on the same tails and dates, but production collection will not fetch and count both.
- **Dark, quiet map.** Use CARTO Dark Matter with visible OpenStreetMap/CARTO attribution and a nonprofit map key; CARTO currently offers a free nonprofit allowance. [3](https://carto.com/basemaps/apikey/)

## Delivery approach

Each phase ends with a working, testable slice. Phases 1 and 2 establish the foundation; phases 3–6 can use invented example flights in this draft while real provider approval and credentials are pending. Phase 7 is the only phase that changes access for regular members or the public.
