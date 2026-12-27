const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture, reserve } = require('./server');

test('开发服务就绪后可访问，关闭释放 SSE、监听端口和编译器，回调兼容', async (t) => {
  const { p, config, dev } = await fixture(t);
  const original = process.env.PORT;
  let count = 0,
    received;
  const first = await p.api.dev(config, '[test]', (server) => {
    count++;
    received = server;
  });
  t.after(() => first.close());
  assert.equal(first, received);
  assert.equal(first.port, dev.port);
  assert.equal(count, 1);
  assert.equal(process.env.PORT, original);
  assert.match(await (await fetch(first.url)).text(), /ready/);
  const reader = (await fetch(first.origin + '/__webpack_hmr')).body.getReader();
  assert.equal((await reader.read()).done, false);
  const closing = first.close();
  assert.equal(first.close(), closing);
  await closing;
  const second = await p.api.dev(config);
  assert.equal(second.port, first.port);
  await second.close();
});

test('端口占用、回调异常和初始编译失败均释放已打开的资源', async (t) => {
  const { p, config, dev } = await fixture(t);
  const occupied = await reserve(dev.hostname, dev.port);
  try {
    await assert.rejects(p.api.dev(config), { code: 'EADDRINUSE' });
    const alternate = await p.api.dev({ ...config, dev: { ...dev, strictPort: false } });
    assert.notEqual(alternate.port, dev.port);
    await alternate.close();
  } finally {
    await occupied.close();
  }
  await assert.rejects(
    p.api.dev(config, () => {
      throw new Error('callback failed');
    }),
    /callback failed/
  );
  const available = await reserve(dev.hostname, dev.port);
  await available.close();
  p.write('src/index.js', "import './missing';");
  await assert.rejects(p.api.dev(config), /missing/);
});
