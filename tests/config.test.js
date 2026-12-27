const test = require('node:test');
const assert = require('node:assert/strict');
const project = require('./project');
const { validateConfig } = require('..');

test('只在未指定且没有配置文件时回退，显式路径缺失或配置无效时阻止构建', (t) => {
  const dir = project(t, {
    'src/pages/demo.js': 'document.title="demo";',
    'dist/keep': 'unchanged'
  });
  const api = dir.api;
  assert.equal(api.configManager.resolveConfig().dev.port, 80);
  assert.throws(() => api.getCurWebpackConfig('build', 'absent.js'), /absent.js/);
  for (const source of [
    'throw new Error("bad config")',
    'module.exports = {',
    'module.exports = null',
    'module.exports=[]',
    'module.exports = {dev:{port:88888}}'
  ]) {
    dir.write('akfun.config.js', source);
    assert.throws(() => api.getCurWebpackConfig('build'), /配置文件失败|dev.port/);
    const result = dir.cli('build');
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /akfun.config.js|dev.port/);
    assert.equal(dir.read('dist/keep'), 'unchanged');
    assert.equal(dir.exists('dist/demo.html'), false);
  }
  dir.write('akfun.config.js', 'module.exports={dev:{port:3100}}');
  assert.equal(api.configManager.resolveConfig().dev.port, 3100);
});

test('内联配置、管理器和独立验证入口使用相同的字段规则', (t) => {
  const dir = project(t);
  const api = dir.api;
  for (const [config, field] of [
    [{ dev: { port: '80px' } }, /dev.port/],
    [{ dev: { port: 4.5 } }, /dev.port/],
    [{ build2node: { compress: 'no' } }, /build2node.compress/],
    [{ build2node: { input: 22 } }, /build2node.input/],
    [{ build2esm: { output: { dir: 'dist', file: 'file' } } }, /output.file/],
    [{ webpack: { plugins: {} } }, /webpack.plugins/],
    [{ dev: null }, /dev/],
    [{ build: [] }, /build/],
    [{ settings: { enableESLint: 1 } }, /enableESLint/]
  ]) {
    assert.throws(() => validateConfig(config), field);
    assert.throws(() => api.getCurWebpackConfig('dev', config), field);
    api.configManager.mergeConfig(config);
    assert.throws(() => api.configManager.validateConfig(), field);
  }
  assert.equal(api.configManager.loadUserConfig('missing.js'), null);
  assert.throws(() => api.configManager.mergeConfig(), /missing.js/);
  assert.throws(
    () => api.configManager.loadUserConfig('missing.js', { strict: true }),
    /missing.js/
  );
});

test('合并后规范化路径和端口，插件原型、正则、调用方原值均保留', (t) => {
  class Plugin {
    apply() {}
  }
  const plugin = new Plugin();
  const input = {
    dev: { port: '9000' },
    build: { assetsRoot: 'public-dist', output: { path: 'release' } },
    webpack: { plugins: [plugin], moduleRules: [{ test: /foo/ }] }
  };
  const dir = project(t);
  const config = dir.api.configManager.resolveConfig(input);
  assert.equal(config.dev.port, 9000);
  assert.equal(input.dev.port, '9000');
  assert.equal(config.build.assetsRoot, dir.resolve('public-dist'));
  assert.equal(config.build.output.path, dir.resolve('release'));
  assert.equal(input.build.output.path, 'release');
  assert.equal(config.webpack.plugins[0], plugin);
  assert.ok(config.webpack.moduleRules[0].test.test('foo'));
  config.webpack.plugins.push({});
  assert.equal(input.webpack.plugins.length, 1);
});
