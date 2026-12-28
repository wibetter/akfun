const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const pkg = require('../package.json');
const init = require('../src/scaffold');

function workspace(t) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'akfun-test-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

function cli(cwd, ...args) {
  return spawnSync(process.execPath, [require.resolve('../bin/akfun'), ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 10000
  });
}

for (const type of ['react', 'react-ts', 'react&ts', 'vue', 'library']) {
  test(`init ${type} 生成可安装的独立项目`, async (t) => {
    const target = path.join(workspace(t), 'My App');
    await init(type, target);
    const manifest = require(path.join(target, 'package.json'));
    assert.equal(manifest.name, 'my-app');
    assert.equal(manifest.devDependencies.akfun, '^' + pkg.version);
    assert.deepEqual(manifest.engines, pkg.engines);
    assert.ok(fs.existsSync(path.join(target, '.gitignore')));
    const config = require(path.join(target, 'akfun.config.js'));
    const entry = config.webpack?.entry || config.build2lib.entry;
    assert.ok(fs.existsSync(path.resolve(target, entry.index)));
    if (type === 'library') {
      assert.equal(config.build2node.input, config.build2esm.input);
    } else {
      assert.ok(fs.existsSync(path.join(target, 'src/index.html')));
      assert.ok(fs.existsSync(path.join(target, 'src/style.css')));
    }
    if (type.endsWith('ts')) {
      assert.equal(manifest.devDependencies.typescript, pkg.dependencies.typescript);
      assert.ok(fs.existsSync(path.join(target, 'tsconfig.json')));
    }
  });
}

test('CLI 接受显式包名、已有空目录和旧版模板名', (t) => {
  const cwd = workspace(t);
  const result = cli(cwd, 'init', '-t=react&ts', '--dir=.', '-n', '@demo/example');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(require(path.join(cwd, 'package.json')).name, '@demo/example');
});

test('非法模板、非法包名和已有文件均不产生写入', (t) => {
  const cwd = workspace(t);
  for (const option of ['--type=unknown', '--type=constructor', '--name=Bad Name']) {
    const args = option.startsWith('--name') ? ['-t=vue', option] : [option];
    assert.equal(cli(cwd, 'init', ...args, '-d=app').status, 1);
    assert.deepEqual(fs.readdirSync(cwd), []);
  }
  const config = path.join(cwd, 'akfun.config.js');
  assert.equal(cli(cwd, 'config', 'init').status, 0);
  fs.writeFileSync(config, 'keep');
  assert.equal(cli(cwd, 'config', 'init').status, 1);
  assert.equal(cli(cwd, 'init', '-t=vue', '-d=.').status, 1);
  assert.equal(fs.readFileSync(config, 'utf8'), 'keep');
  assert.deepEqual(fs.readdirSync(cwd), ['akfun.config.js']);
});

test('每次构建使用独立的 Babel 插件和 JSX 选项', () => {
  const createConfig = require('../src/core/config/babel.config');
  const first = createConfig({ babelPlugins: ['one'], jsxRuntime: 'automatic' });
  const second = createConfig({ babelPlugins: (plugins) => plugins.push('two') });
  assert.equal(first.plugins.at(-1), 'one');
  assert.equal(second.plugins.at(-1), 'two');
  assert.ok(!second.plugins.includes('one'));
  assert.equal(second.presets[1][1].runtime, 'classic');
});
