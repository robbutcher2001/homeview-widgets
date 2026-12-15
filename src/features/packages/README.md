# Package feature (planned)

Reserved for the package display and its data adapter. No runtime code, polling
or placeholder alert is enabled yet.

The planned feature consumes authenticated package state from the Pi service.
An active package takes over the Household widget; calendar and trains stay
visible in their separate widget. Alerts are eligible **24/7**, including
through midnight and outside the drying window. Detection, clearing,
persistence and stale/unknown state
need an explicit contract before implementation. See [the design](../../../docs/design.md).
Do not put camera URLs, private endpoints or credentials in this public folder.
