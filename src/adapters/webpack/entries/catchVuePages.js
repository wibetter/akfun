const { legacyFiles } = require('.');
module.exports = () => legacyFiles('.vue', 'src', 'src/pages');
