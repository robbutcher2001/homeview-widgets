# Train feature (direct NRE test)

- `config.js` validates one or two private routes (`AAA,BBB` is a fictional example),
  saving them in Scriptable local documents so app previews can reuse it. The app
  accepts `calendar-trains|AAA,BBB` or `calendar-trains|AAA,BBB|CCC,DDD` as the
  Widget Parameter; examples are fictional. Duplicate routes are rejected. The simple
  `calendar-trains` selector reuses the saved route list (including old single-route settings). Plain route-only, JSON
  and retired view parameters are rejected before providers are invoked.
  Missing/invalid configuration shows **Set train route** without an NRE request.
- `model.js` builds the request and selects the next eligible direct train from
  the returned journeys. It handles scheduled/live times, delays, cancellations,
  no results and unknown status independently of Scriptable UI APIs.
- `provider.js` POSTs the privately configured route to the public journey-planner
  endpoint using the current UTC time. It caches responses and failures locally
  for 15 minutes per route, shared across source releases. The version 2 cache
  holds route-keyed entries and also reads the old single-route cache. Failed refreshes show unavailable
  rather than keeping an expired on-time claim.
- `render.js` draws two compact lines per route: `12:45 AAA → BBB`, then
  `Cancelled`. Unavailable/no-service results keep the route visible.

This temporary provider will eventually be replaced by a Pi endpoint. It sends
station codes and request time to NRE without credentials or camera data. There
are no default station codes. Real routes, station names, private settings and
credentials must stay outside public source, docs and test fixtures. The local
settings/cache filenames are ignored by Git; reordering or switching routes reuses only matching fresh cache entries.

Lookups run only from 06:00 inclusive until 22:00 exclusive, in the phone's local
timezone, including manual app runs. Overnight one shared message reads **Train updates resume at
06:00**, with no NRE request or cached departure display. The app requests
15-minute refreshes during the window, capped at closing time; overnight it asks
for midnight (to update bin reminders), then 06:00. Calendar times handle DST.
iOS controls actual execution. Daytime manual runs respect the 15-minute cache. Displayed times use the phone's
local timezone, intended for UK use. The Household view never invokes this provider.
The remaining package/drying priority policy is not active yet.

`tests/fixtures/nre-journeys.json` contains a synthetic response using fictional
station codes and sample times, following the NRE response shape. It exercises a
live departure time and a cancelled service; it is not current travel information.
