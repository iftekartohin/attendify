// Make sure a local MongoDB is reachable before the suites run.
// If TEST_MONGO_URI points at a server that is already up, this is a
// no-op. Otherwise, if the bundled mongod binary from the demo runtime
// exists (~/workspace/.attendify-runtime/bin/mongod), start it on
// port 27099 with the demo data directory.
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const canConnect = (port) => new Promise((resolve) => {
  const socket = net.connect({ host: '127.0.0.1', port });
  socket.setTimeout(1500);
  socket.on('connect', () => { socket.destroy(); resolve(true); });
  socket.on('timeout', () => { socket.destroy(); resolve(false); });
  socket.on('error', () => resolve(false));
});

const waitForPort = async (port, attempts = 30) => {
  for (let i = 0; i < attempts; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    if (await canConnect(port)) return true;
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
};

module.exports = async () => {
  const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27099/attendify_test';
  const match = uri.match(/mongodb:\/\/(?:[^@/]+@)?([^:/]+)(?::(\d+))?/);
  const host = match ? match[1] : '127.0.0.1';
  const port = match && match[2] ? Number(match[2]) : 27017;

  if (host !== '127.0.0.1' && host !== 'localhost') return; // remote DB: assume managed
  if (await canConnect(port)) return; // already running

  const runtime = path.join(os.homedir(), 'workspace', '.attendify-runtime');
  const mongod = path.join(runtime, 'bin', 'mongod');
  if (!fs.existsSync(mongod)) {
    throw new Error(
      `MongoDB is not reachable at ${host}:${port} and no bundled mongod was found at ${mongod}. `
      + 'Start MongoDB yourself or set TEST_MONGO_URI to a running server.'
    );
  }
  const dataDir = path.join(runtime, 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(path.join(runtime, 'logs'), { recursive: true });
  const result = spawnSync(mongod, [
    '--dbpath', dataDir,
    '--bind_ip', '127.0.0.1',
    '--port', String(port),
    '--fork',
    '--logpath', path.join(runtime, 'logs', 'mongod.log'),
  ], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`Failed to start mongod: ${result.stderr || result.stdout}`);
  }
  if (!(await waitForPort(port))) {
    throw new Error(`mongod started but port ${port} never became reachable.`);
  }
};
