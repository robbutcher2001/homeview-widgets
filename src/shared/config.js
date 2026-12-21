// Static widget configuration. Change this once if the Pi moves.
const PI = Object.freeze({ host: '192.168.1.250', port: 9002 });
const PI_BASE_URL = `http://${PI.host}:${PI.port}`;

module.exports = { PI, PI_BASE_URL };
