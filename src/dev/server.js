const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { parsePort } = require('../core/config/configValidator');

function createServer(app, options) {
  if (!options.https) return http.createServer(app);
  return https.createServer(
    {
      key: fs.readFileSync(path.join(__dirname, 'ssl/localhost.key')),
      cert: fs.readFileSync(path.join(__dirname, 'ssl/localhost.cert'))
    },
    app
  );
}

async function listen(server, options) {
  const first = options.https ? 443 : parsePort(process.env.PORT || options.port);
  for (let port = first; ; port++) {
    try {
      server.listen({ port, host: options.hostname });
      await once(server, 'listening');
      const actual = server.address().port;
      const protocol = options.https ? 'https' : 'http';
      return { port: actual, origin: `${protocol}://${options.hostname}:${actual}` };
    } catch (error) {
      if (
        error.code !== 'EADDRINUSE' ||
        options.strictPort ||
        options.https ||
        port >= Math.min(first + 100, 65535)
      )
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

module.exports = { createServer, listen, trackSockets };
