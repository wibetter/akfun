/**
 * 用于获取当前项目配置文件
 */
module.exports = (type, akfunConfig) => {
  let curConfig = {};
  if (type === 'dev') {
    curConfig = require('./webpack.dev.conf')(akfunConfig);
  } else if (type === 'lib') {
    curConfig = require('./webpack.library.conf')(akfunConfig);
  } else if (type === 'build') {
    curConfig = require('./webpack.prod.conf')(akfunConfig);
  } else if (type === 'base') {
    curConfig = require('./webpack.base.conf')(akfunConfig);
  }
  return curConfig;
};

Object.defineProperty(module.exports, 'base', {
  get: () => module.exports('base')
});
