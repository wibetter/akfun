const { ConfigManager } = require('./ConfigManager');
const { currentContext } = require('../context');

module.exports = function getProjectConfig(akfunConfig) {
  const context = currentContext();
  const manager = new ConfigManager(context.root);
  context.manager = manager;
  return manager.resolveConfig(akfunConfig);
};
