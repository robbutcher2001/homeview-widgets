# Package feature (planned)

Reserved for the package display and its data adapter. No runtime code, polling
or placeholder alert is enabled yet.

The planned widget feature will consume state from the [Pi server](../../../server/README.md).
The unauthenticated LAN test server now accepts package-set/clear webhooks on
port 9002; this folder still has no polling or live package renderer.
Authentication, persistence and a widget-side connection contract remain to design.
An active package takes over the Household widget; calendar and trains stay
visible in their separate widget. Alerts are eligible **24/7**, including
through midnight and outside the drying window. UniFi Alarm Manager can set the server flag, and a HomeKit door-open automation
can clear it using the same POST endpoint. The user configures those automations;
the widget is not yet connected. State resets false on server restart;
persistence and stale/unknown widget behaviour remain future work. Its standalone layout uses a
24-point parcel icon above horizontally centred text with a 10-point gap,
matching bins-only Household. Wrapped copy remains one status item. See [the design](../../../docs/design.md).
Do not put camera URLs, private endpoints or credentials in this public folder.
