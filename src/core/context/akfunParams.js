const { catchCurPackageJson } = require('.');
const getConfigObj = require('../../shared/getConfigObj');

let consoleTag = '[akfun]';

function setConsoleTag(newText) {
  consoleTag = newText;
}

// 仅在创建构建配置时读取调用项目的信息。
function getBuildBanner() {
  const currentPackage = getConfigObj(catchCurPackageJson());
  return [
    `${currentPackage.name} v${currentPackage.version}`,
    `author: ${currentPackage.author}`,
    'build tool: AKFun',
    `build time: ${new Date().toString()}`,
    'build tool info: https://github.com/wibetter/akfun'
  ].join('\n');
}

module.exports = {
  getBuildBanner,
  get curConsoleTag() {
    return consoleTag;
  },
  setConsoleTag
};
