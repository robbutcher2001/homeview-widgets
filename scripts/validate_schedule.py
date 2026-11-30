#!/usr/bin/env python3
"""Validate the versioned contract and calendar consistency, not PDF accuracy."""
import argparse
import json
from datetime import date, timedelta
from pathlib import Path
from jsonschema import Draft202012Validator, FormatChecker, ValidationError

ROOT = Path(__file__).resolve().parent.parent


def unique_object(pairs):
    """Do not silently discard duplicated dates or other JSON object keys."""
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f'Duplicate JSON key: {key}')
        result[key] = value
    return result


def load_schedule(path):
    return json.loads(Path(path).read_text(encoding='utf-8'), object_pairs_hook=unique_object)


def validate_schedule(schedule):
    schema = json.loads((ROOT / 'schema/calendar.schema.json').read_text(encoding='utf-8'))
    Draft202012Validator.check_schema(schema)
    Draft202012Validator(schema, format_checker=FormatChecker()).validate(schedule)

    start = date.fromisoformat(schedule['valid_from'])
    end = date.fromisoformat(schedule['valid_through'])
    if start > end:
        raise ValueError('valid_from must be <= valid_through')

    weekdays = set()
    day = start
    while True:
        if day.weekday() < 5:
            weekdays.add(day.isoformat())
        if day == end:
            break
        day += timedelta(days=1)

    exceptions = schedule['schedule_exceptions']
    no_collection = set(exceptions['no_collection'])
    weekends = set(exceptions['weekend_collection'])
    if not no_collection <= weekdays:
        raise ValueError('no_collection must contain only weekdays within calendar range')
    if not all(date.fromisoformat(d).weekday() >= 5 and
               start <= date.fromisoformat(d) <= end for d in weekends):
        raise ValueError('weekend_collection must contain weekends within calendar range')

    actual = set(schedule['coloured_dates'])
    expected = (weekdays - no_collection) | weekends
    if actual != expected:
        raise ValueError(
            f'Missing dates: {sorted(expected - actual)[:8]}; '
            f'unexpected dates: {sorted(actual - expected)[:8]}'
        )

    for field, first, last in [
        ('garden_waste_break', 'start', 'resume'),
        ('delayed_pickup_period', 'from', 'through'),
    ]:
        if field not in schedule:
            continue
        a = date.fromisoformat(schedule[field][first])
        b = date.fromisoformat(schedule[field][last])
        if a > b or (field == 'garden_waste_break' and a == b):
            raise ValueError(f'{field}: invalid period order')
        # Source periods may cross a coverage boundary, but must affect this calendar.
        if b < start or a > end or (field == 'garden_waste_break' and b == start):
            raise ValueError(f'{field}: period must overlap calendar range')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('schedule', nargs='?', type=Path, default=ROOT / 'data/calendar-b.json')
    args = parser.parse_args()
    try:
        schedule = load_schedule(args.schedule)
        validate_schedule(schedule)
    except (OSError, ValueError, ValidationError) as error:
        parser.exit(1, f'Invalid schedule: {error}\n')
    print(f"Valid: {len(schedule['coloured_dates'])} colour-marked dates "
          f"from {schedule['valid_from']} through {schedule['valid_through']}")


if __name__ == '__main__':
    main()
