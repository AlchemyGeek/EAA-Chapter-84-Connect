# OpenSky permission request

To: contact@opensky-network.org
Subject: Nonprofit operational REST API permission — EAA Chapter 84 Flyboard

Hello OpenSky team,

EAA Chapter 84 is planning Flyboard, a cooperative flying map within our chapter’s member coordination app. We would like your written permission to use the OpenSky REST API operationally under a free nonprofit arrangement, if one is available.

The proposed use is:

- Members voluntarily register their own US aircraft tail numbers. We convert these to ICAO24 addresses.
- Once nightly, we retrieve the previous day’s flights for registered aircraft, with bounded retries for missed days.
- When a member registers an aircraft, we retrieve up to 30 days of available history. Renters can request a matching aircraft/date lookup and claim a flight; rental aircraft are not polled nightly.
- We retain detailed flights and available tracks for up to 90 days. Permanent records contain only route/field visit aggregates, chapter flights/hours/miles, and cooperative achievement records.
- Signed-in members see the chapter map; members may hide their names and aircraft. A reduced public panel shows only aggregate routes and chapter totals, never member names or tail numbers.
- We do not sell the data, use it for operational flight planning, or provide a live aircraft-tracking service.

Could you confirm:

1. Whether this operational use can be approved without a paid license.
2. The permitted retention and publication of aggregate/derived data, including the public panel.
3. Daily request allowances, permitted flight/track history windows, and required attribution.
4. Any hosting/network restrictions we need to account for.

The app is https://eaa84connect.lovable.app. We will not enable OpenSky calls until written permission is granted.

Thank you,
EAA Chapter 84
