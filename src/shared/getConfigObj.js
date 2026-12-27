const fs = require('node:fs');

module.exports = function getConfigObj(file) {
  return fs.existsSync(file) ? require(file) : {};
};
