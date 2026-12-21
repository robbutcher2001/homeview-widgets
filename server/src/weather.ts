import { dryingAdvice, HOUR_MS, type HourlyWeather } from "./drying.ts";
import { solarWindow } from "./solar.ts";

const ENDPOINT = "https://data.hub.api.metoffice.gov.uk/sitespecific/v0/point/hourly";
export const POLL_MS = 30 * 60_000;

export type WeatherOptions = {
  env?: NodeJS.ProcessEnv;
  fetch?: typeof globalThis.fetch;
  now?: () => number;
};

type Forecast = { fetchedAt: string; locationName: string | null; rows: HourlyWeather[] };
type Failure = { status: 502 | 503; body: { error: string; upstreamStatus?: number } };
type Snapshot = { status: 200; forecast: Forecast } | Failure;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const coordinate = (value: string | undefined, limit: number): number | null => {
  if (!value?.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null;
};

const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

const parseForecast = (body: unknown, now: number): Forecast | null => {
  if (!isRecord(body) || !Array.isArray(body.features) || body.features.length !== 1) return null;
  const feature: unknown = body.features[0];
  if (!isRecord(feature) || !isRecord(feature.properties) || !Array.isArray(feature.properties.timeSeries)) return null;
  const location = feature.properties.location;
  const locationName = isRecord(location) && typeof location.name === "string" ? location.name.trim() || null : null;
  const rows: HourlyWeather[] = [];
  const seen = new Set<number>();
  for (const value of feature.properties.timeSeries) {
    if (!isRecord(value)) continue;
    const time = typeof value.time === "string" ? Date.parse(value.time) : NaN;
    if (!Number.isFinite(time) || time <= now || time > now + 49 * HOUR_MS) continue;
    if (seen.has(time)) return null;
    seen.add(time);
    if (!inRange(value.screenTemperature, -100, 70) || !inRange(value.screenRelativeHumidity, 0, 100) ||
        !inRange(value.windSpeed10m, 0, 150) || !inRange(value.probOfPrecipitation, 0, 100)) continue;
    rows.push({ time, temperatureC: value.screenTemperature, humidityPercent: value.screenRelativeHumidity,
      windSpeedMps: value.windSpeed10m, rainProbabilityPercent: value.probOfPrecipitation,
      precipitationMm: inRange(value.totalPrecipAmount, 0, 1000) ? value.totalPrecipAmount : null });
  }
  rows.sort((a, b) => a.time - b.time);
  if (!rows[0] || rows[0].time - now > HOUR_MS) return null;
  return { fetchedAt: new Date(now).toISOString(), locationName, rows };
};

// The full forecast stays on the Pi. HTTP reads recalculate advice using the clock.
export const createWeatherProvider = (options: WeatherOptions = {}) => {
  const env = options.env ?? process.env;
  const apiKey = env.MET_OFFICE_API_KEY?.trim();
  const latitude = coordinate(env.WEATHER_LATITUDE, 90);
  const longitude = coordinate(env.WEATHER_LONGITUDE, 180);
  const timeZone = env.WEATHER_TIMEZONE?.trim() || "Europe/London";
  const fetchWeather = options.fetch ?? globalThis.fetch;
  const now = options.now ?? Date.now;
  const validTimeZone = () => {
    try { new Intl.DateTimeFormat("en", { timeZone }); return true; } catch (_) { return false; }
  };
  let cached: Snapshot | undefined;
  let attemptedAt = -Infinity;
  let pending: Promise<void> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let started = false;

  const configurationFailure = (): Failure | null =>
    !apiKey || latitude === null || longitude === null || !validTimeZone()
      ? { status: 503, body: { error: "Configure valid MET_OFFICE_API_KEY, WEATHER_LATITUDE, WEATHER_LONGITUDE and WEATHER_TIMEZONE on the server" } }
      : null;
  const sunlight = (instant: number) => latitude === null || longitude === null
    ? null : solarWindow(instant, latitude, longitude, timeZone);
  const awake = (instant: number, solar: ReturnType<typeof sunlight>) =>
    !!solar && instant >= solar.sunrise && instant < solar.cutoff;

  const load = async (): Promise<Snapshot> => {
    const url = new URL(ENDPOINT);
    url.search = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude),
      excludeParameterMetadata: "true", includeLocationName: "true" }).toString();
    try {
      const response = await fetchWeather(url, {
        headers: { Accept: "application/json", apikey: apiKey! }, signal: AbortSignal.timeout(5_000), redirect: "error",
      });
      if (response.status !== 200) {
        await response.body?.cancel();
        return { status: 502, body: { error: "Met Office request failed", upstreamStatus: response.status } };
      }
      const body: unknown = await response.json();
      const forecast = parseForecast(body, now());
      return forecast ? { status: 200, forecast }
        : { status: 502, body: { error: "Met Office returned no usable hourly forecast" } };
    } catch (_) {
      // Never log upstream bodies, errors, keys or coordinates.
      return { status: 502, body: { error: "Met Office request failed" } };
    }
  };

  const refresh = async () => {
    const instant = now();
    const solar = sunlight(instant);
    if (configurationFailure() || !awake(instant, solar)) return;
    if (pending) return pending;
    if (cached && instant < attemptedAt + POLL_MS && attemptedAt >= solar!.sunrise) return;
    attemptedAt = instant;
    pending = load().then(result => { cached = result; }).finally(() => { pending = undefined; });
    return pending;
  };

  const read = async () => {
    await refresh();
    const instant = now();
    const solar = sunlight(instant);
    const failure = configurationFailure();
    if (failure || !solar) return {
      ...(failure ?? { status: 503, body: { error: "Solar times unavailable" } }),
      body: { ...(failure?.body ?? { error: "Solar times unavailable" }), drying: dryingAdvice({ rows: [], now: instant, solar }) },
    };
    // Quiet reads never trigger weather traffic or expose an overnight stale forecast.
    if (!awake(instant, solar)) return { status: 200, body: {
      attribution: "Powered by Met Office data", locationName: cached?.status === 200 ? cached.forecast.locationName : null,
      fetchedAt: cached?.status === 200 ? cached.forecast.fetchedAt : null,
      forecastAt: null, temperatureC: null, humidityPercent: null, windSpeedMps: null, rainProbabilityPercent: null,
      drying: dryingAdvice({ rows: [], now: instant, solar }),
    } };
    const snapshot: Snapshot = cached ?? { status: 503, body: { error: "Weather update pending" } };
    const rows = snapshot.status === 200 ? snapshot.forecast.rows : [];
    const drying = dryingAdvice({ rows, now: instant, solar });
    if (snapshot.status !== 200) return { ...snapshot, body: { ...snapshot.body, drying } };
    const row = rows.find(value => value.time > instant && value.time - instant <= HOUR_MS);
    if (!row || instant - Date.parse(snapshot.forecast.fetchedAt) >= HOUR_MS) {
      return { status: 502, body: { error: "Met Office forecast expired", drying: dryingAdvice({ rows: [], now: instant, solar }) } };
    }
    return { status: 200, body: {
      attribution: "Powered by Met Office data", locationName: snapshot.forecast.locationName,
      fetchedAt: snapshot.forecast.fetchedAt, forecastAt: new Date(row.time).toISOString(),
      temperatureC: row.temperatureC, humidityPercent: row.humidityPercent,
      windSpeedMps: row.windSpeedMps, rainProbabilityPercent: row.rainProbabilityPercent, drying,
    } };
  };

  const scheduleNext = () => {
    if (!started) return;
    if (timer) clearTimeout(timer);
    const instant = now();
    const solar = sunlight(instant);
    const next = configurationFailure() || !solar ? instant + POLL_MS
      : awake(instant, solar) ? Math.min(attemptedAt + POLL_MS, solar.cutoff) : solar.resumeAt;
    timer = setTimeout(async () => {
      timer = undefined;
      await refresh();
      scheduleNext();
    }, Math.max(1, next - instant));
    timer.unref?.();
  };
  const start = async () => {
    if (started) return;
    started = true;
    await refresh();
    scheduleNext();
  };
  const stop = () => { started = false; if (timer) clearTimeout(timer); timer = undefined; };
  return Object.assign(read, { start, stop });
};

export type WeatherProvider = ReturnType<typeof createWeatherProvider>;
