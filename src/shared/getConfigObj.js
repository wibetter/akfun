const fs = require('node:fs');
const { resolve } = require('../core/context');
module.exports = function getConfigObj(file) {
  if (!file) return {};
  const filename = resolve(file);
  return fs.existsSync(filename) ? require(filename) : {};
};
