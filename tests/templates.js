// 联网验收发布包。每个项目独立安装，不从仓库或其他模板继承 node_modules。
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createRequire } = require('node:module');

const reports = require('../scripts/verify-dependencies');
const audit = process.argv.includes('--audit');
const browserTests = process.argv.includes('--browser')
  ? require('./installed-browser')
  : undefined;
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'akfun-pack-'));
const npm = (cwd, ...args) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd,
    stdio: 'inherit'
  });

function checkPackage(packed) {
  const files = packed.files.map((item) => item.path);
  for (const name of [
    'bin/akfun.js',
    'src/api/index.js',
    'src/dev/client.js',
    'src/scaffold/templates/gitignore',
    'browser.d.ts',
    'oss/ali.js',
    'oss/baidu.js'
  ])
    assert.ok(files.includes(name), name);
  for (const name of files) {
    assert.doesNotMatch(name, /^(?:docs|html|tests?|ai-docs|reports|scripts|\.github)\//);
    assert.doesNotMatch(
      name,
      /(?:\.(?:key|pem|cert|p12|pfx)$|(?:^|\/)(?:\.env(?:\..*)?|\.npmrc|\.git|node_modules)(?:\/|$))/i
    );
  }
  assert.ok(packed.files.find((x) => x.path === 'bin/akfun.js').mode & 0o111);
}

function install(cwd, packed, label) {
  npm(
    cwd,
    'install',
    '-D',
    path.join(root, packed.filename),
    '--no-fund',
    '--no-audit',
    '--prefer-offline'
  );
  const lock = JSON.parse(fs.readFileSync(path.join(cwd, 'package-lock.json'), 'utf8'));
  const installed = lock.packages['node_modules/akfun'];
  assert.equal(installed.integrity, packed.integrity, '下游必须安装本次打出的包');
  assert.match(installed.resolved, /^file:/);
  if (audit) reports.verify(cwd, label);
  return createRequire(path.join(cwd, 'package.json'));
}

async function verify(browser) {
  const pkg = require('../package.json');
  const [packed] = JSON.parse(
    execFileSync(
      process.execPath,
      [process.env.npm_execpath, 'pack', '--json', '--pack-destination', root],
      { cwd: path.resolve(__dirname, '..'), encoding: 'utf8' }
    )
  );
  assert.equal(packed.version, pkg.version);
  checkPackage(packed);
  if (audit) reports.save('tarball', packed);
  const bootstrap = path.join(root, 'consumer');
  fs.mkdirSync(bootstrap);
  fs.writeFileSync(
    path.join(bootstrap, 'package.json'),
    JSON.stringify({ name: 'akfun-consumer', version: '1.0.0', private: true })
  );
  const consumer = install(bootstrap, packed, 'consumer');
  const cli = consumer.resolve('akfun/bin/akfun.js');
  execFileSync(process.execPath, [cli, '--help'], { cwd: bootstrap });
  for (const type of ['react', 'react-ts', 'vue', 'library']) {
    const cwd = path.join(root, type);
    execFileSync(process.execPath, [cli, 'init', '-t', type, '-d', cwd], { stdio: 'inherit' });
    assert.ok(fs.existsSync(path.join(cwd, '.gitignore')));
    const load = install(cwd, packed, type);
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
    const localCli = load.resolve('akfun/bin/akfun.js');
    if (type === 'react') {
      // 确保开发模式依赖的资源也在 npm 包内，生产构建不会读取这些文件。
      execFileSync(process.execPath, [localCli, 'inspect', '--type', 'dev'], { cwd });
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
      execFileSync(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          `import {add} from '${manifest.name}'; if(add(2,3)!==5)throw Error('package exports');`
        ],
        { cwd }
      );
      assert.equal(load(manifest.name).add(2, 3), 5);
      for (const lib of [load('.'), esm, load(manifest.exports['./umd'])]) {
        assert.equal(lib.add(2, 3), 5);
      }
    } else {
      const html = fs.readFileSync(path.join(cwd, 'dist/index.html'), 'utf8');
      assert.match(html, /id="app"/);
      assert.match(html, /<script .*src=/);
      assert.match(html, /\.css"/);
      if (browser) await browserTests.check(browser, cwd, type, installed);
    }
  }
}

async function main() {
  let browser;
  try {
    browser = await browserTests?.launch();
    await verify(browser);
    console.log('发布包及四个内置模板验证通过');
  } finally {
    try {
      await browser?.close();
    } finally {
      fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
