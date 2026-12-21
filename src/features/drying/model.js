const isoTime = (value) => {
  const time = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isFinite(time) && new Date(time).toISOString() === value ? time : NaN;
};

const dryingState = (body, now) => {
  const value = body?.drying;
  if (!value || value.schemaVersion !== 1 ||
      !['good', 'slow', 'poor', 'quiet', 'unavailable'].includes(value.status) ||
      typeof value.message !== 'string' || !value.message.trim() || value.message.length > 100 ||
      !(isoTime(value.validUntil) > now.getTime())) throw new Error('Invalid drying state');
  const sunrise = isoTime(value.sunrise);
  const sunset = isoTime(value.sunset);
  const cutoff = isoTime(value.cutoff);
  const change = isoTime(value.nextChangeAt);
  if (value.status !== 'unavailable') {
    if (!(sunrise < cutoff && cutoff === sunset - 3600000 && Number.isFinite(change) && change > now.getTime())) {
      throw new Error('Invalid drying window');
    }
    const daytime = now.getTime() >= sunrise && now.getTime() < cutoff;
    if ((value.status === 'quiet') === daytime) throw new Error('Expired drying window');
  }
  return { status: value.status, message: value.message,
    nextChangeAt: Number.isFinite(change) ? new Date(change) : null };
};

const binsVisible = (now) => now.getDay() === 4 && now.getHours() >= 8;

const nextHouseholdRefresh = (now, drying) => {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const binsStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8);
  return new Date(Math.min(now.getTime() + 5 * 60000, midnight.getTime(),
    now.getDay() === 4 && binsStart > now ? binsStart.getTime() : Infinity,
    drying?.nextChangeAt > now ? drying.nextChangeAt.getTime() : Infinity));
};

module.exports = { dryingState, binsVisible, nextHouseholdRefresh };
