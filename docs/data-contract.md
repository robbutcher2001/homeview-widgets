# Calendar JSON contract, version 1

[`schema/calendar.schema.json`](../schema/calendar.schema.json) is the JSON Schema
2020-12 contract for the PDF parser's output. It contains no fixed year, coverage
duration, or assumed alternating pattern. The 2027/2028 PDF should produce the
same fields with its own explicit dates. Keep the runtime filename
`data/calendar.json` stable so installed widgets find the replacement.

## Fields and meaning

| Field | Meaning |
| --- | --- |
| `schema_version` | Required integer `1`. Unsupported versions are rejected. |
| `calendar` | Required label ending in `Calendar B`; identifies the correct council calendar. |
| `valid_from`, `valid_through` | Required `YYYY-MM-DD` dates; both boundaries inclusive. |
| `types.green` | Exactly `refuse`, `recycling`, `food`, `paper`, in any order. |
| `types.blue` | Exactly `food`, `paper`, `garden_waste_paid_members_only`, in any order. |
| `coloured_dates` | Required nonempty object mapping actual PDF colour-marked dates to `green` or `blue`. |
| `schedule_exceptions.no_collection` | Required array of explicit weekdays omitted from colour coverage; empty if none. |
| `schedule_exceptions.weekend_collection` | Required array of explicit coloured weekend dates; empty if none. |
| `warning` | Optional nonempty source warning/clarification. |
| `garden_waste_break` | Optional `{ "start": "YYYY-MM-DD", "resume": "YYYY-MM-DD" }`. Start included; resume excluded. |
| `delayed_pickup_period` | Optional `{ "from": "YYYY-MM-DD", "through": "YYYY-MM-DD" }`. Both boundaries included. |

Unknown properties, invalid colours, unknown services and duplicate array entries
are rejected. The service sets have fixed meanings because the current renderer
uses those meanings. If a future council document changes them, review the
renderer and contract together rather than silently assigning new services.

These are local calendar days, without a time or UTC offset. The renderer should
parse components as local dates, using noon to avoid midnight/DST issues. A
colour-marked date in a disruption window does not assure a household pickup on
that date. Weekend entries do not map a resident's normal weekday to a replacement
date. The renderer shows a Thursday-night put-out reminder without a Friday date
row. It still uses this household's Friday collection entries internally and
selects Friday's colour, never Thursday's. Thursday counts until its local day
ends; Friday advances to the next put-out week. UI accent colours do not alter
the PDF's `green`/`blue` pattern meanings.
Household settings are separate from this year-independent data contract.
The garden service identifier preserves the council's membership condition;
this household has confirmed membership, so the renderer needs no subscription
setting. It shows garden waste when due, or a pause notice within the annual break.

## Validation

Use Python 3.10 or newer. From the repository root:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install 'jsonschema>=4.20,<5'
.venv/bin/python scripts/validate_schedule.py
.venv/bin/python -m unittest discover -s tests -v
node scripts/check_javascript.cjs
TZ=Europe/London node --test tests/*.test.cjs
```

To validate a future parser result before replacing the production file:

```sh
.venv/bin/python scripts/validate_schedule.py /path/to/candidate-calendar.json
```

The validator enables `FormatChecker`: in JSON Schema 2020-12, `format: date`
alone does not require every validator to reject impossible dates. It also
rejects duplicate JSON object keys before they can be silently overwritten.

Beyond schema shape it checks:

- Coverage starts on or before its end.
- Every weekday in coverage has exactly one colour, except `no_collection` dates.
- Every declared weekend collection has a colour; other weekend dates are absent.
- All exception dates are in coverage and have the correct weekday/weekend kind.
- Delay periods are ordered; garden breaks have `start < resume`.
- Periods overlap coverage. They can extend across coverage boundaries when the
  source explicitly describes a longer period.

Tests include a synthetic February/March 2028 fixture with leap day. That fixture
checks year independence; it is not a council schedule. CI runs the validator,
contract tests, mocked renderer checks and JavaScript syntax checks on relevant
PRs and main-branch pushes. Renderer checks cover fixed Friday selection without
parameters, calendar-day countdowns across DST changes, relative Thursday-night
reminders, month/year boundaries, annual pauses, holiday
warnings, exhausted calendars, service lists and removal of the title/icon for the train test. They do not verify
actual Scriptable layout or device compatibility.

## Annual PDF workflow

The current data was transcribed from the supplied Reigate & Banstead Borough
Council PDF, “2027 Recycling and refuse collection dates Calendar B” (original
filename `2027_bin_calendar_B.final.pdf`), covering 1 December 2026 to 30 November
2027. Source PDFs are kept outside the repository and are not downloaded by the
widget. Obtain the relevant source PDF separately when reviewing calendar changes.

1. Obtain the correct Calendar B PDF and check its printed coverage and legend.
2. Transcribe explicit colour marks and source exception periods. Do not calculate
   an alternating pattern or carry last year's holiday rules forward.
3. Validate the result, then put it at `data/calendar.json` in a PR.
4. Review every coloured date and the notes visually against the PDF, then merge
   after CI passes. Validation cannot detect a plausible but incorrectly copied colour.
5. Installed bootstraps fetch the new JSON at a later successful update check.

Version 1 represents one garden break and one delay window. If a future source
requires several windows or another exception representation, coordinate schema,
validator, renderer, bootstrap and tests before publishing it. A schema file in
GitHub does not automatically upgrade the installed bootstrap's validation logic.
