const { ConfigManager } = require('./ConfigManager');
const { currentContext } = require('../context');

module.exports = function getProjectConfig(akfunConfig) {
  const context = currentContext();
  const manager = new ConfigManager(context.root);
  context.manager = manager;
  if (!akfunConfig) manager.autoLoadConfig();
  const config = manager.mergeConfig(akfunConfig);
  manager.validateConfig();
  return config;
};
