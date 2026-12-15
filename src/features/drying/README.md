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
