// 仅用于发布前在单独安装的模板中验证浏览器，不进入运行时包。
const { chromium } = require('playwright-core');
const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
const { once } = require('node:events');
const assert = require('node:assert/strict');

function launch() {
  const executablePath = process.env.AKFUN_CHROME;
  if (executablePath) return chromium.launch({ executablePath });
  if (
    !process.env.CI &&
    process.platform === 'darwin' &&
    fs.existsSync('/Applications/Google Chrome.app')
  )
    return chromium.launch({ channel: 'chrome' });
  return chromium.launch();
}

async function render(browser, url, after) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    const response = await page.goto(url);
    assert.ok(response.ok(), url);
    const button = page.getByRole('button');
    await button.waitFor();
    assert.match(await button.innerText(), /点击次数\s*0/);
    assert.equal(await button.evaluate((el) => getComputedStyle(el).borderRadius), '9.6px');
    await button.click();
    await page.getByRole('button', { name: /点击次数\s*1/ }).waitFor();
    await after?.(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function resources(page, cwd) {
  const result = await page.evaluate(async () => {
    const { loadRemoteJsPromise: js, loadRemoteCSSPromise: css } = window.akfunAssets;
    const values = await Promise.all([
      js('./ok.js'),
      js(location.origin + '/ok.js'),
      css('theme.css'),
      css('./theme.css')
    ]);
    const missing = await js('retry.js');
    return {
      values,
      missing,
      times: window.loaded,
      links: document.querySelectorAll('link[href$="theme.css"]').length,
      failed: document.querySelectorAll('script[src$="retry.js"]').length,
      color: getComputedStyle(document.body).color
    };
  });
  assert.deepEqual(result, {
    values: [true, true, true, true],
    missing: false,
    times: 1,
    links: 1,
    failed: 0,
    color: 'rgb(3, 4, 5)'
  });
  fs.writeFileSync(path.join(cwd, 'public/retry.js'), 'window.retried=true;');
  assert.ok(
    await page.evaluate(
      async () => (await window.akfunAssets.loadRemoteJsPromise('retry.js')) && window.retried
    )
  );
  const app = path.join(cwd, 'src/App.jsx');
  fs.writeFileSync(app, fs.readFileSync(app, 'utf8').replace('开始构建你的应用', '重新编译成功'));
  await page.getByRole('heading', { name: '重新编译成功' }).waitFor();
}

async function check(browser, cwd, type, api) {
  const server = express()
    .use(express.static(path.join(cwd, 'dist')))
    .listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    await render(browser, 'http://127.0.0.1:' + server.address().port + '/');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  const config = require(path.join(cwd, 'akfun.config.js'));
  const dev = { ...config.dev, hostname: '127.0.0.1', autoOpenBrowser: false };
  if (type === 'react') {
    Object.assign(dev, { hot: false, liveReload: true });
    fs.appendFileSync(
      path.join(cwd, 'src/index.jsx'),
      "\nimport * as assets from 'akfun/browser.js'; window.akfunAssets=assets;\n"
    );
    fs.mkdirSync(path.join(cwd, 'public'), { recursive: true });
    fs.writeFileSync(path.join(cwd, 'public/ok.js'), 'window.loaded=(window.loaded||0)+1;');
    fs.writeFileSync(path.join(cwd, 'public/theme.css'), 'body{color:rgb(3,4,5)}');
  }
  const service = await api.createProject(cwd).dev({ ...config, dev });
  try {
    await render(
      browser,
      service.pageUrl,
      type === 'react' ? (page) => resources(page, cwd) : undefined
    );
  } finally {
    await service.close();
  }
  console.log('[browser] ' + type + ' 生产页面与开发服务通过');
}
module.exports = { launch, check };
