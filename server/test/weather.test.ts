import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeatherProvider } from "../src/weather.ts";

const env = { MET_OFFICE_API_KEY: "synthetic-test-key", WEATHER_LATITUDE: "0", WEATHER_LONGITUDE: "0" };
const NOW = Date.parse("2026-12-21T12:15:00Z");
const row = {
  time: "2026-12-21T13:00Z", screenTemperature: 8.5, screenRelativeHumidity: 76,
  windSpeed10m: 3.2, probOfPrecipitation: 20,
};
// Synthetic GeoJSON-shaped data, not a downloaded Met Office sample or home location.
const forecast = (rows: unknown[] = [row]) => ({
  features: [{ geometry: { coordinates: [0, 0] }, properties: { location: { name: "Synthetic" }, timeSeries: rows } }],
});

test("uses private configuration and returns only a compact, timestamped hourly forecast", async () => {
  const get = createWeatherProvider({ env, now: () => NOW, fetch: async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin + url.pathname, "https://data.hub.api.metoffice.gov.uk/sitespecific/v0/point/hourly");
    assert.equal(url.searchParams.get("latitude"), "0");
    assert.equal(url.searchParams.get("longitude"), "0");
    assert.equal(url.searchParams.get("includeLocationName"), "true");
    assert.equal(url.searchParams.get("excludeParameterMetadata"), "true");
    assert.equal(url.searchParams.has("apikey"), false);
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("apikey"), env.MET_OFFICE_API_KEY);
    assert.equal(headers.get("accept"), "application/json");
    assert.ok(init?.signal instanceof AbortSignal);
    assert.equal(init.redirect, "error");
    return Response.json(forecast([
      { ...row, time: "2026-12-21T12:00Z" }, { ...row, time: "2026-12-21T14:00Z" }, row,
    ]));
  } });
  assert.deepEqual(await get(), { status: 200, body: {
    attribution: "Powered by Met Office data", locationName: "Synthetic", fetchedAt: "2026-12-21T12:15:00.000Z",
    forecastAt: "2026-12-21T13:00:00.000Z", temperatureC: 8.5, humidityPercent: 76,
    windSpeedMps: 3.2, rainProbabilityPercent: 20,
  } });
});

test("optional location metadata is trimmed; missing or invalid names do not discard valid weather", async () => {
  for (const [location, expected] of [
    [{ name: "  Synthetic forecast site  " }, "Synthetic forecast site"],
    [undefined, null], [null, null], [[], null], [{}, null],
    [{ name: " " }, null], [{ name: 42 }, null],
  ] as const) {
    const body = { features: [{ properties: { location, timeSeries: [row] } }] };
    const get = createWeatherProvider({ env, now: () => NOW, fetch: async () => Response.json(body) });
    const result = await get();
    assert.equal(result.status, 200);
    assert.ok(result.status === 200);
    assert.equal(result.body.locationName, expected);
  }
});

test("missing, blank or invalid settings never request weather; zero coordinates are valid", async () => {
  const invalid = [
    {}, { ...env, MET_OFFICE_API_KEY: " " }, { ...env, WEATHER_LATITUDE: undefined },
    { ...env, WEATHER_LATITUDE: "" }, { ...env, WEATHER_LONGITUDE: " " },
    { ...env, WEATHER_LATITUDE: "91" }, { ...env, WEATHER_LONGITUDE: "-181" },
    { ...env, WEATHER_LATITUDE: "NaN" }, { ...env, WEATHER_LONGITUDE: "Infinity" },
  ];
  for (const settings of invalid) {
    const get = createWeatherProvider({ env: settings, fetch: async () => { assert.fail("Must not fetch"); } });
    assert.equal((await get()).status, 503);
  }
});

test("overlapping requests share one fetch and cached results refresh at 30 minutes", async () => {
  let now = NOW;
  let calls = 0;
  let resolve!: (response: Response) => void;
  const upstream = new Promise<Response>(done => { resolve = done; });
  const get = createWeatherProvider({ env, now: () => now, fetch: async () => {
    calls++;
    return calls === 1 ? upstream : Response.json(forecast([{ ...row, screenTemperature: 9 }]));
  } });
  const first = get();
  const second = get();
  assert.equal(calls, 1);
  resolve(Response.json(forecast()));
  assert.deepEqual(await first, await second);
  now += 30 * 60 * 1000 - 1;
  assert.deepEqual(await get(), await first);
  assert.equal(calls, 1);
  now++;
  const refreshed = await get();
  assert.equal(refreshed.status, 200);
  assert.equal(calls, 2);
  assert.notDeepEqual(refreshed, await first);
});

test("HTTP failures expose status without provider bodies, cache failures and recover after 30 minutes", async () => {
  for (const status of [401, 403, 429, 500]) {
    let now = NOW;
    let calls = 0;
    const get = createWeatherProvider({ env, now: () => now, fetch: async () => {
      calls++;
      return calls === 1 ? new Response("private upstream error", { status }) : Response.json(forecast());
    } });
    const failed = { status: 502, body: { error: "Met Office request failed", upstreamStatus: status } };
    assert.deepEqual(await get(), failed);
    assert.deepEqual(await get(), failed);
    assert.equal(calls, 1);
    now += 30 * 60 * 1000;
    assert.equal((await get()).status, 200);
    assert.equal(calls, 2);
  }
});

test("rejects malformed, expired or unusable forecasts without inventing zero values", async () => {
  for (const body of [
    null, {}, { features: [] }, forecast([]), forecast([null]),
    forecast([{ ...row, screenTemperature: null }]), forecast([{ ...row, screenRelativeHumidity: "76" }]),
    forecast([{ ...row, screenRelativeHumidity: 101 }]), forecast([{ ...row, windSpeed10m: -1 }]),
    forecast([{ ...row, probOfPrecipitation: undefined }]), forecast([{ ...row, probOfPrecipitation: -1 }]),
    forecast([{ ...row, time: "not a date" }]), forecast([{ ...row, time: "2026-12-21T12:00Z" }]),
    forecast([{ ...row, time: "2026-12-22T13:00Z" }]),
  ]) {
    const get = createWeatherProvider({ env, now: () => NOW, fetch: async () => Response.json(body) });
    assert.equal((await get()).status, 502);
  }
  const malformed = createWeatherProvider({ env, fetch: async () => new Response("{bad") });
  assert.equal((await malformed()).status, 502);
});

test("network failures and timeouts are generic; failed refreshes do not return old success", async () => {
  let now = NOW;
  let calls = 0;
  const get = createWeatherProvider({ env, now: () => now, fetch: async () => {
    calls++;
    if (calls === 1) return Response.json(forecast());
    throw new Error("private key and coordinates must not appear in the response");
  } });
  assert.equal((await get()).status, 200);
  now += 30 * 60 * 1000;
  assert.deepEqual(await get(), { status: 502, body: { error: "Met Office request failed" } });
  assert.equal((await get()).status, 502);
  assert.equal(calls, 2);
  const timedOut = createWeatherProvider({ env, fetch: async () => { throw new DOMException("Timed out", "TimeoutError"); } });
  assert.equal((await timedOut()).status, 502);
});
