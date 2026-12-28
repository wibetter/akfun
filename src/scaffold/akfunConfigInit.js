const fs = require('node:fs');
const path = require('node:path');

module.exports = function createDefaultConfig(configFileName) {
  const source = path.resolve(__dirname, 'config', configFileName);
  const target = path.resolve(configFileName);
  fs.copyFileSync(source, target, fs.constants.COPYFILE_EXCL);
  console.log(`已创建配置文件 ${target}`);
};
