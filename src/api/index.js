// 包根入口。读取工具函数时无需加载编译器、用户配置或云存储 SDK。
const { build, build2esm, build2node, inspect } = require('../core/build');
const { resolve } = require('../core/context');
const getCurWebpackConfig = require('../adapters/webpack/getCurWebpackConfig');
const { validateConfig } = require('../core/config/configValidator');
const gitClone = require('../scaffold/gitClone');
const createFile = require('../scaffold/createFile');
const getConfigObj = require('../shared/getConfigObj');
const deepMergeConfig = require('../shared/deepMergeConfig');

function dev(akfunConfig, consoleTag, callback) {
  return require('../dev')(akfunConfig, consoleTag, callback);
}

module.exports = {
  dev,
  build,
  build2esm,
  build2node,
  inspect,
  gitClone,
  createFile,
  resolve,
  getConfigObj,
  deepMergeConfig,
  getCurWebpackConfig,
  validateConfig
};

// 保留历史名称及 Node.js 的具名导入方式。仅在读取属性时生成配置。
Object.defineProperty(module.exports, 'curWebpackBaseConfPath', {
  enumerable: true,
  get: function () {
    return getCurWebpackConfig.base;
  }
});

Object.defineProperties(module.exports, {
  aliBOS: { enumerable: true, get: () => require('../integrations/oss/aliBos') },
  baiduBOS: { enumerable: true, get: () => require('../integrations/oss/baiduBos') },
  configManager: { enumerable: true, get: () => require('../core/config/ConfigManager') }
});
