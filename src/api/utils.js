const { resolve } = require('../core/context');
const getConfigObj = require('../shared/getConfigObj');

function deepMergeConfig(defaults, config) {
  return require('../shared/deepMergeConfig')(defaults, config);
}

module.exports = { resolve, getConfigObj, deepMergeConfig };
