# Drying advice v1

The Pi requests Met Office DataHub Global Spot hourly forecasts at startup
only within the drying display window, then every 30 minutes while active.
Polling pauses at sunset minus one hour and resumes with a fresh request at
sunrise. Overnight startup and manual GETs do not request weather. The scheduler
targets solar boundaries directly, including across DST and year changes.
Failed daytime attempts wait for the same interval, and concurrent HTTP reads
share an in-flight request. There is no weather timer on the phone.
The forecast stays in Pi memory; restarting clears it. A failed refresh discards
the previous positive recommendation rather than presenting it as current.

Private `MET_OFFICE_API_KEY`, `WEATHER_LATITUDE`, `WEATHER_LONGITUDE` and
`WEATHER_TIMEZONE` belong in `server/.env`. The timezone defaults to Europe/London;
it drives solar dates and the displayed advice clock, independently of the Pi's
system timezone. SunCalc calculates date-appropriate sunrise/sunset locally,
without another API call. Polar or invalid solar data produces unavailable advice.

## Initial heuristics

These are adjustable household rules, not a prediction that every load will be
fully dry by a particular time. Rain, airflow, humidity and temperature all
matter; see [Royal Meteorological Society guidance](https://www.rmets.org/metmatters/ten-ways-dry-laundry-outside-all-year-round).
The numerical thresholds below are this project's initial choices.

| Condition, in priority order | Result |
| --- | --- |
| Rain probability ≥30% or hourly precipitation ≥0.1 mm | Rain risk |
| Temperature <5°C | Too cold for drying |
| Humidity ≥85% | Too humid for drying |
| Wind >10 m/s | Too windy for drying |
| Wind <1 m/s and humidity >70% | Too still for drying |
| Temperature ≥12°C, humidity ≤70%, wind ≥1.5 m/s, passing all checks above | Good drying |
| Remaining conditions passing the rejection checks | Slow drying |

A positive message requires at least **two continuous hours** from now. The
window stops at the first unsuitable forecast hour or sunset. Its quality is
the weakest hour in that window. Missing rain amounts, missing fields and gaps
are unknown, never zero rain or an assumed continuation. Rain totals describe
the hour ending at the forecast timestamp; an unsuitable hour ending at 15:00
stops the window at 14:00. Temperature/humidity/wind use the hourly forecast
values as approximations over those intervals.

The widget offers advice only from sunrise inclusive until sunset minus one hour
exclusive. This display cutoff is distinct from a drying window that can extend
to sunset. For example, a 15:30 sunset hides advice at 14:30. If there are fewer
than two usable hours before a known weather/daylight stop, show **Not enough
drying time**. Insufficient forecast coverage instead shows **Drying unavailable**.

## GET /drying contract

During the active window, the original compact weather fields, attribution and
optional forecast-site `locationName` remain available for checking the connection.
Outside it, the endpoint returns HTTP 200 with quiet advice and null forecast
time/values, without a Met Office request. The last successful location/fetch
time may be retained; both are null after a cold overnight startup. No coordinates,
key or full forecast is returned. The response adds `drying`:

| Field | Meaning |
| --- | --- |
| `schemaVersion` | `1` |
| `status` | `good`, `slow`, `poor`, `quiet` or `unavailable` |
| `message` | Compact advice; e.g. `Good drying until 15:00` |
| `sunrise`, `sunset`, `cutoff` | UTC ISO instants, null if solar data unavailable |
| `nextChangeAt` | Next solar/advice boundary, or null if unknown |
| `validUntil` | UTC ISO expiry, at most ten minutes after generation and capped at the next boundary |

Each read recalculates advice using the current clock, not only when weather is
downloaded. Positive advice expires as soon as fewer than two hours remain.
HTTP 503 means invalid/missing provider configuration; HTTP 502 means an upstream,
invalid or expired forecast. Errors include a validated unavailable/quiet drying
state: known solar data can still produce the quiet fallback outside the window.
Neither an upstream error body nor a private URL is logged or returned.

## Household composition

- A confirmed package takes over 24/7. Skip the widget's drying GET during takeover;
  the Pi continues polling independently during its active solar window.
- Both providers derive their URLs from static `PI.host` and `PI.port` in
  `src/shared/config.js`; no phone parameter is required.
- Otherwise, GET the Pi's `/drying` endpoint once per execution (shared across
  cached/candidate source renders). No weather state is saved on the phone.
- Bins appear Thursday 08:00 through Thursday 23:59:59 in phone local time.
  The existing Friday selection, holiday warnings and expired-data behavior stay intact.
- Active bins and advice share compact leading icons. A single item centres its
  24-point icon above the text. Poor/unavailable states use explicit amber wording;
  good/slow advice is green.
- Outside the solar window, render **Drying advice** / **resumes at sunrise**
  on two equal-sized rows. Show this only if no
  bins or package warning already occupies the widget. A package lookup failure
  remains visible and can accompany bins/advice.
- Request refresh within five minutes, sooner at Thursday 08:00, local midnight
  or a supplied solar/advice boundary. iOS/HomeView controls actual execution.

Deploy the server before updating the widget source. An older `/drying` endpoint
without the new contract shows **Drying unavailable** rather than breaking the
widget/source update. Use the existing `household` parameter; Bootstrap itself
needs no changes. This implementation still needs device layout and real-world
advice checks; simulated transitions do not prove HomeView refresh timing.
