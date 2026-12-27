// 联网验收发布包。每个项目独立安装，不从仓库或其他模板继承 node_modules。
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'akfun-pack-'));
const npm = (cwd, ...args) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd,
    stdio: 'inherit'
  });

async function verify() {
  const pkg = require('../package.json');
  npm(path.resolve(__dirname, '..'), 'pack', '--pack-destination', root, '--silent');
  const tarball = path.join(root, `akfun-${pkg.version}.tgz`);
  let cli = require.resolve('../bin/akfun');
  for (const type of ['react', 'react-ts', 'vue', 'library']) {
    const cwd = path.join(root, type);
    execFileSync(process.execPath, [cli, 'init', '-t', type, '-d', cwd], { stdio: 'inherit' });
    assert.ok(fs.existsSync(path.join(cwd, '.gitignore')));
    npm(cwd, 'install', '-D', tarball, '--no-fund', '--no-audit', '--prefer-offline');
    const load = createRequire(path.join(cwd, 'package.json'));
    const installed = load('akfun');
    assert.equal(typeof installed.build, 'function');
    assert.equal(load('akfun/build').build, installed.build);
    assert.equal(load('akfun/dev').dev, installed.dev);
    assert.equal(load('akfun/utils').resolve, installed.resolve);
    assert.ok(fs.existsSync(load('akfun/config').webpackBaseConfigPath));
    assert.equal(typeof installed.build2node, 'function');
    assert.equal(load('akfun/oss/ali'), installed.aliBOS);
    assert.equal(load('akfun/oss/baidu'), installed.baiduBOS);
    assert.equal(typeof load('akfun/browser').loadRemoteJs, 'function');
    if (type === 'react-ts') {
      fs.writeFileSync(
        path.join(cwd, 'src/asset-types.ts'),
        [
          "import { loadRemoteJsPromise } from 'akfun/browser';",
          "import { loadRemoteCSS } from 'akfun/src/browser/loadAsset';",
          'export const load = (url: string): Promise<boolean> => loadRemoteJsPromise(url);',
          'export const style = (url: string): void => loadRemoteCSS(url);'
        ].join('\n')
      );
    }
    cli = load.resolve('akfun/bin/akfun.js');
    if (type === 'react') {
      // 确保开发模式依赖的资源也在 npm 包内，生产构建不会读取这些文件。
      execFileSync(process.execPath, [cli, 'inspect', '--type', 'dev'], { cwd });
      const dev = JSON.parse(
        fs.readFileSync(path.join(cwd, 'current-akfun-dev-config.js'), 'utf8')
      );
      assert.ok(fs.existsSync(dev.entry.index[0]));
      for (const file of ['localhost.cert', 'localhost.key']) {
        assert.ok(!fs.existsSync(path.join(cwd, 'node_modules/akfun/src/dev/ssl', file)));
      }
    }
    npm(cwd, 'run', 'build');
    if (type === 'library') {
      const manifest = require(path.join(cwd, 'package.json'));
      const esm = await import(pathToFileURL(path.join(cwd, manifest.module)));
      for (const lib of [load('.'), esm, load(manifest.exports['./umd'])]) {
        assert.equal(lib.add(2, 3), 5);
      }
    } else {
      const html = fs.readFileSync(path.join(cwd, 'dist/index.html'), 'utf8');
      assert.match(html, /id="app"/);
      assert.match(html, /<script .*src=/);
      assert.match(html, /\.css"/);
    }
  }
}

verify().finally(() => fs.rmSync(root, { recursive: true, force: true }));
