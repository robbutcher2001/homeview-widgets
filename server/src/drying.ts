import type { SolarWindow } from "./solar.ts";

export const HOUR_MS = 60 * 60_000;
const MIN_WINDOW_MS = 2 * HOUR_MS;

export type HourlyWeather = {
  time: number;
  temperatureC: number;
  humidityPercent: number;
  windSpeedMps: number;
  rainProbabilityPercent: number;
  precipitationMm: number | null;
};

export type DryingAdvice = {
  schemaVersion: 1;
  status: "good" | "slow" | "poor" | "quiet" | "unavailable";
  message: string;
  sunrise: string | null;
  sunset: string | null;
  cutoff: string | null;
  nextChangeAt: string | null;
  validUntil: string;
};

const conditions = (row: HourlyWeather): { status: "good" | "slow" | "poor" | "unavailable"; message: string } => {
  if (row.precipitationMm === null) return { status: "unavailable", message: "Drying unavailable" };
  if (row.rainProbabilityPercent >= 30 || row.precipitationMm >= 0.1) return { status: "poor", message: "Rain risk" };
  if (row.temperatureC < 5) return { status: "poor", message: "Too cold for drying" };
  if (row.humidityPercent >= 85) return { status: "poor", message: "Too humid for drying" };
  if (row.windSpeedMps > 10) return { status: "poor", message: "Too windy for drying" };
  if (row.windSpeedMps < 1 && row.humidityPercent > 70) return { status: "poor", message: "Too still for drying" };
  return row.temperatureC >= 12 && row.humidityPercent <= 70 && row.windSpeedMps >= 1.5
    ? { status: "good", message: "Good drying" } : { status: "slow", message: "Slow drying" };
};

export const dryingAdvice = ({ rows, now, solar }: { rows: HourlyWeather[]; now: number; solar: SolarWindow | null }): DryingAdvice => {
  const daylight = !!solar && now >= solar.sunrise && now < solar.cutoff;
  const change = solar ? (now < solar.sunrise ? solar.sunrise : now < solar.cutoff ? solar.cutoff : solar.resumeAt) : null;
  const base: DryingAdvice = {
    schemaVersion: 1, status: "unavailable", message: "Drying unavailable",
    sunrise: solar ? new Date(solar.sunrise).toISOString() : null,
    sunset: solar ? new Date(solar.sunset).toISOString() : null,
    cutoff: solar ? new Date(solar.cutoff).toISOString() : null,
    nextChangeAt: change === null ? null : new Date(change).toISOString(),
    validUntil: new Date(Math.min(now + 10 * 60_000, change ?? Infinity)).toISOString(),
  };
  if (!solar) return base;
  if (!daylight) return { ...base, status: "quiet", message: "Drying advice resumes at sunrise" };

  // Met Office precipitation totals/probability describe the hour ending at time.
  // Never bridge gaps or treat missing rain amounts as zero.
  const future = rows.filter(row => row.time > now);
  const first = future[0];
  if (!first || first.time - now > HOUR_MS) return base;
  const initial = conditions(first);
  if (initial.status === "poor" || initial.status === "unavailable") return { ...base, ...initial };
  let end = now;
  let previous = first.time - HOUR_MS;
  let status: "good" | "slow" = initial.status;
  for (const row of future) {
    if (row.time !== previous + HOUR_MS) break;
    const condition = conditions(row);
    if (condition.status === "poor" || condition.status === "unavailable") break;
    if (condition.status === "slow") status = "slow";
    end = Math.min(row.time, solar.sunset);
    previous = row.time;
    if (end >= solar.sunset) break;
  }
  if (end - now < MIN_WINDOW_MS) {
    // Incomplete coverage is unknown; a known weather/daylight stop is a short window.
    const next = future.find(row => row.time > end);
    const knownStop = end === solar.sunset || (next && next.time === end + HOUR_MS && conditions(next).status === "poor");
    return knownStop ? { ...base, status: "poor", message: "Not enough drying time" } : base;
  }
  const until = new Intl.DateTimeFormat("en-GB", { timeZone: solar.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(new Date(end));
  const nextChange = Math.min(change ?? Infinity, end - MIN_WINDOW_MS + 1);
  return { ...base, status, message: `${status === "good" ? "Good" : "Slow"} drying until ${until}`,
    nextChangeAt: new Date(nextChange).toISOString(),
    validUntil: new Date(Math.min(now + 10 * 60_000, nextChange)).toISOString() };
};
