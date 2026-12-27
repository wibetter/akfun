const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const project = require('./project');
const defaults = { input: './src/main.js', type: 'js', compress: false };

test('Node 构建只重命名入口，保留依赖与默认 CommonJS 路径', async (t) => {
  const p = project(t, {
    'src/main.js': "export {sum} from './lib/add.js'",
    'src/lib/add.js': 'export const sum=(a,b)=>a+b;'
  });
  const api = p.api;
  for (const [options, entry] of [
    [{}, 'main.js'],
    [{ fileName: 'index' }, 'index.js'],
    [{ fileName: 'api.cjs' }, 'api.cjs']
  ]) {
    const result = await api.build2node({ build2node: { ...defaults, ...options } });
    assert.deepEqual(
      result.files.sort(),
      [p.resolve('dist/' + entry), p.resolve('dist/lib/add.js')].sort()
    );
    assert.equal(require(p.resolve('dist/' + entry)).sum(2, 3), 5);
  }
});

test('具名 ESM 入口与覆盖格式按真实包的 import、require 条件导出消费', async (t) => {
  const p = project(t, {
    'package.json': {
      name: 'akfun-test-node',
      type: 'commonjs',
      exports: { '.': { import: './dist/esm/index.mjs', require: './dist/cjs/index.js' } }
    },
    'src/main.js': "export {value} from './value.js'",
    'src/value.js': 'export const value=26;',
    'akfun.config.json': {
      build2node: { ...defaults, format: 'esm', fileName: 'index', outDir: 'dist/esm' }
    },
    'consume.mjs': `import {value} from 'akfun-test-node'; import {createRequire} from 'node:module'; const cjs=createRequire(import.meta.url)('akfun-test-node'); if(value!==26||cjs.value!==26) throw new Error('condition');`
  });
  const cli = p.cli('build2node');
  assert.equal(cli.status, 0, cli.stderr);
  assert.match(cli.stderr + cli.stdout, /esm模块构建完成/);
  assert.equal((await import(pathToFileURL(p.resolve('dist/esm/index.mjs')))).value, 26);
  const config = {
    build2node: {
      ...defaults,
      format: 'esm',
      fileName: 'ignored',
      output: [
        { file: 'dist/cjs/index.js', format: 'cjs' },
        { file: 'dist/test.mjs', format: 'es' }
      ]
    }
  };
  const result = await p.api.build2node(config);
  assert.equal(result.files.length, 2);
  const child = spawnSync(process.execPath, ['consume.mjs'], { cwd: p.root, encoding: 'utf8' });
  assert.equal(child.status, 0, child.stderr);
});

test('ESM 项目中的 CommonJS 使用 .cjs，多入口及冲突配置可预测', async (t) => {
  const p = project(t, {
    'package.json': { type: 'module' },
    'src/main.js': 'export const value = 3;',
    'src/more.js': 'export const value = 4;',
    'dist/keep': 'last'
  });
  const run = (opts) => p.api.build2node({ build2node: { ...defaults, ...opts } });
  await run({});
  assert.equal(require(p.resolve('dist/main.cjs')).value, 3);
  for (const opts of [
    { fileName: '../bad' },
    { format: 'unknown' },
    { format: 'esm', fileName: 'bad.cjs' },
    { format: 'cjs', output: { file: 'dist/bad.js' } },
    { input: ['./src/main.js', './src/more.js'], fileName: 'same' }
  ])
    await assert.rejects(run(opts), /build2node/);
  const { files } = await run({
    input: ['./src/main.js', './src/more.js'],
    fileName: 'api-[name]'
  });
  assert.deepEqual(files, [p.resolve('dist/api-main.cjs'), p.resolve('dist/api-more.cjs')]);
  assert.equal(p.read('dist/keep'), 'last');
});

test('动态依赖跟随实际输出格式，重复写入同一文件时回滚', async (t) => {
  const p = project(t, {
    'package.json': { type: 'module' },
    'src/main.js': "export const get=()=>import('./lazy.js');",
    'src/lazy.js': 'export const number=45;'
  });
  const run = (opts) =>
    p.api.build2node({ build2node: { ...defaults, preserveModules: false, ...opts } });
  const result = await run({ fileName: 'index' });
  assert.ok(result.files.some((file) => /lazy-.*\.cjs$/.test(file)));
  assert.equal((await require(p.resolve('dist/index.cjs')).get()).number, 45);
  const original = p.read('dist/index.cjs');
  p.write('src/main.js', 'export const other=42');
  await assert.rejects(
    run({ output: [{ file: 'dist/index.cjs' }, { file: 'dist/index.cjs' }] }),
    /覆盖同一模块/
  );
  assert.equal(p.read('dist/index.cjs'), original);
});
