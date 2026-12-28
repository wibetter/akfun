const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { setImmediate: tick } = require('node:timers/promises');
const project = require('./project');
const { createProject, configManager, resolve } = require('..');
const getConfig = require('../src/core/config');
const { getBuildBanner } = require('../src/core/context/akfunParams');

test('A → B → A 切换工作目录与删除配置均不会沿用之前的结果', (t) => {
  const a = project(t, { 'akfun.config.json': { dev: { port: 3456 } } });
  const b = project(t);
  const cwd = process.cwd();
  try {
    for (const [item, port] of [
      [a, 3456],
      [b, 80],
      [a, 3456]
    ]) {
      process.chdir(item.root);
      const config = getConfig();
      assert.equal(config.dev.port, port);
      assert.equal(config.build.assetsRoot, item.resolve('dist'));
      assert.equal(config.webpack.resolve.alias['@'], item.resolve('src'));
      assert.equal(configManager.getConfig('dev.port'), port);
    }
    fs.unlinkSync(a.resolve('akfun.config.json'));
    assert.equal(configManager.autoLoadConfig(), null);
    assert.equal(configManager.getConfig('dev.port'), 80);
    assert.equal(configManager.configPath, null);
    assert.equal(getConfig().dev.port, 80);
  } finally {
    process.chdir(cwd);
  }
});

test('异步并行项目的入口、别名、包信息及管理器互相隔离', async (t) => {
  const cwd = process.cwd();
  const projects = ['alpha', 'beta'].map((name, i) => {
    const p = project(t, {
      'package.json': { name, version: '1.0.0' },
      'akfun.config.json': {
        dev: { port: 3600 + i },
        webpack: { entry: { index: './src/index.js' } }
      },
      'src/index.js': 'export default 42;',
      'src/index.html': '<main></main>'
    });
    return createProject(p.root);
  });
  await Promise.all(
    projects.map((p, i) =>
      p.run(async () => {
        const config = p.getCurWebpackConfig('dev');
        await tick();
        assert.equal(resolve('.'), p.root);
        assert.equal(config.context, p.root);
        assert.equal(config.resolve.alias['@'], p.resolve('src'));
        assert.equal(
          config.plugins.find((x) => x.constructor.name === 'HtmlWebpackPlugin').userOptions
            .template,
          p.resolve('src/index.html')
        );
        assert.equal(configManager.getConfig('dev.port'), 3600 + i);
        assert.equal(p.configManager.getConfig('dev.port'), 3600 + i);
        assert.match(getBuildBanner(), i === 0 ? /^alpha v1/ : /^beta v1/);
      })
    )
  );
  projects[0].configManager.setConfig('dev.port', 9000);
  assert.equal(projects[1].configManager.getConfig('dev.port'), 3601);
  assert.equal(process.cwd(), cwd);
  assert.equal(
    new configManager.ConfigManager(projects[0].root).getDefaultConfig().webpack.resolve.alias['@'],
    projects[0].resolve('src')
  );
});
