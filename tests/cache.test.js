const test = require('node:test');
const assert = require('node:assert/strict');
const { promisify } = require('node:util');
const webpack = require('webpack');
const project = require('./project');
const { getOption } = require('../src/core/context/environment');
const { getParams } = require('../src/adapters/webpack/cache');
const loader = require('../src/adapters/webpack/loaders/replaceParams');

test('参数替换保持全局正则顺序、命令行选项、覆盖和值转换语义，并传递 source map', () => {
  assert.equal(
    getOption('env', ['--environment=bad', '--env=beta', '--env', 'local', '--', '--env=ignored']),
    'local'
  );
  assert.equal(getOption('env', ['--env=preview']), 'preview');
  assert.equal(getOption('env', ['--environment=bad']), '');
  const config = {
    env: 'preview',
    envParams: {
      common: { '#id#': 23, '#name(\\d)#': 'abc$1', abc: 'common', '#dynamic#': () => 'called' },
      preview: { abc: 'override' }
    }
  };
  const { rules } = getParams(config, {});
  let called = false;
  const map = { version: 3 };
  loader.call(
    {
      getOptions: () => ({ rules }),
      callback: (err, source, result, meta) => {
        assert.equal(err, null);
        assert.equal(source, 'override2 override1 23 called');
        assert.equal(result, map);
        assert.equal(meta, 42);
        called = true;
      }
    },
    '#name2# #name1# #id# #dynamic#',
    map,
    42
  );
  assert.ok(called);
  assert.throws(() => getParams({ envParams: { common: { '[': 'bad' } } }, {}), /envParams/);
});

test('持久化缓存命中主源码，切换替换值、环境、别名和 Babel 插件时重编译', async (t) => {
  const p = project(t, {
    'src/index.js': "import {value} from 'sample'; window.result = [value,'#slot#','BABEL'];",
    'src/a.js': "export const value='ALIAS_A';",
    'src/b.js': "export const value='ALIAS_B';",
    'plugin.cjs':
      "module.exports=()=>({visitor:{StringLiteral(path,state){if(path.node.value==='BABEL') path.node.value=state.opts.text;}}})"
  });
  const api = p.api;
  const config = {
    env: 'local',
    envParams: {
      common: { '#slot#': 'BASE' },
      local: { '#slot#': 'LOCAL' },
      online: { '#slot#': 'ONLINE' }
    },
    webpack: {
      entry: './src/index.js',
      resolve: { alias: { sample: p.resolve('src/a.js') } },
      babelPlugins: [[p.resolve('plugin.cjs'), { text: 'BABEL_A' }]]
    },
    build: { closeHtmlWebpackPlugin: true, output: { filename: 'out.js' } }
  };
  const compile = promisify(webpack);
  async function build(expected, cached = false) {
    const options = api.getCurWebpackConfig('build', config);
    assert.equal(options.cache.type, 'filesystem');
    const stats = await compile(options);
    assert.equal(stats.hasErrors(), false, stats.toString({ all: false, errors: true }));
    const compilation = stats.compilation;
    const mod = [...compilation.modules]
      .flatMap((m) => (m.modules ? [...m.modules] : [m]))
      .find((m) => m.resource === p.resolve('src/index.js'));
    assert.ok(mod);
    assert.equal(mod.buildInfo.cacheable, true);
    assert.equal(compilation.builtModules.has(mod), !cached, expected.join(','));
    const js = p.read('dist/out.js');
    for (const value of expected) assert.ok(js.includes(value), js);
  }
  await build(['ALIAS_A', 'LOCAL', 'BABEL_A']);
  await build(['ALIAS_A', 'LOCAL', 'BABEL_A'], true);
  config.env = 'online';
  await build(['ALIAS_A', 'ONLINE', 'BABEL_A']);
  config.envParams.online['#slot#'] = 'UPDATED';
  await build(['ALIAS_A', 'UPDATED', 'BABEL_A']);
  config.webpack.resolve.alias.sample = p.resolve('src/b.js');
  await build(['ALIAS_B', 'UPDATED', 'BABEL_A']);
  config.webpack.babelPlugins[0][1].text = 'BABEL_B';
  await build(['ALIAS_B', 'UPDATED', 'BABEL_B']);
  await build(['ALIAS_B', 'UPDATED', 'BABEL_B'], true);
  config.envParams.online['#slot#'] = () => 'dynamic';
  assert.equal(api.getCurWebpackConfig('build', config).cache.type, 'memory');
});

test('CLI 的 --env 选项能选择环境，不指定时仍仅应用 common', (t) => {
  const p = project(t, {
    'akfun.config.json': {
      webpack: { entry: './src/index.js' },
      envParams: { common: { '#stage#': 'COMMON' }, preview: { '#stage#': 'PREVIEW' } },
      build: { output: { filename: 'main.js' } }
    },
    'src/index.js': "window.stage='#stage#'"
  });
  for (const args of [[], ['--env=preview'], ['--env', 'preview']]) {
    const result = p.cli('build', ...args);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(p.read('dist/main.js').includes(args.length ? 'PREVIEW' : 'COMMON'));
  }
});
