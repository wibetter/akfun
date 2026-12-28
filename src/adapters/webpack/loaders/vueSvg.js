const { vueSvg } = require('../../svg');
module.exports = function compile(source) {
  return vueSvg(source, this.resourcePath);
};
