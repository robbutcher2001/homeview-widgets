# HomeView Pi server

A small Express + TypeScript HTTP server for the Pi, listening on **9002**. UniFi Protect
Alarm Manager sets a package flag; a HomeKit door-open automation can clear it.
It also offers a small Met Office forecast test through `GET /drying` when
private weather settings are supplied. No ML model, camera access or controller
login is used.
Household polls this service at the fixed URL in its package provider; see [widget setup](../README.md#enable-package-alerts-in-household).

## Run with Docker Compose

From the repository root:

```sh
if [ ! -f server/.env ]; then
  cp server/.env.example server/.env
fi
docker compose -f server/compose.yaml up --build -d
```

The environment file must exist, even for package-only deployments; leave the
weather values blank to disable weather fetching. The command above creates it
only when absent, preserving any existing private configuration.

Or, after creating `.env`, run `docker compose up --build -d` from `server/`, following the same
local-build Compose pattern as controller-proxy. The container runs as the
Node user and publishes **9002:9002**, with a restart policy.
The Node 24 Alpine image runs the TypeScript source directly; there is no
JavaScript build output or CI image publication.

```sh
docker compose -f server/compose.yaml logs -f server
docker compose -f server/compose.yaml down
```

After pulling a source update, repeat the `up --build -d` command. Bootstrap's
GitHub updater only updates widget source; it does not deploy this server.

## Private weather configuration

The selected weather provider is Met Office DataHub **Global Spot hourly**.
The eventual Pi poller will fetch forecasts every **30 minutes** (48 scheduled
requests/day), cache the data and calculate drying advice. For now, `GET /drying`
fetches a compact weather sample on demand, with a 30-minute in-memory cache.
Background polling, drying calculations and the widget display remain to implement.

Create or edit `server/.env` on the Pi, using [`.env.example`](.env.example)
as the template. Paste the API key directly from your private editor into that
file, and set the forecast latitude/longitude there. Keep the key and coordinates
out of source, screenshots, shared logs and Widget Parameters.

```dotenv
MET_OFFICE_API_KEY='paste-your-key-here'
WEATHER_LATITUDE=
WEATHER_LONGITUDE=
WEATHER_TIMEZONE=Europe/London
```

After creating the file, restrict its permissions from the repository root:

```sh
chmod 600 server/.env
```

Compose loads `server/.env` into the container environment, resolving its path
relative to `server/compose.yaml`. It uses the string form of `env_file` for
compatibility with older Compose versions. The file is required; package-only
deployments can use a copy of the template with blank weather values.
Real `.env` files are ignored by Git and excluded from the Docker build context.
After changing values, recreate the service with the normal `up --build -d`
command. Direct Node runs do not load this file automatically.

The 30-minute weather interval is separate from the widget's five-minute Pi
polling and Bootstrap's daily GitHub source checks. No forecast is requested
until the first `GET /drying`.

## Test the weather connection

After setting the private key and coordinates and redeploying, request:

```sh
curl http://YOUR-PI:9002/drying
```

A successful response contains the next hourly forecast available at fetch time,
not a weather observation or drying recommendation. Example values below are synthetic:

```json
{
  "attribution": "Powered by Met Office data",
  "locationName": "Example forecast site",
  "fetchedAt": "2026-12-21T12:15:00.000Z",
  "forecastAt": "2026-12-21T13:00:00.000Z",
  "temperatureC": 8.5,
  "humidityPercent": 76,
  "windSpeedMps": 3.2,
  "rainProbabilityPercent": 20
}
```

The request uses the Met Office [Global Spot hourly endpoint and `apikey`
header](https://github.com/MetOffice/weather_datahub_utilities/blob/main/site_specific_download/ss_download.py).
The request sets `includeLocationName=true`; `locationName` comes from
`features[0].properties.location.name` and is null if absent. It identifies the
nearest forecast site, which may have a neighbouring place name rather than the
exact location you entered; see the [Met Office location FAQ](https://datahub.metoffice.gov.uk/support/faqs).
This helps check the forecast area without exposing the configured coordinates.
The key and coordinates are neither returned nor logged. `WEATHER_TIMEZONE` is
reserved for future solar/drying rules; this test returns UTC timestamps.

Both successes and failures are cached for 30 minutes, and concurrent requests
share one upstream fetch. This is demand-driven: without a GET there are no
weather requests. Restarting clears the cache; after correcting configuration
or a subscription issue, recreate/restart the service to retry immediately.
The upstream timeout is five seconds. Missing/invalid settings return 503;
upstream/network/invalid-forecast failures return 502. HTTP failures also include
`upstreamStatus`, so a 401 or 429 can be distinguished without exposing provider
response bodies. Unavailable weather never prevents package reads or updates.
Only GET is supported; responses are `Cache-Control: no-store` for clients.

## Set or clear the flag

Use the **same POST endpoint** with a JSON boolean:

```sh
curl -X POST http://localhost:9002/package \
  -H 'Content-Type: application/json' \
  -d '{"detected":true}'

curl -X POST http://localhost:9002/package \
  -H 'Content-Type: application/json' \
  -d '{"detected":false}'
```

Use your Pi's private hostname instead of `localhost` when configuring another
device. In HomeKit's converted Shortcut or your automation bridge, use **Get
Contents of URL**, method **POST**, request body **JSON**, with a Boolean
`detected` set to false. The front-door event and automation are configured
on your devices; the server does not read HomeKit itself.

### UniFi Alarm Manager

Create an alarm for package detections on your chosen camera. Add a Custom
Webhook action and configure:

- **Delivery URL:** `http://YOUR-PI:9002/package`
- **Delivery method:** POST
- **Content:** Custom Content
- **Custom JSON body:** `{"detected":true}`

Protect supplies `Content-Type: application/json` automatically and wraps
Custom Content as a JSON string in `text`. The observed request shape is:

```json
{"alarm_id":"example-alarm","text":"{\"detected\":true}"}
```

The alarm identifier above is fictional. The server decodes `text` once, ignores
alarm metadata and applies the same Boolean validation as a direct request.
Keep `{"detected":true}` in Protect's Custom Content field. HomeKit continues
to send `{"detected":false}` directly to the same endpoint to clear the flag.

Every POST requires `Content-Type: application/json` and a valid JSON object
with a 64 KiB body limit. Boolean `detected` can be supplied directly or inside
the JSON-encoded `text` object. If top-level `detected` exists, it takes
precedence and must be valid; invalid direct values never fall back to `text`.
Malformed, recursively wrapped or non-object content and strings such as
`"false"` are rejected without changing state. A GET never changes state.
There is no URL-flag mode or raw-body parser. The temporary webhook diagnostics
have been removed; alarm bodies are not logged.

## Read the state

```sh
curl http://localhost:9002/package
```

Example response, shared by GET and successful POST:

```json
{"detected":true,"updatedAt":"2026-12-19T12:00:00.000Z"}
```

`updatedAt` is the server's UTC receipt time for the last successful update,
including repeated values. Responses use `Cache-Control: no-store`.

## v1 behaviour

- This is an **unauthenticated LAN test service**. No API key is committed. The
  widget uses a fixed Pi URL in source at the user's request.
- State starts at `false` with `updatedAt: null` **on every process/container
  restart**. There is no database, volume, automatic expiry or delivery history.
- Invalid JSON/booleans return 400, non-JSON content types 415,
  bodies above 64 KiB 413, unsupported methods 405 and unknown routes 404.
  Invalid requests leave the current state intact.
- The last completed valid POST wins. There is no event ordering,
  deduplication or reconciliation with Protect; a later detection can set true
  again after the door automation clears it.
- These flags do not guarantee a HomeView redraw. Household requests a refresh
  every five minutes, 24/7, but iOS/HomeView controls actual execution. The widget
  only reads state; authentication and persistence remain future work.

## Local development and checks

Use Node **24.12+** for native TypeScript execution and type checking:

```sh
cd server
npm ci
npm run check
npm test
npm start
```

`npm run dev` restarts on edits. Local `APP_PORT` can override 9002; Compose
explicitly uses 9002. TypeScript and Node/Express type definitions are development-only
dependencies. Express is the runtime dependency. The app follows guest-bedroom-control/server's
Express + Router structure: `src/index.ts` starts listening, `src/app.ts` configures
shared middleware and error handling, and `src/routes.ts` owns the routes and state.
A single `router.use(express.json({ limit: '64kb' }))` handles HTTP JSON parsing.
The route decodes UniFi's `text` JSON once when there is no top-level `detected`,
then validates the Boolean. Only the flag and update
time are retained; request bodies are not logged.
Node's [native TypeScript support](https://nodejs.org/download/release/v24.15.0/docs/api/typescript.html)
strips types; `npm run check` performs the separate type check without emitting
files. Keep all server code outside the Scriptable download manifest.
