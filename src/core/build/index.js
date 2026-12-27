// CLI 与 Node API 共用构建入口。任务执行时再加载对应的编译器和配置。
const params = require('../context/akfunParams');
const checkVersions = require('../../shared/check-versions');
const getCurWebpackConfig = require('../../adapters/webpack/getCurWebpackConfig');

function build(type, akfunConfig, consoleTag, callback) {
  checkVersions();
  const config = require('../config')(akfunConfig);
  const isLibrary = type === 'lib';
  const options = isLibrary ? config.build2lib : config.build;
  const webpackConfig = getCurWebpackConfig(isLibrary ? 'lib' : 'build', config);
  if (!process.NODE_ENV) process.NODE_ENV = options.NODE_ENV;
  const compile = require('../../adapters/webpack/build');
  return compile(webpackConfig, options, consoleTag || params.curConsoleTag, callback);
}

function buildRollup(target, akfunConfig, consoleTag) {
  const config = require('../config')(akfunConfig);
  const options = config[target];
  if (!options) throw new Error(`请在 akfun 配置中提供 ${target} 配置`);
  const createConfig =
    target === 'build2node'
      ? require('../../adapters/rollup/rollup.node.config')
      : require('../../adapters/rollup/rollup.config');
  options.format ||= target === 'build2node' ? 'cjs' : 'esm';
  const compile = require('../../adapters/rollup/build');
  return compile(
    config,
    options,
    createConfig(config, options),
    consoleTag || params.curConsoleTag
  );
}

function build2esm(akfunConfig, consoleTag) {
  return buildRollup('build2esm', akfunConfig, consoleTag);
}

function build2node(akfunConfig, consoleTag) {
  return buildRollup('build2node', akfunConfig, consoleTag);
}

function inspect(type, consoleTag) {
  return require('./inspect')(type, consoleTag);
}

module.exports = { build, build2esm, build2node, inspect };
