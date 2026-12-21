# Drying feature (planned)

Reserved for drying-window assessment and a compact recommendation row. No weather
requests or placeholder recommendations are enabled in the widget yet.

The planned estimate uses rain probability/amount, humidity, temperature, wind
and daylight/solar input. Met Office DataHub **Global Spot hourly** has been
chosen. The Pi will fetch it every **30 minutes**, cache the forecast and build
the drying status; the widget will only poll the Pi for that small result.
Private API credentials and coordinates belong in `server/.env`; its template
and Compose wiring are prepared. The Pi's `GET /drying` test endpoint now returns
a compact Met Office hourly sample with an on-demand 30-minute cache; it does
not assess drying suitability yet. Background polling, solar calculations,
suitability thresholds and the widget renderer remain to implement and test.

The two-widget design places drying advice in Household, alongside bins from
08:00–23:59 on Thursdays. Drying advice is eligible from local sunrise inclusive
until one hour before local sunset exclusive; hide it at the cutoff. For a
15:30 sunset the cutoff is 14:30. This does not change the independent train
window. Outside the drying window, with no active bins/package, the working
fallback is **Drying advice resumes at sunrise**. See [the design](../../../docs/design.md).

Layout depends on visible status items, not text-line count. With bins alongside,
use a 12-point leading icon, 4-point gap, first-line alignment and zero added left
padding. Drying alone (or its quiet fallback) uses a 24-point icon above centred
text with a 10-point gap and normal horizontal padding, matching bins-only.
These styles are recorded in the SVG; no live weather or placeholder data is enabled.
