"""Contract regressions; synthetic dates are fixtures, not future council schedules."""
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from jsonschema import ValidationError

from scripts.validate_schedule import ROOT, load_schedule, validate_schedule


class CalendarContractTests(unittest.TestCase):
    def setUp(self):
        self.schedule = load_schedule(ROOT / 'data/calendar-b.json')

    def reject(self, schedule):
        with self.assertRaises((ValueError, ValidationError)):
            validate_schedule(schedule)

    def test_current_transcription_conforms(self):
        validate_schedule(self.schedule)

    def test_same_contract_accepts_next_year_and_leap_day(self):
        schedule = self.schedule
        schedule['valid_from'] = '2028-02-28'
        schedule['valid_through'] = '2028-03-03'
        schedule['coloured_dates'] = {
            '2028-02-28': 'green', '2028-02-29': 'blue',
            '2028-03-01': 'green', '2028-03-02': 'blue', '2028-03-03': 'green',
        }
        schedule['schedule_exceptions'] = {'no_collection': [], 'weekend_collection': []}
        del schedule['garden_waste_break']
        del schedule['delayed_pickup_period']
        del schedule['warning']
        validate_schedule(schedule)

    def test_services_have_fixed_meaning_but_no_array_order(self):
        self.schedule['types']['green'].reverse()
        validate_schedule(self.schedule)
        for services in (['refuse'], ['food'] * 4,
                         ['refuse', 'recycling', 'food', 'glass']):
            schedule = copy.deepcopy(self.schedule)
            schedule['types']['green'] = services
            self.reject(schedule)

    def test_schema_rejects_unsupported_shapes(self):
        for field, value in (
            ('schema_version', 2), ('calendar', 'Calendar A'),
            ('valid_from', '2026-2-01'), ('types', None),
            ('coloured_dates', {}), ('schedule_exceptions', {}),
            ('unexpected', True),
        ):
            with self.subTest(field=field):
                schedule = copy.deepcopy(self.schedule)
                schedule[field] = value
                self.reject(schedule)

    def test_every_required_field_is_required(self):
        for field in ('schema_version', 'calendar', 'valid_from', 'valid_through',
                      'types', 'coloured_dates', 'schedule_exceptions'):
            with self.subTest(field=field):
                schedule = copy.deepcopy(self.schedule)
                del schedule[field]
                self.reject(schedule)

    def test_impossible_date_keys_and_invalid_colours(self):
        for key, colour in (('2027-02-29', 'blue'), ('2027-13-01', 'green'),
                            ('2027-01-11', 'red')):
            schedule = copy.deepcopy(self.schedule)
            schedule['coloured_dates'][key] = colour
            self.reject(schedule)

    def test_missing_unexpected_and_no_collection_dates(self):
        del self.schedule['coloured_dates']['2027-01-11']
        self.reject(self.schedule)
        for key in ('2027-01-10', '2026-12-25', '2027-12-01'):
            schedule = load_schedule(ROOT / 'data/calendar-b.json')
            schedule['coloured_dates'][key] = 'green'
            self.reject(schedule)

    def test_exceptions_must_match_coverage_and_weekday_kind(self):
        for field, dates in (
            ('no_collection', ['2026-12-25', '2026-12-25']),
            ('no_collection', ['2027-01-02']),
            ('no_collection', ['2027-12-01']),
            ('weekend_collection', ['2027-01-11']),
            ('weekend_collection', ['2027-12-04']),
            ('weekend_collection', ['2027-01-02']),  # missing explicit 9 January
        ):
            with self.subTest(field=field, dates=dates):
                schedule = copy.deepcopy(self.schedule)
                schedule['schedule_exceptions'][field] = dates
                self.reject(schedule)

    def test_periods_and_coverage_must_be_ordered_and_relevant(self):
        self.schedule['valid_through'] = '2026-11-30'
        self.reject(self.schedule)
        for field, first, last in (
            ('garden_waste_break', 'start', 'resume'),
            ('delayed_pickup_period', 'from', 'through'),
        ):
            for a, b in (('2027-01-09', '2026-12-25'),
                         ('2028-01-01', '2028-01-15')):
                schedule = load_schedule(ROOT / 'data/calendar-b.json')
                schedule[field] = {first: a, last: b}
                self.reject(schedule)

    def test_source_period_can_cross_coverage_boundary(self):
        self.schedule['delayed_pickup_period']['from'] = '2026-11-30'
        validate_schedule(self.schedule)

    def test_garden_resume_is_exclusive_and_delay_through_is_inclusive(self):
        self.schedule['garden_waste_break'] = {'start': '2026-12-01', 'resume': '2026-12-01'}
        self.reject(self.schedule)
        del self.schedule['garden_waste_break']
        self.schedule['delayed_pickup_period'] = {'from': '2026-12-01', 'through': '2026-12-01'}
        validate_schedule(self.schedule)

    def test_duplicate_json_keys_rejected_before_parsing_loses_them(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'duplicate.json'
            path.write_text('{"coloured_dates":{"2027-01-11":"green","2027-01-11":"blue"}}')
            with self.assertRaisesRegex(ValueError, 'Duplicate JSON key: 2027-01-11'):
                load_schedule(path)

    def test_cli_accepts_an_explicit_candidate_file(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'candidate.json'
            for valid in (True, False):
                if not valid:
                    del self.schedule['coloured_dates']['2027-01-11']
                path.write_text(json.dumps(self.schedule))
                # Optimised Python must not disable semantic validation.
                result = subprocess.run(
                    [sys.executable, '-O', str(ROOT / 'scripts/validate_schedule.py'), str(path)],
                    capture_output=True, text=True,
                )
                self.assertEqual(result.returncode, 0 if valid else 1, result.stderr)
                self.assertIn('Valid:' if valid else 'Missing dates:', result.stdout + result.stderr)


if __name__ == '__main__':
    unittest.main()
