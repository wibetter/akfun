const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const project = require('./project');

test('Webpack 可以 await，旧回调只执行一次，已写出的文件可立即读取', async (t) => {
  const p = project(t, { 'src/index.js': 'document.title="build-api";' });
  let count = 0;
  const result = await p.api.build(
    'prod',
    { webpack: { entry: { index: './src/index.js' } } },
    '[test]',
    (options, result) => {
      count++;
      assert.equal(options.assetsRoot, p.resolve('dist'));
      assert.ok(result.files.includes(p.resolve('dist/index.html')));
      assert.match(p.read('dist/index.html'), /script/);
    }
  );
  assert.equal(count, 1);
  assert.equal(result.target, 'build');
  assert.ok(result.durationMs > 0);
  assert.ok(result.files.every((file) => fs.existsSync(file)));
  assert.deepEqual(result.errors, []);
});

test('失败可捕获且不退出宿主，随后仍可并行构建 Webpack、ESM 和 CommonJS', async (t) => {
  const p = project(t, { 'src/index.js': "import './missing.js';" });
  const api = p.api;
  let count = 0;
  const config = {
    webpack: { entry: { index: './src/index.js' } },
    build2lib: { assetsRoot: 'dist/umd' },
    build2node: { type: 'js', input: 'src/index.js', outDir: 'dist/cjs', compress: false },
    build2esm: {
      type: 'js',
      input: 'src/index.js',
      output: { file: 'dist/m/index.mjs', format: 'es' },
      compress: false
    }
  };
  await assert.rejects(
    api.build('prod', config, () => count++),
    (e) =>
      e.result.target === 'build' && e.result.errors.some((message) => message.includes('missing'))
  );
  assert.equal(count, 0);
  await assert.rejects(api.build2node(config), (e) => e.result.errors.length > 0);
  await assert.rejects(api.build2esm({ build2esm: { input: 42 } }), /build2esm.input/);
  p.write('src/index.js', 'export const value=72;');
  const [umd, cjs, esm] = await Promise.all([
    api.build('lib', config),
    api.build2node(config),
    api.build2esm(config)
  ]);
  for (const [result, target] of [
    [umd, 'build2lib'],
    [cjs, 'build2node'],
    [esm, 'build2esm']
  ]) {
    assert.equal(result.target, target);
    assert.ok(result.files.length);
    assert.ok(result.files.every((file) => fs.existsSync(file)));
    assert.deepEqual(result.errors, []);
  }
  assert.equal(require(p.resolve('dist/umd/index.umd.js')).value, 72);
  assert.equal(require(p.resolve('dist/cjs/index.js')).value, 72);
  assert.equal((await import(pathToFileURL(esm.files[0]))).value, 72);
});
