# Drying feature

The Pi owns Met Office polling, the forecast, solar calculations and drying
heuristics. This widget module GETs only its compact `/drying` response, validates
the version/expiry/solar window and renders the advice. It never requests Met
Office or receives credentials, coordinates or the hourly series.

`provider.js` builds its URL from static `PI.host`/`PI.port` in `src/shared/config.js`,
shared with packages, memoizing one request
per execution across Bootstrap releases. Nothing is persisted on the phone.
Failures show **Drying unavailable**. A detected package skips this GET entirely. The Pi itself pauses weather
requests outside sunrise through sunset-minus-one-hour, including manual GETs.

Household shows drying from sunrise inclusive until sunset minus one hour
exclusive. Thursday bins appear from 08:00 through 23:59:59; the two items can
share the widget. With no active item outside daylight, show **Drying advice
resumes at sunrise**. Shared layouts use compact leading icons; single items
use a centred 24-point icon above separately centred text rows.

See [drying rules, contract and deployment order](../../../docs/drying.md).
