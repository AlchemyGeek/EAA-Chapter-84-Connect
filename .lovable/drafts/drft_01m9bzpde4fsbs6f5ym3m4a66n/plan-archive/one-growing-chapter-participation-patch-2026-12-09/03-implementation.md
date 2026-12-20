# Implementation details

## Durable counting and milestones

- Use permanent member flight totals for the all-time participant count, so the 90-day flight-detail cleanup never reduces participation.
- Add private storage for the six participation milestones, including when and by which flight each was reached. Keep direct member access closed; return only sanitized totals and milestone dates through the existing officer-scoped jacket and patch-news readers.
- Extend chapter patch evaluation to award every newly reached threshold, including any already justified by existing history.
- Keep milestones permanent during normal retention. When a mistaken rental flight is explicitly removed, recalculate participation and remove only milestones that are no longer supported; milestones still supported by other members remain.
- Preserve the existing three-step stitching model for other patches. Many Wings uses a separate six-step milestone list rather than overloading Plain, Silver and Gold.

## Shared presentation

- Extend the shared patch data and wording helpers with optional participation progress and milestone details.
- Update the existing patch card, jacket caption and chapter banner; no additional Flyboard panel is needed.
- Keep the flat hairline styling, 44px tap targets and mobile wrapping already used on Flyboard.

## Verification

- Add rule tests for the exact thresholds **5, 10, 25, 50, 75 and 100**, next-goal wording, completed state, and chapter-only wording.
- Add integration checks for duplicate flights, example flights, unconfirmed rental candidates, historical participants after detail cleanup, and rental-removal correction.
- Exercise the patch outline, progress card and new-milestone banner as a signed-in test member at desktop and phone sizes; confirm no participant identity is exposed.
