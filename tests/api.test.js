const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

test('包根入口保留 Node API，读取工具函数不会加载项目配置和编译器', () => {
  const api = require('..');
  const functions = [
    'createProject',
    'dev',
    'build',
    'build2esm',
    'build2node',
    'inspect',
    'gitClone',
    'createFile',
    'resolve',
    'getConfigObj',
    'deepMergeConfig',
    'getCurWebpackConfig',
    'validateConfig',
    'aliBOS',
    'baiduBOS'
  ];
  const keys = [...functions, 'configManager', 'curWebpackBaseConfPath'];
  assert.deepEqual(Object.keys(api).sort(), keys.sort());
  assert.equal(api.resolve('src'), path.resolve('src'));
  for (const id of ['webpack', 'rollup', 'ali-oss', '@baiducloud/sdk', '../src/core/config']) {
    assert.equal(require.cache[require.resolve(id)], undefined, id);
  }
  for (const key of functions) assert.equal(typeof api[key], 'function', key);
});

test('在调用方目录加载配置，包内模板、热更新脚本和检查规则均可解析', async (t) => {
  const previous = process.cwd();
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'akfun-api-'));
  t.after(() => {
    process.chdir(previous);
    fs.rmSync(cwd, { recursive: true, force: true });
  });
  process.chdir(cwd);
  fs.mkdirSync('src');
  fs.writeFileSync('src/index.js', 'export default 1;');
  fs.writeFileSync(
    'akfun.config.json',
    JSON.stringify({
      webpack: { entry: { index: './src/index.js' } },
      settings: { enableESLint: true, enableStyleLint: true }
    })
  );

  const api = require('..');
  const config = api.getCurWebpackConfig('dev');
  assert.equal(api.configManager.getConfig('webpack.entry.index'), './src/index.js');
  assert.equal(config.resolve.alias['@'], fs.realpathSync('src'));
  assert.deepEqual(config.entry.index, [require.resolve('../src/dev/client'), './src/index.js']);
  const plugin = (name) => config.plugins.find((item) => item.constructor.name === name);
  assert.equal(
    plugin('HtmlWebpackPlugin').userOptions.template,
    require.resolve('../src/scaffold/templates/index.html')
  );
  const eslint = plugin('ESLintWebpackPlugin').options.overrideConfig.overrides;
  assert.equal(eslint.length, 3);
  for (const rule of eslint) assert.ok(fs.existsSync(rule.extends[0]));
  assert.ok(fs.existsSync(plugin('StylelintWebpackPlugin').options.configFile));

  api.inspect('dev');
  const snapshot = JSON.parse(fs.readFileSync('current-akfun-dev-config.js', 'utf8'));
  assert.deepEqual(snapshot.entry, config.entry);
  const named = await import(pathToFileURL(require.resolve('..')));
  assert.equal(named.build, api.build);
  assert.deepEqual(named.curWebpackBaseConfPath.entry, { index: './src/index.js' });
});
