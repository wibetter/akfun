const { getOption } = require('../core/context/environment');
module.exports = () => getOption('env');
