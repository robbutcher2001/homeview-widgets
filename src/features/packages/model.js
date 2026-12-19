const REFRESH_MS = 5 * 60 * 1000;

const packageState = (value) => {
  const stamp = typeof value?.updatedAt === 'string' ? Date.parse(value.updatedAt) : NaN;
  if (!value || typeof value !== 'object' || Array.isArray(value) || typeof value.detected !== 'boolean' ||
      !(value.updatedAt === null || (Number.isFinite(stamp) && new Date(stamp).toISOString() === value.updatedAt)) ||
      (value.detected && value.updatedAt === null)) {
    throw new Error('Invalid package state');
  }
  // updatedAt is the last webhook time, not an expiry: a package can stay outside.
  return { detected: value.detected, updatedAt: value.updatedAt };
};

const nextPackageRefreshDate = (now) => {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return new Date(Math.min(now.getTime() + REFRESH_MS, midnight.getTime()));
};

module.exports = { packageState, nextPackageRefreshDate };
