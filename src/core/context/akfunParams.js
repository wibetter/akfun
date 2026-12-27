const { catchCurPackageJson } = require('.');
const fs = require('node:fs');

let consoleTag = '[akfun]';

function setConsoleTag(newText) {
  consoleTag = newText;
}

// 仅在创建构建配置时读取调用项目的信息。
function getBuildBanner() {
  const file = catchCurPackageJson();
  const currentPackage = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    : {};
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
