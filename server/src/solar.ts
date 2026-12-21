import { getTimes } from "suncalc";

export type SolarWindow = {
  sunrise: number;
  sunset: number;
  cutoff: number;
  resumeAt: number;
  timeZone: string;
};

const offsetMinutes = (date: Date, timeZone: string) => {
  const name = new Intl.DateTimeFormat("en", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(date).find(part => part.type === "timeZoneName")?.value ?? "GMT";
  const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(name);
  return match ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) : 0;
};

export const solarWindow = (now: number, latitude: number, longitude: number, timeZone: string): SolarWindow | null => {
  try {
    const date = new Date(now);
    const parts = new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(date);
    const part = (name: string) => Number(parts.find(value => value.type === name)?.value);
    const times = (days: number) => {
      const noon = Date.UTC(part("year"), part("month") - 1, part("day") + days, 12);
      let instant = new Date(noon - offsetMinutes(date, timeZone) * 60_000);
      instant = new Date(noon - offsetMinutes(instant, timeZone) * 60_000);
      return getTimes(instant, latitude, longitude, 0, offsetMinutes(instant, timeZone));
    };
    const today = times(0);
    const sunrise = today.sunrise?.getTime() ?? NaN;
    const sunset = today.sunset?.getTime() ?? NaN;
    const cutoff = sunset - 60 * 60_000;
    const resumeAt = now < sunrise ? sunrise : times(1).sunrise?.getTime() ?? NaN;
    if (![sunrise, sunset, resumeAt].every(Number.isFinite) || cutoff <= sunrise) return null;
    return { sunrise, sunset, cutoff, resumeAt, timeZone };
  } catch (_) {
    // Invalid timezones or absent polar rise/set times must not imply daylight.
    return null;
  }
};
