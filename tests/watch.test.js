const test = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const { fixture } = require('./server');

async function script(service) {
  const response = await fetch(service.url, { signal: AbortSignal.timeout(10000) });
  assert.equal(response.status, 200);
  return response.text();
}
async function untilUpdated(service, text) {
  const start = Date.now();
  for (;;) {
    if ((await script(service)).includes(text)) return;
    if (Date.now() - start > 20000) throw new Error('超时，未编译文件变化');
    await delay(120);
  }
}

test('关闭热更新时，默认保留磁盘监听与 HTTP 重新编译', async (t) => {
  const { p, config, dev } = await fixture(t);
  dev.closeHotReload = true;
  const service = await p.api.dev(config);
  try {
    const { watch, hot, liveReload } = service.config;
    assert.deepEqual({ watch, hot, liveReload }, { watch: true, hot: false, liveReload: false });
    const before = await script(service);
    assert.match(before, /ready/);
    assert.doesNotMatch(before, /__webpack_hmr|__akfun_reload/);
    p.write('src/index.js', 'document.body.id="updated-no-hot";');
    await untilUpdated(service, 'updated-no-hot');
  } finally {
    await service.close();
  }
});

test('watch 关闭时只提供首次编译结果，显式 hot 优先于旧选项', async (t) => {
  const { p, config, dev } = await fixture(t);
  Object.assign(dev, { closeHotReload: true, hot: true, liveReload: false });
  const options = p.api.getCurWebpackConfig('dev', config);
  assert.ok(options.plugins.some((x) => x.constructor.name === 'HotModuleReplacementPlugin'));
  assert.equal(options.entry.index[0], require.resolve('../src/dev/hotOnly'));
  dev.watch = false;
  const service = await p.api.dev(config);
  try {
    assert.equal(service.config.hot, false);
    const original = await script(service);
    p.write('src/index.js', 'window.edited=true;');
    await delay(900);
    assert.equal(await script(service), original);
  } finally {
    await service.close();
  }
});

test('整页刷新可以脱离 HMR，成功重编译后再通知浏览器', async (t) => {
  const { p, config, dev } = await fixture(t);
  Object.assign(dev, { hot: false, liveReload: true });
  const options = p.api.getCurWebpackConfig('dev', config);
  assert.equal(
    options.plugins.some((x) => x.constructor.name === 'HotModuleReplacementPlugin'),
    false
  );
  const service = await p.api.dev(config);
  try {
    const original = await script(service);
    assert.match(original, /__akfun_reload/);
    assert.doesNotMatch(original, /__webpack_hmr/);
    const response = await fetch(service.origin + '/__akfun_reload', {
      signal: AbortSignal.timeout(20000)
    });
    assert.match(response.headers.get('content-type'), /text\/event-stream/);
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    async function waitForAction(action) {
      let text = '';
      while (!text.includes('"' + action + '"')) {
        const chunk = await reader.read();
        assert.ok(!chunk.done);
        text += chunk.value;
      }
    }
    await waitForAction('sync');
    p.write('src/index.js', 'window.name="reload-page";');
    await waitForAction('built');
    await untilUpdated(service, 'reload-page');
    await reader.cancel();
  } finally {
    await service.close();
  }
});

test('开发服务只接受布尔型的更新选项', async (t) => {
  const { p } = await fixture(t);
  for (const field of ['watch', 'hot', 'liveReload'])
    await assert.rejects(p.api.dev({ dev: { [field]: 'false' } }), new RegExp('dev.' + field));
});
