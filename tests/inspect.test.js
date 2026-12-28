const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const project = require('./project');
const { snapshot } = require('../src/core/config/snapshot');

test('诊断快照保留正则、函数、循环引用与数据类型，隐藏敏感项并避免执行访问器', (t) => {
  class Extension {
    constructor() {
      this.pattern = /hello/i;
      this.self = this;
      this.limit = 123n;
      this.plugin = function processFile() {};
    }
    toJSON() {
      throw new Error('must not invoke');
    }
  }
  const instance = new Extension();
  Object.defineProperty(instance, 'live', {
    enumerable: true,
    get() {
      throw new Error('must not invoke');
    }
  });
  const result = snapshot({
    instance,
    second: instance,
    envParams: [['#accessToken#', 'hidden-value']],
    password: 'pw',
    buffer: Buffer.from('hidden'),
    map: new Map([['secret', 'hidden']]),
    url: 'https://user:pw@example.test/?token=hidden'
  });
  assert.equal(result.instance.pattern, '/hello/i');
  assert.equal(result.instance.$type, 'Extension');
  assert.equal(result.instance.plugin, '[Function processFile]');
  assert.equal(result.instance.limit, '123n');
  assert.equal(result.instance.live, '[Accessor]');
  assert.match(result.instance.self, /Circular/);
  assert.equal(result.second.pattern, result.instance.pattern);
  assert.doesNotMatch(JSON.stringify(result), /hidden|user:pw|"pw"/);
  const p = project(t);
  const manager = p.api.configManager;
  manager.resolveConfig({
    webpack: { plugins: [instance] },
    dev: { https: { key: 'configured-secret', cert: 'cert.pem' } }
  });
  assert.equal(manager.exportConfig('debug/snapshot.json'), p.resolve('debug/snapshot.json'));
  assert.doesNotMatch(p.read('debug/snapshot.json'), /configured-secret/);
  assert.equal(JSON.parse(p.read('debug/snapshot.json')).webpack.plugins[0].pattern, '/hello/i');
  assert.equal(manager.getConfig('dev.https.key'), 'configured-secret');
});

test('inspect 对照文档多页面场景，展示来源、实际模板、输出目录、插件和产物', async (t) => {
  const p = project(t, {
    'src/pages/index/main.js': 'window.page="home";',
    'src/pages/index/index.html': '<h1>Home</h1>',
    'src/pages/about/main.js': 'window.page="about";',
    'src/pages/about/index.html': '<h1>About</h1>',
    'src/pages/contact/main.tsx': 'window.name="contact";',
    'akfun.config.js': `
  class Extension {
    constructor(){this.self=this;this.data=/test/i;this.accessKeySecret='hidden-credential';}
    apply(){}
  }
  module.exports={webpack:{plugins:[new Extension()]},build:{assetsRoot:'other',output:{path:'result',clean:{keep:/manual/}}},envParams:{common:{'#token#':'hidden-parameter'}}};`
  });
  const api = p.api;
  const file = api.inspect('build');
  assert.equal(file, p.resolve('current-akfun-build-config.js'));
  const raw = p.read(file);
  assert.doesNotMatch(raw, /hidden-credential|hidden-parameter/);
  const { entry, diagnostics, plugins, output, optimization } = JSON.parse(raw);
  assert.equal(output.clean, false);
  assert.equal(optimization.emitOnErrors, false);
  assert.equal(diagnostics.managedClean.keep, '/manual/');
  assert.equal(p.exists('result'), false);
  assert.equal(p.exists('node_modules/.cache/akfun/writing'), false);
  assert.equal(diagnostics.root, p.root);
  assert.equal(diagnostics.configFile, p.resolve('akfun.config.js'));
  assert.equal(diagnostics.entrySource, 'src/pages');
  assert.equal(diagnostics.outputSource, 'build.output.path');
  assert.equal(diagnostics.output.directory, p.resolve('result'));
  assert.deepEqual(Object.keys(entry).sort(), ['about', 'contact', 'index']);
  assert.equal(diagnostics.templates['about.html'], p.resolve('src/pages/about/index.html'));
  assert.equal(
    diagnostics.templates['contact.html'],
    require.resolve('../src/scaffold/templates/index.html')
  );
  assert.equal(plugins.find((x) => x.$type === 'Extension').data, '/test/i');
  const result = await api.build('prod');
  for (const name of Object.keys(entry))
    assert.ok(result.files.includes(path.join(diagnostics.output.directory, name + '.html')));
  const valid = api.run(() =>
    require('../src/adapters/webpack/entries/getValidEntries').getValidEntries(p.root)
  );
  assert.deepEqual(Object.keys(valid).sort(), ['about', 'index']);
  assert.equal(valid.about.html, diagnostics.templates['about.html']);
});

test('开发、库和兼容回退的来源准确，导出失败不报告成功', (t) => {
  const p = project(t, {
    'src/index.js': '',
    'src/main.js': '',
    'src/pages/old.js': '',
    'akfun.config.json': {
      webpack: { entry: './src/main.js' },
      dev: { entry: './src/index.js', closeHotReload: true },
      build: { entry: './missing.js', fallbackToPages: true }
    }
  });
  const api = p.api;
  const read = (type) => JSON.parse(p.read(api.inspect(type))).diagnostics;
  const dev = read('dev');
  assert.equal(dev.entrySource, 'dev.entry');
  assert.equal(dev.outputSource, 'memory');
  assert.equal(dev.dev.watch, true);
  assert.equal(dev.dev.hot, false);
  const build = read('build');
  assert.equal(build.entrySource, 'src/pages');
  assert.equal(build.fallbackFrom, 'build.entry');
  const cli = p.cli('inspect', '--type', 'lib');
  assert.equal(cli.status, 0, cli.stderr);
  assert.match(cli.stdout + cli.stderr, /current-akfun-build2lib-config\.js/);
  const lib = JSON.parse(p.read('current-akfun-build2lib-config.js')).diagnostics;
  assert.equal(lib.entrySource, 'webpack.entry');
  assert.equal(lib.outputSource, 'default');
  assert.deepEqual(lib.templates, {});
  const target = p.resolve('current-akfun-dev-config.js');
  fs.unlinkSync(target);
  fs.mkdirSync(target);
  const failed = p.cli('inspect', '--type', 'dev');
  assert.notEqual(failed.status, 0);
  assert.doesNotMatch(failed.stdout + failed.stderr, /当前配置数据已输出/);
});

test('历史工具复用项目路径、环境解析和类型判断', (t) => {
  const p = project(t, {
    'src/Root.vue': '',
    'src/pages/App.vue': '',
    'src/pages/standalone.html': '',
    'example.json': { name: 'fixture' }
  });
  assert.equal(p.api.getConfigObj('./example.json').name, 'fixture');
  const views = p.api.run(require('../src/adapters/webpack/entries/catchVuePages'));
  assert.deepEqual(views, { Root: p.resolve('src/Root.vue'), App: p.resolve('src/pages/App.vue') });
  const pages = p.api.run(require('../src/adapters/webpack/entries/htmlEntries'));
  assert.equal(pages.standalone, p.resolve('src/pages/standalone.html'));
  const param = require('../src/cli/catchProcessParam');
  assert.equal(param('env', ['--environment=bad', '--env', 'correct']), 'correct');
  const types = require('../src/shared/typeof');
  assert.equal(types.isArray, Array.isArray);
  assert.equal(types.isObject(null), false);
  assert.equal(
    types.isFunction(async () => {}),
    true
  );
});

test('调试摘要和开发诊断区分配置值、环境指定端口和最终输出路径', (t) => {
  const p = project(t, {
    'src/index.js': '',
    'akfun.config.json': {
      webpack: { entry: './src/index.js' },
      dev: { https: true },
      build: { assetsRoot: 'old-dist', output: { path: 'actual-dist' } }
    }
  });
  const { spawnSync } = require('node:child_process');
  function run(debug) {
    const result = spawnSync(
      process.execPath,
      [require.resolve('../bin/akfun'), 'inspect', '-t', 'dev'],
      {
        cwd: p.root,
        encoding: 'utf8',
        timeout: 60000,
        env: { ...process.env, PORT: '9443', AKFUN_DEBUG: debug }
      }
    );
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }
  const enabled = run('true');
  assert.match(enabled, /配置摘要/);
  assert.ok(enabled.includes(p.resolve('actual-dist')));
  assert.ok(!enabled.includes(p.resolve('old-dist')));
  const { diagnostics } = JSON.parse(p.read('current-akfun-dev-config.js'));
  assert.equal(diagnostics.dev.requestedPort, 9443);
  assert.equal(diagnostics.dev.https, true);
  assert.doesNotMatch(run('false'), /配置摘要/);
});
