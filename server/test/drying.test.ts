import assert from "node:assert/strict";
import { test } from "node:test";
import { dryingAdvice, HOUR_MS, type HourlyWeather } from "../src/drying.ts";
import { solarWindow } from "../src/solar.ts";

const now = Date.parse("2027-06-10T10:00:00Z");
const solar = {
  sunrise: Date.parse("2027-06-10T04:00:00Z"), sunset: Date.parse("2027-06-10T20:00:00Z"),
  cutoff: Date.parse("2027-06-10T19:00:00Z"), resumeAt: Date.parse("2027-06-11T04:00:00Z"), timeZone: "Europe/London",
};
const hours = (changes: Partial<HourlyWeather> = {}): HourlyWeather[] => Array.from({ length: 12 }, (_, i) => ({
  time: now + (i + 1) * HOUR_MS, temperatureC: 18, humidityPercent: 60, windSpeedMps: 3,
  rainProbabilityPercent: 10, precipitationMm: 0, ...changes,
}));

test("good/slow windows end at the first wet interval or sunset, formatted in the household timezone", () => {
  const rows = hours();
  rows[4]!.rainProbabilityPercent = 30;
  const good = dryingAdvice({ now, solar, rows });
  assert.equal(good.status, "good");
  assert.equal(good.message, "Good drying until 15:00"); // Wet 14:00–15:00 UTC: stop at 14:00 UTC.
  assert.equal(dryingAdvice({ now, solar, rows: hours({ temperatureC: 9 }) }).status, "slow");
  assert.equal(dryingAdvice({ now, solar, rows: hours() }).message, "Good drying until 21:00");
});

test("rain, amount, cold, humidity, strong winds and still damp air prevent a positive recommendation", () => {
  for (const [change, message] of [
    [{ rainProbabilityPercent: 30 }, "Rain risk"], [{ precipitationMm: 0.1 }, "Rain risk"],
    [{ temperatureC: 4.9 }, "Too cold for drying"], [{ humidityPercent: 85 }, "Too humid for drying"],
    [{ windSpeedMps: 10.1 }, "Too windy for drying"],
    [{ windSpeedMps: 0.9, humidityPercent: 71 }, "Too still for drying"],
  ] as const) {
    const advice = dryingAdvice({ now, solar, rows: hours(change) });
    assert.equal(advice.status, "poor");
    assert.equal(advice.message, message);
  }
});

test("requires two continuous hours and never bridges missing/invalid rainfall or forecast gaps", () => {
  const rows = hours();
  rows[1]!.precipitationMm = 1;
  assert.equal(dryingAdvice({ now, solar, rows }).message, "Not enough drying time");
  assert.equal(dryingAdvice({ now, solar, rows: hours({ precipitationMm: null }) }).status, "unavailable");
  const gapped = hours();
  gapped.splice(1, 1);
  assert.equal(dryingAdvice({ now, solar, rows: gapped }).status, "unavailable");
  assert.equal(dryingAdvice({ now, solar, rows: [] }).status, "unavailable");
  assert.equal(dryingAdvice({ now, solar, rows: hours().slice(4) }).status, "unavailable");
});

test("sunrise is inclusive, sunset minus one hour exclusive, including a 15:30 winter sunset", () => {
  const winter = { ...solar, sunrise: now, sunset: now + 5.5 * HOUR_MS, cutoff: now + 4.5 * HOUR_MS };
  assert.equal(dryingAdvice({ now: now - 1, solar: winter, rows: hours() }).status, "quiet");
  assert.equal(dryingAdvice({ now, solar: winter, rows: hours() }).status, "good");
  assert.equal(dryingAdvice({ now: winter.cutoff - 1, solar: winter, rows: hours() }).status, "poor");
  const quiet = dryingAdvice({ now: winter.cutoff, solar: winter, rows: [] });
  assert.equal(quiet.status, "quiet");
  assert.equal(quiet.message, "Drying advice resumes at sunrise");
  assert.equal(quiet.nextChangeAt, new Date(winter.resumeAt).toISOString());
  assert.equal(dryingAdvice({ now, solar: null, rows: hours() }).status, "unavailable");
});

test("a positive message expires when less than two hours remain, before the normal ten-minute validity", () => {
  const rows = hours();
  rows[2]!.rainProbabilityPercent = 50;
  const result = dryingAdvice({ now, solar, rows });
  assert.equal(result.status, "good");
  assert.equal(result.validUntil, new Date(now + 1).toISOString());
  assert.equal(dryingAdvice({ now: now + 1, solar, rows }).status, "poor");
});

test("solar calculations use the private timezone's civil day across UK DST, midnight and year boundaries", () => {
  // Public library example point, not the household coordinates.
  for (const [at, day] of [
    ["2027-03-28T00:30:00Z", "2027-03-28"], ["2027-03-28T23:30:00Z", "2027-03-29"],
    ["2027-10-30T23:30:00Z", "2027-10-31"], ["2027-10-31T23:30:00Z", "2027-10-31"],
    ["2027-12-31T23:30:00Z", "2027-12-31"],
  ] as const) {
    const result = solarWindow(Date.parse(at), 51.5, -0.1, "Europe/London");
    assert.ok(result);
    assert.equal(new Date(result.sunrise).toISOString().slice(0, 10), day);
    assert.equal(result.cutoff, result.sunset - HOUR_MS);
    assert.ok(result.resumeAt > Date.parse(at));
  }
  const winter = solarWindow(Date.parse("2026-12-21T12:00Z"), 51.5, -0.1, "Europe/London");
  assert.ok(winter);
  assert.equal(new Date(winter.cutoff).getUTCHours(), 14);
  assert.equal(solarWindow(now, 51.5, -0.1, "Invalid/Zone"), null);
  assert.equal(solarWindow(now, 90, 0, "UTC"), null);
});
