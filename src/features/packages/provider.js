const { packageState } = importModule('./model.js');

// Household uses this fixed Pi endpoint; change it here if the server moves.
const ENDPOINT = 'http://192.168.1.250:9002/package';

const requestPackage = async (endpoint) => {
  try {
    const request = new Request(endpoint);
    request.method = 'GET';
    request.headers = { Accept: 'application/json', 'Cache-Control': 'no-cache' };
    request.timeoutInterval = 5;
    const body = await request.loadString();
    if (request.response && request.response.statusCode !== 200) throw new Error('Package request failed');
    return { available: true, ...packageState(JSON.parse(body)) };
  } catch (_) {
    // Request errors may include the private URL. Render a generic warning instead.
    return { available: false };
  }
};

const loadPackage = async () => {
  // Bootstrap may render cached and candidate releases in one run. Share only
  // that run's GET (including failure); no package state is persisted to disk.
  const requests = globalThis.__homeviewPackageRequestsV1 || (globalThis.__homeviewPackageRequestsV1 = new Map());
  if (!requests.has(ENDPOINT)) requests.set(ENDPOINT, requestPackage(ENDPOINT));
  return requests.get(ENDPOINT);
};

module.exports = { loadPackage };
