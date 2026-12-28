const test = require('node:test');
const assert = require('node:assert/strict');
const project = require('./project');

function fixture(t) {
  const p = project(t, { 'src/index.js': 'export const version=1;', 'dist/manual.txt': 'manual' });
  const config = {
    webpack: { entry: { index: './src/index.js' } },
    build2esm: { type: 'js', input: './src/index.js', compress: false },
    build2node: { type: 'js', input: './src/index.js', compress: false }
  };
  return { p, config, api: p.api };
}

test('默认共享 dist 的四个目标可以并行和反序构建，只清理本目标未被修改的旧文件', async (t) => {
  const { p, config, api } = fixture(t);
  const [site, umd, esm, cjs] = await Promise.all([
    api.build('prod', config),
    api.build('lib', config),
    api.build2esm(config),
    api.build2node(config)
  ]);
  for (const result of [site, umd, esm, cjs])
    for (const file of result.files) assert.ok(p.exists(file), file);
  const first = site.files.find((file) => file.endsWith('.js'));
  p.write('src/index.js', 'document.title="next";');
  const next = await api.build('prod', config);
  assert.ok(!p.exists(first));
  const second = next.files.find((file) => file.endsWith('.js'));
  p.write(second, 'edited');
  p.write('src/index.js', 'document.title="last";');
  await api.build('prod', config);
  await api.build('lib', config);
  assert.equal(p.read(second), 'edited');
  assert.equal(p.read('dist/manual.txt'), 'manual');
  for (const file of [...cjs.files, ...esm.files, 'dist/index.html', 'dist/index.umd.js'])
    assert.ok(p.exists(file), file);
});

test('父目录构建保护嵌套产物，跨目标同名输出拒绝覆盖', async (t) => {
  const { p, config, api } = fixture(t);
  config.build2node.outDir = 'dist/sub';
  config.build = { output: { clean: true } };
  await api.build2node(config);
  const original = p.read('dist/sub/index.js');
  await api.build('prod', config);
  assert.equal(p.read('dist/sub/index.js'), original);
  config.build2esm.output = { file: 'dist/sub/index.js', format: 'es' };
  await assert.rejects(api.build2esm(config), /冲突/);
  assert.equal(p.read('dist/sub/index.js'), original);
  assert.equal(p.read('dist/manual.txt'), 'manual');
});

test('写盘后插件失败时回滚已写入文件、清理新文件并释放写锁', async (t) => {
  const { p, config, api } = fixture(t);
  const plugin = {
    apply(compiler) {
      compiler.hooks.afterEmit.tap('Fixture', () => {
        throw new Error('after emit failed');
      });
    }
  };
  config.build = { plugins: [plugin], output: { filename: 'app.js' } };
  p.write('dist/index.html', 'previous');
  await assert.rejects(api.build('prod', config), /after emit failed/);
  assert.equal(p.read('dist/index.html'), 'previous');
  assert.equal(p.exists('dist/app.js'), false);
  assert.equal(p.exists('node_modules/.cache/akfun/writing'), false);
  await api.build('prod', { webpack: config.webpack });
  assert.match(p.read('dist/index.html'), /script/);
});

test('Rollup 多输出部分失败时保留上次发布内容', async (t) => {
  const { p, config, api } = fixture(t);
  p.write('dist/a.mjs', 'previous');
  config.build2esm.output = [
    { file: 'dist/a.mjs', format: 'es' },
    {
      file: 'dist/b.js',
      format: 'cjs',
      plugins: [
        {
          name: 'throw-after-write',
          writeBundle() {
            throw new Error('writing failed');
          }
        }
      ]
    }
  ];
  await assert.rejects(api.build2esm(config), /writing failed/);
  assert.equal(p.read('dist/a.mjs'), 'previous');
  assert.equal(p.exists('dist/b.js'), false);
});

test('两个独立 CLI 进程共享产物清单，重新构建不会误删另一目标', async (t) => {
  const { p, config } = fixture(t);
  const run = require('node:util').promisify(require('node:child_process').execFile);
  p.write('akfun.config.json', config);
  const cli = (command) =>
    run(process.execPath, [require.resolve('../bin/akfun'), command], {
      cwd: p.root,
      timeout: 60000
    });
  await Promise.all([cli('build2lib'), cli('build2node')]);
  const records = JSON.parse(p.read('node_modules/.cache/akfun/outputs.json'));
  assert.deepEqual([...new Set(records.map((x) => x.target))].sort(), ['build2lib', 'build2node']);
  assert.ok(p.exists('dist/index.umd.js'));
  assert.ok(p.exists('dist/index.js'));
});
