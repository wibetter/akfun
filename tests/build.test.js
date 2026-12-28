const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

function fixture(t, config) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'akfun-build-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  fs.mkdirSync(path.join(cwd, 'src'));
  fs.mkdirSync(path.join(cwd, 'dist'));
  const write = (file, data) => fs.writeFileSync(path.join(cwd, file), data);
  const read = (file) => fs.readFileSync(path.join(cwd, file), 'utf8');
  write('dist/previous.txt', 'keep');
  write('akfun.config.js', 'module.exports = ' + JSON.stringify(config));
  const run = (command) =>
    spawnSync(process.execPath, [require.resolve('../bin/akfun'), command], {
      cwd,
      encoding: 'utf8',
      timeout: 30000
    });
  return { write, read, run };
}

test('空入口或编译失败时保留已有 Webpack 产物', (t) => {
  const { write, read, run } = fixture(t, { webpack: { entry: { index: './src/index.js' } } });
  assert.equal(run('build').status, 1);
  assert.equal(read('dist/previous.txt'), 'keep');
  write('src/index.js', "import './missing';");
  const failure = run('build');
  assert.equal(failure.status, 1);
  assert.match(failure.stdout, /missing/);
  assert.equal(read('dist/previous.txt'), 'keep');
});

test('Rollup 不能把编译结果写回原始输入模块', (t) => {
  const { write, read, run } = fixture(t, {
    build2node: { input: './src/main.js', type: 'js', outDir: 'src', compress: false }
  });
  const src = "export { value } from './value.js';";
  write('src/main.js', src);
  write('src/value.js', 'export const value = 42;');
  const result = run('build2node');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /覆盖输入文件/);
  assert.equal(read('src/main.js'), src);
  assert.equal(read('src/value.js'), 'export const value = 42;');
});
