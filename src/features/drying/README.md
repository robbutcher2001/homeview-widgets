# Drying feature (planned)

Reserved for drying-window assessment and a compact recommendation row. No weather
requests or placeholder recommendations are enabled yet.

The planned estimate uses rain probability/amount, humidity, temperature, wind
and daylight/solar input. Provider choice, private household location and
weather suitability thresholds remain to be agreed and tested.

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
