const getCurWebpackConfig = require('../adapters/webpack/getCurWebpackConfig');

const webpackBaseConfigPath = require.resolve('../adapters/webpack/webpack.base.conf');

function createWebpackBaseConfig(input) {
  return getCurWebpackConfig.fromProject('base', require('../core/config')(input));
}

function validateConfig(config) {
  return require('../core/config/configValidator').validateConfig(config);
}

module.exports = {
  createWebpackBaseConfig,
  webpackBaseConfigPath,
  getCurWebpackConfig,
  validateConfig
};
Object.defineProperty(module.exports, 'configManager', {
  enumerable: true,
  get: () => require('../core/config/ConfigManager')
});
