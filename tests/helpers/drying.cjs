// Synthetic sunrise/sunset and status response; never real household coordinates.
const dryingResponse = (at, status) => {
  const now = new Date(at);
  const sunrise = new Date(now); sunrise.setUTCHours(6, 0, 0, 0);
  const sunset = new Date(now); sunset.setUTCHours(18, 0, 0, 0);
  const cutoff = new Date(sunset.getTime() - 3600000);
  const daylight = now >= sunrise && now < cutoff;
  status = status || (daylight ? 'good' : 'quiet');
  const change = now < sunrise ? sunrise : now < cutoff ? cutoff : new Date(sunrise.getTime() + 86400000);
  return { drying: { schemaVersion: 1, status,
    message: status === 'quiet' ? 'Drying advice resumes at sunrise' : status === 'unavailable' ? 'Drying unavailable'
      : status === 'poor' ? 'Rain risk' : `${status === 'good' ? 'Good' : 'Slow'} drying until 15:00`,
    sunrise: sunrise.toISOString(), sunset: sunset.toISOString(), cutoff: cutoff.toISOString(),
    nextChangeAt: change.toISOString(), validUntil: new Date(Math.min(now.getTime() + 600000, change.getTime())).toISOString() } };
};

module.exports = { dryingResponse };
