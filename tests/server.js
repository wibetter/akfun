const net = require('node:net');
const { once } = require('node:events');
const project = require('./project');

async function reserve(host = '127.0.0.1', port = 0) {
  const server = net.createServer();
  server.listen({ host, port });
  await once(server, 'listening');
  return {
    port: server.address().port,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}
async function fixture(t) {
  const p = project(t, {
    'package.json': { name: 'server-test', version: '1.0.0' },
    'src/index.js': 'document.body.id="ready";'
  });
  const socket = await reserve();
  await socket.close();
  const dev = {
    hostname: '127.0.0.1',
    port: socket.port,
    autoOpenBrowser: false,
    strictPort: true
  };
  const config = { webpack: { entry: { index: './src/index.js' } }, dev };
  return { p, dev, config };
}
module.exports = { fixture, reserve };
