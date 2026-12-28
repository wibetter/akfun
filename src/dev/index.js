const open = require('open');
const ora = require('ora');
const path = require('node:path');
const { devPath } = require('../core/config/assets');
const express = require('express');
const updates = require('./updates');
const webpack = require('webpack');
const checkVersion = require('../shared/check-versions');
const { createProxyMiddleware } = require('http-proxy-middleware');
const { resolve, currentContext } = require('../core/context');
const getProjectConfig = require('../core/config');
const getDevWebpackConfig = require('../adapters/webpack/webpack.dev.conf');
const { curConsoleTag } = require('../core/context/akfunParams');
const { createServer, listen, trackSockets } = require('./server');

function mountRoutes(app, options) {
  for (const [context, proxy] of Object.entries(options.proxyTable)) {
    app.use(context, createProxyMiddleware(typeof proxy === 'string' ? { target: proxy } : proxy));
  }
  const prefix = devPath(options);
  if (!options.ignorePublicAssets)
    app.use(path.posix.join(prefix, options.assetsSubDirectory), express.static(resolve('public')));
  app.use(require('connect-history-api-fallback')({ index: prefix + 'index.html' }));
}

function shutdown(resource) {
  return new Promise((resolve, reject) => resource.close((err) => (err ? reject(err) : resolve())));
}

async function start(input, tag, callback) {
  checkVersion();
  if (typeof tag === 'function' && !callback) {
    callback = tag;
    tag = undefined;
  }
  const label = tag || curConsoleTag;
  const config = getProjectConfig(input);
  const options = { ...config.dev, ...updates(config.dev) };
  const webpackConfig = getDevWebpackConfig(config);
  const app = express();
  const { server, certificate } = await createServer(app, options);
  const stop = trackSockets(server);
  const spinner = ora(`${label}开启调试模式...`).start();
  let compiler, middleware, hot, closing;

  async function release() {
    const errors = [];
    for (const action of [
      () => hot?.close(),
      stop,
      () => middleware && shutdown(middleware),
      () => compiler && shutdown(compiler)
    ]) {
      try {
        await action();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length) throw new AggregateError(errors, '关闭开发服务失败');
  }
  const close = () => (closing ??= release());

  try {
    compiler = webpack(webpackConfig);
    const stats = await new Promise((resolveReady, reject) => {
      compiler.hooks.failed.tap('AKFunReady', reject);
      middleware = require('webpack-dev-middleware')(compiler, {
        publicPath: webpackConfig.output.publicPath,
        stats: true
      });
      if (options.hot || options.liveReload) {
        hot = require('webpack-hot-middleware')(compiler, {
          path: options.hot ? '/__webpack_hmr' : '/__akfun_reload',
          log: false,
          heartbeat: 2000
        });
        // SSE 必须优先于代理和 SPA 回退，避免将连接重写为 index.html。
        app.use(hot);
      }
      mountRoutes(app, options);
      app.use(middleware);
      middleware.waitUntilValid((stats) => {
        if (stats.hasErrors())
          return reject(new Error(stats.toString({ all: false, errors: true })));
        resolveReady(stats);
      });
    });

    if (!options.watch) {
      // 中间件持有内存文件系统，首次编译完成后可以停止 watcher 并继续提供静态响应。
      await shutdown(middleware);
      middleware = undefined;
    }
    const { port, origin, address } = await listen(server, options);
    const filename = Object.keys(webpackConfig.entry)[0] || 'index';
    const base = new URL(webpackConfig.output.publicPath || '/', origin);
    if (!base.pathname.endsWith('/')) base.pathname += '/';
    const files = stats.compilation.entrypoints.get(filename)?.getEntrypointChunk().files;
    const script = [...(files || [])].find((file) => /\.[cm]?js(?:[?#]|$)/.test(file));
    const url = new URL(script || filename + '.js', base).href;
    const pageUrl = new URL(filename + '.html', base).href;
    const service = { config: options, url, pageUrl, port, origin, address, certificate, close };
    if (callback) await callback(service);
    spinner.succeed(`${label}调试模式已开启！`);
    console.log(`> Listening at ${origin}\n${options.consoleInfo || '当前运行脚本'}:\n ${url}`);
    if (!options.closeHtmlWebpackPlugin && options.autoOpenBrowser) {
      open(pageUrl, { wait: false }).catch((error) => console.warn(error.message));
    }
    return service;
  } catch (error) {
    spinner.fail(`${label}启动开发服务失败`);
    try {
      await close();
    } catch (cleanup) {
      throw new AggregateError([error, cleanup], error.message);
    }
    throw error;
  }
}

module.exports = (...args) => currentContext().run(start, ...args);
