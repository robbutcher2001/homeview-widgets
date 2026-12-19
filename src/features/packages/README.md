# Package feature

Household reads the [Pi package-state server](../../../server/README.md) at the
fixed `ENDPOINT` constant in [provider.js](provider.js). The user explicitly
requested hardcoding this LAN URL to simplify HomeView setup. The only Widget
Parameter is `household`; there is no endpoint parameter, parser or settings
file. Change the constant and publish a source update if the Pi address changes.

`provider.js` sends only GET, with a five-second idle timeout and no-cache
request header. It validates HTTP 200 and the JSON contract: Boolean `detected`,
and `updatedAt` either a UTC ISO timestamp emitted by the server or null for
the initial false state. Null timestamps cannot accompany true. The last-update
time is an event timestamp, not an expiry: a true flag can remain active for days.

Each script execution performs a fresh lookup. A per-execution promise map in
Bootstrap's shared context avoids duplicate GETs across cached/candidate renders
and is keyed by endpoint. It includes failed lookups, resets on the next script
execution and is never written to disk. HTTP/JSON/network errors produce unknown
state, never false; private URLs and responses are not logged.

`src/views/household.js` owns priority and refresh:

- True takes over the entire Household slot **24/7**, without reading bin data.
  `render.js` draws **Package** and **outside!** as separate centred amber rows,
  under a centred 24-point `shippingbox` symbol with a 10-point gap.
- False restores the existing centred bins-only display.
- Unknown shows **Packages unavailable** alongside bins. Each item gets a
  compact 12-point icon/4-point gap, aligned with the first line, left-aligned
  text and zero added left widget padding.
- Household requests refresh in five minutes, capped at local midnight for
  bin rollover. This applies day and night, including failures.

Calendar + trains never calls this provider.
The widget does not POST, clear the state, access cameras or configure automations.
The server is currently an unauthenticated LAN test service and resets false
on restart. It must be reachable from the device; away from the LAN without a
private VPN, expect the unavailable state. iOS/HomeView schedules actual runs;
neither webhooks nor the five-minute refresh request guarantee an immediate redraw.
On-device permission, layout and refresh testing remain outstanding.

Thursday-only bin visibility and drying advice are separate future work. The
fixed package endpoint is the explicitly approved source configuration; camera
URLs, coordinates, credentials and actual train routes remain private.
