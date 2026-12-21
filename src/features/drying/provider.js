const { dryingState } = importModule('./model.js');
const { PI_BASE_URL } = importModule('../../shared/config.js');

const ENDPOINT = `${PI_BASE_URL}/drying`;

const requestDrying = async () => {
  try {
    const request = new Request(ENDPOINT);
    request.method = 'GET';
    request.headers = { Accept: 'application/json', 'Cache-Control': 'no-cache' };
    request.timeoutInterval = 5;
    const text = await request.loadString();
    const body = JSON.parse(text);
    const state = dryingState(body, new Date());
    const status = request.response?.statusCode;
    // The server can still supply valid solar-only quiet state during a weather outage.
    if (status !== 200 && !([502, 503].includes(status) && ['quiet', 'unavailable'].includes(state.status))) {
      throw new Error('Drying request failed');
    }
    return { available: true, ...state };
  } catch (_) {
    return { available: false, status: 'unavailable', message: 'Drying unavailable' };
  }
};

const loadDrying = async () => {
  const requests = globalThis.__homeviewDryingRequestsV1 || (globalThis.__homeviewDryingRequestsV1 = new Map());
  if (!requests.has(ENDPOINT)) requests.set(ENDPOINT, requestDrying());
  return requests.get(ENDPOINT);
};

module.exports = { loadDrying };
