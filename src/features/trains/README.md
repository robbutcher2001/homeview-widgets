# Train feature (direct NRE test)

- `config.js` validates a private Widget Parameter (`AAA,BBB` is a fictional
  example), saving it in Scriptable local documents so app previews can reuse it.
  Missing/invalid configuration shows **Set train route** without an NRE request.
- `model.js` builds the request and selects the next eligible direct train from
  the returned journeys. It handles scheduled/live times, delays, cancellations,
  no results and unknown status independently of Scriptable UI APIs.
- `provider.js` POSTs the privately configured route to the public journey-planner
  endpoint using the current UTC time. It caches responses and failures locally
  for 15 minutes, shared across source releases. Failed refreshes show unavailable
  rather than keeping an expired on-time claim.
- `render.js` draws one compact row, such as `22:45 BBB · Cancelled`.

This temporary provider will eventually be replaced by a Pi endpoint. It sends
station codes and request time to NRE without credentials or camera data. There
are no default station codes. Real routes, station names, private settings and
credentials must stay outside public source, docs and test fixtures. The local
settings/cache filenames are ignored by Git; route changes invalidate the cache.

The app requests a 15-minute refresh; iOS controls when it executes. Manual app
runs still respect the 15-minute train cache. The `Update: HH:mm` footer records
widget render time, including failed requests. Displayed times use the phone's
local timezone, intended for UK use. The remaining package/drying priority policy
is not active yet.

`tests/fixtures/nre-journeys.json` contains a synthetic response using fictional
station codes and sample times, following the NRE response shape. It exercises a
live departure time and a cancelled service; it is not current travel information.
