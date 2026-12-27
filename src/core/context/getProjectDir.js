const { resolve } = require('.');

module.exports = (projectDir) => [].concat(projectDir || 'src').map(resolve);
