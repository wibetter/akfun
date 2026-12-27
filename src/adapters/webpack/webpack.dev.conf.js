const webpack = require('webpack');
const updates = require('../../dev/updates');
const { merge } = require('webpack-merge');
const utils = require('./loaderUtils');
const { devPath } = require('../../core/config/assets');
const getBaseWebpackConfig = require('./webpack.base.conf'); // 获取webpack基本配置
const getProjectConfig = require('../../core/config'); // 用于获取当前项目配置文件
const { withClient } = require('./entries');
const entrys2htmlWebpackPlugin = require('./entries/entrys2htmlWebpackPlugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
// const CssMinimizerPlugin = require("css-minimizer-webpack-plugin");

module.exports = (akfunConfig, trace) => {
  let config = akfunConfig || getProjectConfig(); // 优先使用外部传进来的项目配置
  const curEnvConfig = config.dev || {}; // 当前执行环境配置
  // 获取webpack基本配置
  const baseWebpackConfig = getBaseWebpackConfig(curEnvConfig, config, 'dev', trace);
  const curWebpackConfig = config.webpack || {};

  let curTarget = ['web', 'es5'];
  if (curWebpackConfig.target) {
    curTarget = curWebpackConfig.target; // akfun.config.js中的webpack配置
  }

  const webpackDevConfig = merge(baseWebpackConfig, {
    target: curTarget,
    mode: curEnvConfig.NODE_ENV, // development模式，会启动NamedChunksPlugin、NamedModulesPlugin服务
    output: {
      filename: utils.assetsPath('[name].js', curEnvConfig),
      chunkFilename: utils.assetsPath('[name].js', curEnvConfig),
      publicPath: devPath(curEnvConfig)
    },
    resolve: {
      // dev环境默认使用 require
      conditionNames: ['require'],
      ...baseWebpackConfig.resolve
    },
    module: {
      rules: utils.styleLoaders({
        envConfig: curEnvConfig, // 当前环境变量
        webpackConfig: curWebpackConfig // 当前webpack配置
      })
    },
    // devtool: '#cheap-module-eval-source-map', // 本地开发环境中的取值
    devtool: curEnvConfig.productionSourceMap ? curEnvConfig.devtool || 'eval-source-map' : 'eval', // 开发环境
    optimization: {
      chunkIds: 'named', // named 对调试更友好的可读的 id。
      emitOnErrors: true
      // minimize: false
    },
    plugins: []
  });

  const { watch, hot, liveReload } = updates(curEnvConfig);
  if (!watch) webpackDevConfig.watchOptions.ignored = /.*/;
  if (hot) webpackDevConfig.plugins.push(new webpack.HotModuleReplacementPlugin());
  if (hot || liveReload) {
    const client = !hot
      ? require.resolve('../../dev/reload')
      : liveReload
        ? require.resolve('../../dev/client')
        : require.resolve('../../dev/hotOnly');
    webpackDevConfig.entry = Object.fromEntries(
      Object.entries(webpackDevConfig.entry).map(([name, files]) => [
        name,
        withClient(files, client)
      ])
    );
  }

  // 支持 cssExtract 配置
  if (curEnvConfig.cssExtract || curEnvConfig.cssExtract === undefined) {
    webpackDevConfig.plugins.push(
      new MiniCssExtractPlugin({
        filename: utils.assetsPath('[name].css', curEnvConfig),
        chunkFilename: utils.assetsPath('[name].css', curEnvConfig),
        ignoreOrder: false
      })
    );
  }

  if (!curEnvConfig.closeHtmlWebpackPlugin) {
    // 使用用户自定义的多入口配置，生产对应的多页面多模板（优先使用用户的自定义页面模板）
    const htmlWebpackPluginList = entrys2htmlWebpackPlugin(
      webpackDevConfig.entry,
      curWebpackConfig.template
    );
    htmlWebpackPluginList.forEach((htmlWebpackPlugin) => {
      webpackDevConfig.plugins.push(htmlWebpackPlugin);
    });
  }

  // 判断当前环境是否有自定义plugins
  if (curEnvConfig.plugins && Array.isArray(curEnvConfig.plugins)) {
    // 添加自定义webpack插件
    webpackDevConfig.plugins.push(...curEnvConfig.plugins);
  }

  return webpackDevConfig;
};
