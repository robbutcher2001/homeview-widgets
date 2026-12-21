const ENDPOINT = "https://data.hub.api.metoffice.gov.uk/sitespecific/v0/point/hourly";
const CACHE_MS = 30 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export type WeatherOptions = {
  env?: NodeJS.ProcessEnv;
  fetch?: typeof globalThis.fetch;
  now?: () => number;
};

type WeatherSample = {
  attribution: string;
  locationName: string | null;
  fetchedAt: string;
  forecastAt: string;
  temperatureC: number;
  humidityPercent: number;
  windSpeedMps: number;
  rainProbabilityPercent: number;
};

type WeatherResult =
  | { status: 200; body: WeatherSample }
  | { status: 502 | 503; body: { error: string; upstreamStatus?: number } };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const coordinate = (value: string | undefined, limit: number): number | null => {
  if (!value?.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null;
};

const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

const sample = (body: unknown, now: number): WeatherSample | null => {
  if (!isRecord(body) || !Array.isArray(body.features) || body.features.length !== 1) return null;
  const feature: unknown = body.features[0];
  if (!isRecord(feature) || !isRecord(feature.properties) || !Array.isArray(feature.properties.timeSeries)) return null;
  const location = feature.properties.location;
  const locationName = isRecord(location) && typeof location.name === "string"
    ? location.name.trim() || null : null;

  // Return the next hourly forecast, never an expired row or a distant future one.
  const rows = feature.properties.timeSeries.filter(isRecord)
    .filter(row => typeof row.time === "string" &&
      Date.parse(row.time) >= now && Date.parse(row.time) < now + HOUR_MS)
    .sort((a, b) => Date.parse(String(a.time)) - Date.parse(String(b.time)));
  const row = rows[0];
  if (!row || !inRange(row.screenTemperature, -100, 70) ||
      !inRange(row.screenRelativeHumidity, 0, 100) || !inRange(row.windSpeed10m, 0, 150) ||
      !inRange(row.probOfPrecipitation, 0, 100)) return null;

  return {
    attribution: "Powered by Met Office data",
    locationName,
    fetchedAt: new Date(now).toISOString(),
    forecastAt: new Date(String(row.time)).toISOString(),
    temperatureC: row.screenTemperature,
    humidityPercent: row.screenRelativeHumidity,
    windSpeedMps: row.windSpeed10m,
    rainProbabilityPercent: row.probOfPrecipitation,
  };
};

// One cache per app instance, including failures and overlapping HTTP requests.
export const createWeatherProvider = (options: WeatherOptions = {}) => {
  const env = options.env ?? process.env;
  const apiKey = env.MET_OFFICE_API_KEY?.trim();
  const latitude = coordinate(env.WEATHER_LATITUDE, 90);
  const longitude = coordinate(env.WEATHER_LONGITUDE, 180);
  const fetchWeather = options.fetch ?? globalThis.fetch;
  const now = options.now ?? Date.now;
  let cached: WeatherResult | undefined;
  let expiresAt = 0;
  let pending: Promise<WeatherResult> | undefined;

  const load = async (): Promise<WeatherResult> => {
    const url = new URL(ENDPOINT);
    url.search = new URLSearchParams({
      latitude: String(latitude), longitude: String(longitude),
      excludeParameterMetadata: "true", includeLocationName: "true",
    }).toString();
    try {
      const response = await fetchWeather(url, {
        headers: { Accept: "application/json", apikey: apiKey! },
        signal: AbortSignal.timeout(5_000),
        redirect: "error",
      });
      if (response.status !== 200) {
        await response.body?.cancel();
        return { status: 502, body: { error: "Met Office request failed", upstreamStatus: response.status } };
      }
      const body: unknown = await response.json();
      const weather = sample(body, now());
      return weather
        ? { status: 200, body: weather }
        : { status: 502, body: { error: "Met Office returned no usable hourly forecast" } };
    } catch (_) {
      // Upstream exceptions may contain credentials or coordinates; never expose them.
      return { status: 502, body: { error: "Met Office request failed" } };
    }
  };

  return async (): Promise<WeatherResult> => {
    if (!apiKey || latitude === null || longitude === null) {
      return { status: 503, body: { error: "Configure MET_OFFICE_API_KEY, WEATHER_LATITUDE and WEATHER_LONGITUDE on the server" } };
    }
    if (cached && now() < expiresAt) return cached;
    if (!pending) {
      pending = load().then(result => {
        cached = result;
        expiresAt = now() + CACHE_MS;
        return result;
      }).finally(() => { pending = undefined; });
    }
    return pending;
  };
};
