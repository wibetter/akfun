const test = require('node:test');
const assert = require('node:assert/strict');
const project = require('./project');

test('单个请求和数组映射为 index，具名入口及描述符在 HMR 注入后仍保留原顺序与模板', (t) => {
  const p = project(t, {
    'src/first.js': '',
    'src/main.js': '',
    'src/main.html': '<article>main</article>'
  });
  const input = ['./src/first.js', './src/main.js'];
  const api = p.api;
  for (const entry of [
    './src/main.js',
    input,
    { index: input },
    { index: { import: input, filename: 'entry.js' } }
  ]) {
    const dev = api.getCurWebpackConfig('dev', { webpack: { entry } });
    const imports = dev.entry.index.import || dev.entry.index;
    assert.equal(imports[0], require.resolve('../src/dev/client'));
    assert.equal(imports.at(-1), './src/main.js');
    const page = dev.plugins.find((x) => x.constructor.name === 'HtmlWebpackPlugin');
    assert.equal(page.userOptions.template, p.resolve('src/main.html'));
  }
  assert.deepEqual(input, ['./src/first.js', './src/main.js']);
  const prod = api.getCurWebpackConfig('build', {
    webpack: { entry: input },
    build: { entry: './src/main.js' }
  });
  assert.deepEqual(prod.entry, { index: './src/main.js' });
});

test('扫描嵌套页面时排除组件与类型声明，真实构建使用相邻、目录、指定与项目级模板', async (t) => {
  const p = project(t, {
    'src/pages/types.d.ts': '',
    'src/pages/help.js': '',
    'src/pages/help.html': '<main>help</main>',
    'src/pages/account/detail/main.js': '',
    'src/pages/account/detail/index.html': '<main>detail</main>',
    'src/pages/account/widget.js': '',
    'src/pages/home/index.js': '',
    'src/index.html': '<main>project</main>',
    'src/global.html': '<main>custom</main>'
  });
  const api = p.api;
  const auto = api.getCurWebpackConfig('dev');
  assert.deepEqual(Object.keys(auto.entry).sort(), ['account/detail', 'help', 'home']);
  assert.equal(
    auto.plugins.find((x) => x.userOptions?.filename === 'home.html').userOptions.template,
    p.resolve('src/index.html')
  );
  await api.build('prod', { webpack: { template: './src/global.html' } });
  assert.match(p.read('dist/help.html'), />help</);
  assert.match(p.read('dist/account/detail.html'), />detail</);
  assert.match(p.read('dist/home.html'), />custom</);
  p.write('src/pages/help/index.ts', '');
  assert.throws(() => api.getCurWebpackConfig('build'), /入口重名 help/);
});

test('显式缺失入口停止构建，自动扫描与旧版回退开关可独立选择', async (t) => {
  const p = project(t, { 'src/pages/demo.js': '', 'dist/keep': 'previous' });
  const api = p.api;
  const entry = { home: './src/nothing.js' };
  await assert.rejects(api.build('prod', { webpack: { entry } }), /nothing.js/);
  assert.equal(p.read('dist/keep'), 'previous');
  assert.equal(p.exists('dist/demo.html'), false);
  assert.deepEqual(
    Object.keys(
      api.getCurWebpackConfig('build', { webpack: { entry, fallbackToPages: true } }).entry
    ),
    ['demo']
  );
  const classic = { index: './src/index.js' };
  assert.deepEqual(
    Object.keys(api.getCurWebpackConfig('dev', { webpack: { entry: classic } }).entry),
    ['demo']
  );
  assert.throws(
    () => api.getCurWebpackConfig('dev', { webpack: { entry: classic, fallbackToPages: false } }),
    /index.js/
  );
});

test('字符串与数组入口均能独立编译并指向正确页面', async (t) => {
  const p = project(t, {
    'src/main.js': 'window.page = true;',
    'src/start.js': 'window.start = true;',
    'src/main.html': '<h2>page</h2>'
  });
  const api = p.api;
  for (const entry of ['./src/main.js', ['./src/start.js', './src/main.js']]) {
    const result = await api.build('prod', { webpack: { entry } });
    const code = p.read(result.files.find((f) => f.endsWith('.js')));
    assert.match(p.read('dist/index.html'), /<h2>page/);
    assert.equal(code.includes('window.start'), Array.isArray(entry));
    assert.match(code, /window.page/);
  }
});
