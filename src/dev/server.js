const http = require('node:http');
const https = require('node:https');
const { isIP } = require('node:net');
const { once } = require('node:events');
const { parsePort } = require('../core/config/configValidator');

function displayHost({ hostname, publicHost }) {
  if (publicHost) return publicHost;
  if (hostname === '0.0.0.0') return '127.0.0.1';
  if (hostname === '::') return '::1';
  return hostname;
}

async function createServer(app, options) {
  if (!options.https) return { server: http.createServer(app) };
  const credentials = await require('./tls')(options, displayHost(options));
  const server = https.createServer(credentials, app);
  return { server, certificate: credentials.cert.toString() };
}

function requestedPort(options) {
  return parsePort(process.env.PORT || options.port, process.env.PORT ? 'PORT' : 'dev.port');
}

async function listen(server, options) {
  const first = requestedPort(options);
  for (let port = first; ; port++) {
    try {
      server.listen({ port, host: options.hostname });
      await once(server, 'listening');
      const bound = server.address();
      const host = displayHost(options);
      const name = isIP(host) === 6 ? `[${host}]` : host;
      const protocol = options.https ? 'https' : 'http';
      const origin = new URL(`${protocol}://${name}:${bound.port}`).origin;
      return { port: bound.port, address: bound.address, origin };
    } catch (error) {
      if (error.code !== 'EADDRINUSE' || options.strictPort || port >= Math.min(first + 100, 65535))
        throw error;
    }
  }
}

function trackSockets(server) {
  const sockets = new Set();
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
  });
  return async function stop() {
    if (!server.listening) return;
    const closed = new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
    // 包括长连接、代理升级连接和未结束的 SSE。
    for (const socket of sockets) socket.destroy();
    await closed;
  };
}

module.exports = { createServer, listen, trackSockets, requestedPort };
