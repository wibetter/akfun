const open = require('open');
const ora = require('ora');
const path = require('node:path');
const express = require('express');
const webpack = require('webpack');
const checkVersion = require('../shared/check-versions');
const { createProxyMiddleware } = require('http-proxy-middleware');
const { resolve, currentContext } = require('../core/context');
const getProjectConfig = require('../core/config');
const getDevWebpackConfig = require('../adapters/webpack/webpack.dev.conf');
const { curConsoleTag } = require('../core/context/akfunParams');
const { createServer, listen, trackSockets } = require('./server');

function createApp(options) {
  const app = express();
  for (const [context, proxy] of Object.entries(options.proxyTable)) {
    app.use(context, createProxyMiddleware(typeof proxy === 'string' ? { target: proxy } : proxy));
  }
  app.use(require('connect-history-api-fallback')());
  app.use(
    path.posix.join(options.assetsPublicPath, options.assetsSubDirectory),
    express.static(resolve('public'))
  );
  return app;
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
  const options = config.dev;
  const webpackConfig = getDevWebpackConfig(config);
  const app = createApp(options);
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
    await new Promise((resolveReady, reject) => {
      compiler.hooks.failed.tap('AKFunReady', reject);
      middleware = require('webpack-dev-middleware')(compiler, {
        publicPath: webpackConfig.output.publicPath,
        stats: true
      });
      app.use(middleware);
      if (!options.closeHotReload) {
        hot = require('webpack-hot-middleware')(compiler, { log: false, heartbeat: 2000 });
        app.use(hot);
      }
      middleware.waitUntilValid((stats) => {
        if (stats.hasErrors())
          return reject(new Error(stats.toString({ all: false, errors: true })));
        resolveReady();
      });
    });

    const { port, origin, address } = await listen(server, options);
    const filename = Object.keys(webpackConfig.entry)[0] || 'index';
    const base = new URL(webpackConfig.output.publicPath || '/', origin);
    if (!base.pathname.endsWith('/')) base.pathname += '/';
    const url = new URL(filename + '.js', base).href;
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
