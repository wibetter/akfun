const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const project = require('./project');
const { fixture } = require('./server');

const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M0 0h24v24H0z"/></svg>';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X3z8AAAAASUVORK5CYII=',
  'base64'
);
const file = (list, ext) => list.find((name) => name.endsWith(ext));

test('JS、CSS、字体、媒体和 public 共用子目录，保留 CDN 与 SVG 组件导入', async (t) => {
  const p = project(t, {
    'public/data.json': { status: 42 },
    'src/logo.svg': svg,
    'src/image.png': png,
    'src/text.woff2': 'font',
    'src/movie.mp4': 'video',
    'src/index.js': `
   import Icon from './logo.svg';
   import Explicit from './logo.svg?component';
   import url from './logo.svg?url';
   import inline from './logo.svg?inline';
   import image from './image.png';
   import video from './movie.mp4?url';
   import './style.css';
   window.data=[Icon, Explicit, url, inline, image, video];
  `,
    'src/style.css':
      'body{background:url(./image.png?url)}@font-face{font-family:demo;src:url(./text.woff2?url)}.icon{background:url(./logo.svg?url)}'
  });
  const prefix = 'https://static.example.test/site';
  const config = {
    webpack: { entry: './src/index.js', externals: { react: 'React' } },
    build: { assetsPublicPath: prefix, assetsSubDirectory: 'static/v2/' }
  };
  const { files } = await p.api.build('prod', config);
  const js = p.read(file(files, '.js'));
  const html = p.read('dist/index.html');
  const css = p.read(file(files, '.css'));
  assert.match(js, /createElement/);
  assert.match(js, /data:image\/svg\+xml/);
  assert.match(js, /data:image\/png/);
  assert.ok(js.includes(prefix + '/'));
  assert.ok(html.includes(prefix + '/static/v2/scripts/chunk/'));
  assert.ok(html.includes(prefix + '/static/v2/css/'));
  for (const sub of ['img/image.', 'img/logo.', 'fonts/text.']) {
    assert.ok(css.includes(prefix + '/static/v2/' + sub), css);
  }
  assert.equal(JSON.parse(p.read('dist/static/v2/data.json')).status, 42);
  assert.ok(files.some((f) => f.endsWith('.mp4')));
  assert.equal(files.filter((f) => f.endsWith('.svg')).length, 1);
  for (const name of files.filter((f) => !f.endsWith('.html')))
    assert.ok(name.startsWith(p.resolve('dist/static/v2') + path.sep), name);
  for (const sub of ['../escape', 'static/../../outside', 'C:\\windows', '/absolute']) {
    await assert.rejects(
      p.api.build('prod', { ...config, build: { assetsSubDirectory: sub } }),
      /assetsSubDirectory/
    );
  }
});

test('开发地址使用实际脚本路径，静态目录和页面 URL 分离', async (t) => {
  const { p, dev, config } = await fixture(t);
  p.write('public/data.txt', 'public-file');
  p.write('src/index.js', "import url from './logo.svg?url'; window.icon=url;");
  p.write('src/logo.svg', svg);
  Object.assign(dev, { assetsPublicPath: '/site', assetsSubDirectory: 'v1/assets', hot: false });
  const service = await p.api.dev(config);
  try {
    assert.equal(service.url, service.origin + '/site/v1/assets/index.js');
    assert.equal(service.pageUrl, service.origin + '/site/index.html');
    assert.match(await (await fetch(service.pageUrl)).text(), /\/site\/v1\/assets\/index.js/);
    assert.match(await (await fetch(service.url)).text(), /v1\/assets\/img\/logo/);
    assert.equal(
      await (await fetch(service.origin + '/site/v1/assets/data.txt')).text(),
      'public-file'
    );
  } finally {
    await service.close();
  }
});

test('Vue 单文件组件支持模板、样式、脚本 SVG 地址以及显式 Vue 组件', async (t) => {
  const p = project(t, {
    'src/index.js': "import App from './App.vue'; window.app=App;",
    'src/App.vue': `<script setup>import Picture from './logo.svg?component';import icon from './logo.svg'</script>
   <template><img src="./image.png"><Picture/><img :src="icon"></template>
   <style>.image{background:url('./logo.svg?url')}</style>`,
    'src/logo.svg': svg,
    'src/image.png': png
  });
  fs.mkdirSync(p.resolve('node_modules'));
  fs.symlinkSync(
    path.dirname(require.resolve('vue/package.json')),
    p.resolve('node_modules/vue'),
    'junction'
  );
  const { files } = await p.api.build('prod', {
    webpack: { entry: './src/index.js', externals: { vue: 'Vue' } },
    build: { assetsSubDirectory: 'p' }
  });
  const js = p.read(file(files, '.js'));
  assert.match(js, /data:image\/png/);
  assert.match(js, /data:image\/svg/);
  assert.match(js, /viewBox/);
  assert.ok(file(files, '.svg'));
  assert.doesNotMatch(js, /React\.createElement/);
  p.write('src/icons.js', "export {default as Icon} from './logo.svg?component';");
  await p.api.build2esm({
    webpack: { externals: { vue: 'Vue' } },
    build2esm: {
      input: './src/icons.js',
      type: 'js',
      compress: false,
      output: { file: 'icons.mjs', format: 'esm' }
    }
  });
  assert.match(p.read('icons.mjs'), /createElementBlock/);
});

test('Rollup 兼容原有内联图片，同时支持显式 URL、内联和 SVG 组件', async (t) => {
  const p = project(t, {
    'src/logo.svg': svg,
    'src/image.png': png,
    'src/main.js': `export {default as logo} from './logo.svg?url';
 export {default as inline} from './logo.svg?inline';
 export {default as image} from './image.png';`
  });
  const config = {
    type: 'js',
    input: 'src/main.js',
    assetsSubDirectory: 'static',
    assetsPublicPath: 'https://cdn.example.org/v2',
    output: { file: 'dist/main.mjs', format: 'esm' },
    compress: false
  };
  const result = await p.api.build2esm({ build2esm: config });
  const lib = await import(require('node:url').pathToFileURL(p.resolve('dist/main.mjs')));
  assert.match(lib.inline, /^data:image\/svg\+xml;base64,/);
  assert.match(lib.image, /^data:image\/png;base64,/);
  assert.equal(
    lib.logo,
    'https://cdn.example.org/v2/static/' + path.basename(file(result.files, '.svg'))
  );
  p.write('src/main.js', "export {default as Svg} from './logo.svg?component';");
  await p.api.build2esm({ webpack: { externals: { react: 'react' } }, build2esm: config });
  assert.match(p.read('dist/main.mjs'), /createElement/);
  p.write(
    'src/button.jsx',
    "import React from 'react'; export const Button=()=> <button>button-content</button>;"
  );
  await p.api.build2esm({
    webpack: { externals: { react: 'react' } },
    build2esm: { ...config, input: './src/button.jsx' }
  });
  const built = p.read('dist/main.mjs');
  assert.match(built, /createElement/);
  assert.match(built, /button-content/);
});

test('相对部署的 CSS 地址以样式文件所在子目录为准，UMD 同样使用资源前缀', async (t) => {
  const p = project(t, {
    'src/index.js': "import './style.css';",
    'src/style.css': 'div{background:url(./image.png?url)}',
    'src/image.png': png
  });
  const options = { assetsSubDirectory: 'nested/assets', assetsPublicPath: './' };
  for (const stage of ['prod', 'lib']) {
    const result = await p.api.build(stage, {
      webpack: { entry: './src/index.js' },
      build: options,
      build2lib: { ...options, assetsRoot: 'lib' }
    });
    const css = file(result.files, '.css');
    const url = p.read(css).match(/url\(["']?([^"')]+)["']?\)/)[1];
    assert.equal(path.resolve(path.dirname(css), url), file(result.files, '.png'));
    assert.ok(file(result.files, '.js').includes(path.join('nested', 'assets')));
  }
});
