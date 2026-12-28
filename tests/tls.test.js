const test = require('node:test');
const assert = require('node:assert/strict');
const https = require('node:https');
const { fixture } = require('./server');

function get(url, ca) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, { ca, agent: false }, (res) => {
      let content = '';
      res.on('data', (chunk) => {
        content += chunk;
      });
      res.on('end', () => resolve(content));
    });
    request.on('error', reject);
    request.setTimeout(10000, () => request.destroy(new Error('request timeout')));
  });
}

test('HTTPS 使用配置端口与真实绑定地址，自动证书仅在当前启动有效', async (t) => {
  const { p, config, dev } = await fixture(t);
  dev.https = true;
  const first = await p.api.dev(config);
  try {
    assert.equal(first.address, '127.0.0.1');
    assert.equal(first.origin, `https://127.0.0.1:${dev.port}`);
    assert.match(await get(first.url, first.certificate), /ready/);
  } finally {
    await first.close();
  }
  const second = await p.api.dev(config);
  try {
    assert.notEqual(second.certificate, first.certificate);
    assert.equal(p.api.configManager.resolveConfig({ dev: { https: true } }).dev.port, 443);
  } finally {
    await second.close();
  }
});

test('从项目读取外部证书，通配监听使用可访问地址，错误证书在监听前失败', async (t) => {
  const { p, config, dev } = await fixture(t);
  const pair = await require('../src/dev/tls')({ https: true }, 'localhost');
  p.write('ssl/local.pem', pair.cert);
  p.write('ssl/local.key', pair.key);
  dev.hostname = '0.0.0.0';
  dev.https = { key: 'ssl/local.key', cert: 'ssl/local.pem' };
  const service = await p.api.dev(config);
  try {
    assert.equal(service.address, '0.0.0.0');
    assert.match(service.origin, /127\.0\.0\.1/);
    assert.match(await get(service.pageUrl, pair.cert), /script/);
  } finally {
    await service.close();
  }
  dev.https = { key: 'missing', cert: pair.cert };
  await assert.rejects(p.api.dev(config), /missing/);
  dev.https = { cert: pair.cert };
  await assert.rejects(p.api.dev(config), /key/);
  dev.https = { key: Buffer.from('bad key'), cert: pair.cert };
  await assert.rejects(p.api.dev(config));
});
