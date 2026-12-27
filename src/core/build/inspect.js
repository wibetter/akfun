const fs = require('node:fs');
const ora = require('ora');
const { resolve } = require('../context');
const { curConsoleTag } = require('../context/akfunParams');
const getCurWebpackConfig = require('../../adapters/webpack/getCurWebpackConfig');

const files = {
  dev: 'current-akfun-dev-config.js',
  build: 'current-akfun-build-config.js',
  lib: 'current-akfun-build2lib-config.js'
};

// 诊断快照写到调用项目根目录，沿用原有文件名。
module.exports = function inspect(type, consoleTag) {
  if (!Object.hasOwn(files, type)) throw new Error('inspect 支持 dev、build 或 lib');
  const tag = consoleTag || curConsoleTag;
  const spinner = ora(`${tag}正在获取当前环境的配置数据...`).start();
  try {
    const config = getCurWebpackConfig(type);
    fs.writeFileSync(resolve(files[type]), JSON.stringify(config, null, 2));
    spinner.succeed(`${tag}当前配置数据已输出至 ${files[type]}`);
  } catch (error) {
    spinner.fail(`${tag}配置导出失败`);
    throw error;
  }
};
